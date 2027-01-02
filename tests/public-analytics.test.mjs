import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import vm from 'node:vm';
import ts from 'typescript';
const root=resolve(import.meta.dirname,'..');
const compile=(p,module=ts.ModuleKind.ES2022)=>ts.transpileModule(readFileSync(resolve(root,p),'utf8'),{compilerOptions:{module,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const encode=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
function embed(file){const source=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;return encode(source.replace(/from (['"])(\.[^'"]+)\1/g,(_m,_q,p)=>'from '+JSON.stringify(embed(resolve(dirname(file),p+'.ts')))))}
const api=await import(embed(resolve(root,'lib/analytics.ts')));
test('analytics excludes private routes and strips all public query/hash values',()=>{
 for(const path of ['/login','/my-bookings','/host','/api/bookings','/payment','/account','/checkout','/s/Pune/homes','/tv','/unknown'])assert.equal(api.analyticsPage(new URL('https://www.gomzo.co'+path)),null);
 for(const base of ['https://admin.gomzo.co/','https://gomzo.co/','https://aangan-stays.aangan-pune.workers.dev/'])assert.equal(api.analyticsPage(new URL(base)),null);
 for(const query of ['resume=abc','token=secret','email=guest@example.com','phone=9876543210','booking_id=private'])assert.equal(api.analyticsPage(new URL('https://www.gomzo.co/?'+query)),null);
 const page=api.analyticsPage(new URL('https://www.gomzo.co/rooms/p2?check_in=2026-12-10&adults=2&utm_source=qa#private'));
 assert.equal(page.page_location,'https://www.gomzo.co/rooms/p2');assert.doesNotMatch(JSON.stringify(page),/check_in|adults|private|qa/);
 assert.equal(api.analyticsReferrer('https://example.com/private?email=secret#token'),'https://example.com');
});
function browser(url='https://www.gomzo.co/',privateHost=false,dnt='0',consent='accepted'){
 const effects=[],timers=new Map(),events={},scripts=[],dataLayer=[];let timerId=0,cleanup,disableDuringHistory=null;
 const w={location:new URL(url),dataLayer,addEventListener:(n,f)=>events[n]=f,removeEventListener:(n)=>delete events[n]};
 const doc={addEventListener:()=>{},removeEventListener:()=>{},readyState:'complete',referrer:'https://example.com/private?email=secret',getElementById:()=>scripts[0]||null,createElement:()=>({}),head:{appendChild:s=>scripts.push(s)}};
 const history={pushState(_data,_unused,next){disableDuringHistory=w['ga-disable-'+api.analyticsId];w.location=new URL(next,w.location)},replaceState(_data,_unused,next){w.location=new URL(next,w.location)}};w.history=history;
 const exports={};vm.runInNewContext(compile('components/stays/public-analytics.tsx',ts.ModuleKind.CommonJS),{exports,require:p=>p==='react'?{useEffect:fn=>effects.push(fn)}:api,window:w,document:doc,history,navigator:{doNotTrack:dnt},URL,Date,localStorage:{getItem:k=>k==='gomzo-cookie-consent'?consent:null},location:w.location,queueMicrotask:fn=>fn(),fetch:()=>Promise.resolve(),setTimeout:fn=>{timers.set(++timerId,fn);return timerId},clearTimeout:id=>timers.delete(id)});
 exports.PublicAnalytics({privateHost});cleanup=effects[0]?.();
 const flush=()=>{for(const [id,fn]of [...timers]){timers.delete(id);fn()}};
 return {w,history,scripts,dataLayer,flush,cleanup,get disabledInOriginal(){return disableDuringHistory}};
}
test('tag loads once, private transitions disable collection before history changes',()=>{
 const b=browser();assert.equal(b.scripts.length,0);b.flush();assert.equal(b.scripts.length,1);
 const commands=()=>b.dataLayer.map(args=>Array.from(args));
 assert.equal(commands().filter(x=>x[0]==='event'&&x[1]==='page_view').length,1);
 const config=commands().find(x=>x[0]==='config')[2];assert.equal(config.send_page_view,false);assert.equal(config.allow_google_signals,false);assert.equal(config.allow_ad_personalization_signals,false);
 b.history.pushState({},'','/my-bookings?email=guest@example.com');assert.equal(b.disabledInOriginal,true);b.flush();
 assert.equal(commands().filter(x=>x[0]==='event').length,1);
 assert.doesNotMatch(JSON.stringify(commands()),/guest@example|my-bookings|email=secret/);
 b.history.pushState({},'','/about?utm_source=qa');b.flush();assert.equal(b.scripts.length,1);assert.equal(commands().filter(x=>x[0]==='event').length,2);
 b.cleanup();assert.equal(b.w['ga-disable-'+api.analyticsId],true);
});
test('private initial pages and Do Not Track never load the Google script',()=>{
 for(const b of [browser('https://www.gomzo.co/login'),browser('https://admin.gomzo.co/',true),browser('https://www.gomzo.co/',false,'1')]){b.flush();assert.equal(b.scripts.length,0);assert.equal(b.dataLayer.length,0)}
});

test('no analytics tag or collection before the visitor accepts cookies',()=>{
 for(const consent of ['', 'declined']){const b=browser('https://www.gomzo.co/',false,'0',consent);b.flush();assert.equal(b.scripts.length,0);assert.equal(b.w['ga-disable-'+api.analyticsId],true);assert.equal(b.dataLayer.length,0)}
});
