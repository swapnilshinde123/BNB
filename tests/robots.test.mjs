import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const source=ts.transpileModule(readFileSync(new URL('../app/robots.txt/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText.replace(/import .* from ['"]@\/lib\/seo['"];?/,'const origin="https://www.gomzo.co";');
const {GET}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
// Google's documented longest-match rules; these routes need no wildcard except the end anchor.
function allowed(body,path){
 const rules=body.split('\n').map(line=>line.match(/^(Allow|Disallow): (.+)$/)).filter(Boolean).map(([,kind,rule])=>({allow:kind==='Allow',rule,end:rule.endsWith('$')}));
 const matching=rules.filter(r=>r.end?path===r.rule.slice(0,-1):path.startsWith(r.rule)).sort((a,b)=>b.rule.length-a.rule.length||Number(b.allow)-Number(a.allow));
 return matching[0]?.allow??true;
}
test('public host-plan and sitemap pages remain crawlable while host dashboard stays private',async()=>{
 const res=GET(new Request('https://www.gomzo.co/robots.txt')),body=await res.text();
 assert.equal(res.status,200);assert.match(body,/Sitemap: https:\/\/www.gomzo.co\/sitemap.xml/);
 const publicPaths=['/','/stays/pune','/guides/where-to-stay-in-pune','/list-your-property','/host-plan','/about','/contact','/how-it-works','/faq','/privacy'];
 for(const p of publicPaths)assert.equal(allowed(body,p),true,p);
 for(const p of ['/host-plan','/host-plan/','/host-plan?utm_source=website'])assert.equal(allowed(body,p),true,p);
 for(const p of ['/host','/host/','/host?section=bookings','/host/calendar','/admin','/api/bookings','/login','/account','/my-bookings','/checkout','/payment','/booking','/s/Pune/homes'])assert.equal(allowed(body,p),false,p);
});
test('admin and Workers preview hosts keep all pages blocked',async()=>{
 for(const host of ['admin.gomzo.co','aangan-stays.aangan-pune.workers.dev']){
  const body=await GET(new Request('https://'+host+'/robots.txt')).text();
  for(const p of ['/','/host','/host-plan','/api/bookings'])assert.equal(allowed(body,p),false,host+p);
 }
});
