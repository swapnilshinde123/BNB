import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
const root=resolve(import.meta.dirname,'..'),out=resolve(root,'.tmp/accounts-tests');mkdirSync(out,{recursive:true});
const sql=new DatabaseSync(':memory:');for(const f of readdirSync(resolve(root,'drizzle')).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(resolve(root,'drizzle',f),'utf8'));
const db={prepare(query){let args=[];return {bind(...values){args=values;return this},async first(){return sql.prepare(query).get(...args)||null},async all(){return {results:sql.prepare(query).all(...args)}},async run(){const r=sql.prepare(query).run(...args);return {meta:{changes:r.changes}}}}},async batch(commands){// D1 runs batches one at a time; queue them the same way here.
const run=async()=>{sql.exec('BEGIN');try{const results=[];for(const c of commands)results.push(await c.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}};const p=(globalThis.__batchQueue||Promise.resolve()).then(run,run);globalThis.__batchQueue=p.catch(()=>{});return p}};
const state={email:null};globalThis.__accounts={state,db};
const mock=resolve(out,'server.mjs');writeFileSync(mock,`const g=globalThis.__accounts;export const config=()=>({ADMIN_EMAIL:'owner@example.com'});export const identity=async()=>g.state.email?{email:g.state.email,userId:g.state.email,displayName:'Person'}:null;export const database=()=>g.db;export const json=(data,status=200)=>Response.json(data,{status});`);
const built=new Map();
function compile(file){file=resolve(root,file);if(built.has(file))return built.get(file);const target=resolve(out,file.slice(root.length+1).replaceAll('/','_')+'.mjs');built.set(file,target);let code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;code=code.replace(/from\s+(['"])([^'"]+)\1/g,(all,q,spec)=>{let d;if(['@/lib/server','./server','../server'].includes(spec))d=mock;else if(spec.startsWith('@/'))d=compile(spec.slice(2)+'.ts');else if(spec.startsWith('.'))d=compile(resolve(dirname(file),spec+'.ts'));else return all;return 'from '+JSON.stringify(pathToFileURL(d).href)});writeFileSync(target,code);return target}
const load=async file=>import(pathToFileURL(compile(file)).href);
const api=await load('app/api/accounts/route.ts'),tenancy=await load('lib/tenancy.ts'),accounts=await load('lib/accounts.ts'),math=await load('lib/account-math.ts');
const post=async(email,body,origin='https://host.test')=>{state.email=email;const r=await api.POST(new Request('https://host.test/api/accounts',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)}));return {status:r.status,...await r.json()}};
const get=async(email,query)=>{state.email=email;const r=await api.GET(new Request('https://host.test/api/accounts?'+query));return {status:r.status,...(r.headers.get('content-type')?.includes('json')?await r.json():{type:r.headers.get('content-type')})}};
await accounts.ensureAccounts();
const now=Date.now();
for(const c of ['a','b']){sql.prepare('INSERT INTO host_companies VALUES(?,?,?,?)').run(c,'Company '+c,c,now);sql.prepare('INSERT INTO host_members(email,company_id,active,joined_at) VALUES(?,?,1,?)').run(c+'@example.com',c,now);
 sql.prepare("INSERT INTO properties(id,name,area,address,type,guests,beds,baths,price,rating,reviews,tag,category,image,lat,lng,description,amenities_json,photos_json,cleaning_fee,active,created_at,updated_at) VALUES(?,?,'Baner','Private','2 BHK',4,2,2,3500,'New',0,'','Design-led','https://example.com/a.jpg','18.5','73.7','','[]','[]',0,1,'now','now')").run('home-'+c,'Home '+c);
 sql.prepare("INSERT INTO property_governance(property_id,company_id,status,requested_active,submitted_at) VALUES(?,?,'approved',1,?)").run('home-'+c,c,now)}
const entry=(propertyId,extra={})=>({action:'entry.save',entries:[{propertyId,kind:'expense',category:'Electricity',amount:150050,date:'2026-12-05',note:'',repeat:false,...extra}]});
const PNG='data:image/png;base64,iVBORw0KGgo=';

test('hosts manage only their own properties and the super admin sees all',async()=>{
 assert.equal((await post(null,entry('home-a'))).status,401);
 assert.equal((await post('stranger@example.com',entry('home-a'))).status,403);
 assert.equal((await post('a@example.com',entry('home-a'),'https://evil.test')).status,403);
 assert.equal((await post('a@example.com',entry('home-a',{bill:PNG}))).status,201);
 assert.equal((await post('a@example.com',entry('home-b'))).status,404);
 assert.equal((await post('b@example.com',entry('home-b',{kind:'income',category:'Airbnb',amount:900000}))).status,201);
 const a=await get('a@example.com','view=manage');assert.deepEqual(a.homes.map(h=>h.id),['home-a']);assert.equal(a.entries.length,1);assert.equal(a.entries[0].amount,150050);assert.equal(a.entries[0].addedBy,'Person');
 const id=a.entries[0].id;
 assert.equal((await post('b@example.com',{action:'entry.delete',id})).status,404);
 assert.equal((await post('b@example.com',{...entry('home-b'),entries:[{...entry('home-b').entries[0],id}]})).status,404,'cannot move another host’s entry into my home');
 for(const body of [{action:'settings.save',propertyId:'home-a',invested:1,budget:1},{action:'investor.invite',propertyId:'home-a',email:'x@example.com',name:'Xx',share:100},{action:'payout.save',propertyId:'home-a',email:'x@example.com',amount:1,date:'2026-12-01'}])assert.equal((await post('b@example.com',body)).status,404);
 assert.equal((await get('b@example.com','bill='+id)).status,404);assert.equal((await get('a@example.com','bill='+id)).type,'image/png');
 const all=await get('owner@example.com','view=manage');assert.equal(all.role,'super_admin');assert.ok(['home-a','home-b'].every(h=>all.homes.some(x=>x.id===h)));assert.equal(all.entries.length,2);
 assert.equal((await get('stranger@example.com','view=manage')).status,403);
 assert.ok(all.homes.every(h=>!h.canEdit&&!h.canManage));for(const body of [entry('home-a'),{action:'investor.invite',propertyId:'home-a',email:'q@example.com',name:'Qq',share:100},{action:'settings.save',propertyId:'home-a',invested:1,budget:1}])assert.equal((await post('owner@example.com',body)).status,404,'super admin only views a host’s home');
 sql.prepare("INSERT INTO properties(id,name,area,address,type,guests,beds,baths,price,rating,reviews,tag,category,image,lat,lng,description,amenities_json,photos_json,cleaning_fee,active,created_at,updated_at) VALUES('home-g','Gomzo home','Baner','Private','2 BHK',4,2,2,3500,'New',0,'','Design-led','https://example.com/a.jpg','18.5','73.7','','[]','[]',0,1,'now','now')").run();
 const g=(await get('owner@example.com','view=manage')).homes.find(h=>h.id==='home-g');assert.ok(g&&g.canManage,'Gomzo’s own home is managed by the super admin');
 assert.deepEqual((await get('owner@example.com','view=manage')).investors.filter(i=>i.propertyId==='home-g').map(i=>[i.name,i.share]),[['Gomzo',10000]],'a Gomzo home is 100% Gomzo');
 assert.equal((await post('owner@example.com',{action:'investor.invite',propertyId:'home-g',email:'pal@example.com',name:'Pal',share:2500})).status,201);
 assert.equal((await post('pal@example.com',entry('home-g'))).status,201,'partner of a Gomzo home has host access');
 assert.deepEqual((await get('owner@example.com','view=manage')).investors.filter(i=>i.propertyId==='home-g').map(i=>[i.name,i.share]),[['Gomzo',7500],['Pal',2500]]);
 sql.prepare("INSERT INTO property_deletions VALUES('home-g','owner@example.com',?)").run(now);
});
test('entries reject bad input',async()=>{for(const bad of [{amount:0},{amount:1.5},{amount:'5'},{date:'2026-02-31'},{kind:'gift'},{category:''},{bill:'data:text/html;base64,AAAA'}])assert.equal((await post('a@example.com',entry('home-a',bad))).status,400)});
test('hosts split a home equally until someone changes a share',async()=>{
 let b=await get('b@example.com','view=manage');assert.deepEqual(b.investors.map(i=>[i.email,i.share]),[['b@example.com',10000]]);assert.equal(b.homes[0].equalShares,true);
 assert.equal((await post('b@example.com',{action:'investor.invite',propertyId:'home-b',email:'b2@example.com',name:'Bee Two'})).status,201);
 b=await get('b@example.com','view=manage');assert.deepEqual(b.investors.map(i=>[i.email,i.share]).sort(),[['b2@example.com',5000],['b@example.com',5000]]);
 assert.equal((await post('b2@example.com',{action:'investor.update',propertyId:'home-b',email:'b2@example.com',name:'Bee Two',share:3000})).status,403,'only the main host changes shares');assert.equal((await post('b@example.com',{action:'investor.update',propertyId:'home-b',email:'b2@example.com',name:'Bee Two',share:3000})).status,200);
 b=await get('b@example.com','view=manage');assert.deepEqual(b.investors.map(i=>[i.email,i.share]).sort(),[['b2@example.com',3000],['b@example.com',7000]]);assert.equal(b.homes[0].equalShares,false);
 await post('b@example.com',{action:'investor.remove',propertyId:'home-b',email:'b2@example.com'});sql.prepare("DELETE FROM property_investors WHERE property_id='home-b'").run();
});
test('a host adds partners who get full host access to that property',async()=>{
 const add=(by,email,share,name='Raj Patil')=>post(by,{action:'investor.invite',propertyId:'home-a',email,name,share});
 assert.equal((await add('a@example.com','Raj@Example.com',6000)).status,201);assert.ok(sql.prepare("SELECT 1 FROM platform_emails WHERE recipient='raj@example.com' AND subject LIKE '%partner%'").get());
 assert.equal((await add('a@example.com','meena@example.com',5000,'Meena')).status,409,'shares stay within 100%');assert.equal((await add('a@example.com','meena@example.com',null,'Meena')).status,201,'share can be set later');
 const raj=await get('raj@example.com','view=manage');assert.deepEqual(raj.homes.map(h=>[h.id,h.canManage,h.canEdit]),[['home-a',true,true]]);
 assert.deepEqual(raj.investors.map(i=>[i.email,i.share,i.kind]).sort(),[['a@example.com',4000,'team'],['meena@example.com',0,'partner'],['raj@example.com',6000,'partner']]);
 assert.equal((await post('raj@example.com',entry('home-a',{note:'Paid by Raj'}))).status,201);assert.equal((await post('raj@example.com',entry('home-b'))).status,404);
 assert.equal((await get('raj@example.com','bill='+raj.entries.at(-1).id)).type,'image/png');
 assert.equal((await post('raj@example.com',{action:'payout.save',propertyId:'home-a',email:'meena@example.com',amount:500,date:'2026-12-10',note:'UPI'})).status,201,'every host manages the property');
 assert.equal((await get('meena@example.com','view=investor')).payouts.length,1);
 assert.equal((await post('raj@example.com',{action:'investor.remove',propertyId:'home-a',email:'a@example.com'})).status,403,'co-hosts do not change partners');
 assert.equal((await post('raj@example.com',{action:'investor.invite',propertyId:'home-a',email:'zz@example.com',name:'Zed'})).status,403,'only the main host adds partners');
 assert.equal((await post('a@example.com',{action:'investor.remove',propertyId:'home-a',email:'a@example.com'})).status,409,'cannot remove yourself');
 assert.equal((await post('a@example.com',{action:'investor.update',propertyId:'home-a',email:'a@example.com',name:'Host A',share:5000})).status,409,'shares stay within 100%');
 assert.equal((await post('a@example.com',{action:'investor.remove',propertyId:'home-a',email:'raj@example.com'})).status,200);
 assert.equal((await get('raj@example.com','view=manage')).status,403);assert.equal((await get('raj@example.com','bill='+raj.entries.at(-1).id)).status,404);
});
test('money put in by each investor is recorded by the host and seen only by that investor',async()=>{
 await post('a@example.com',{action:'investor.invite',propertyId:'home-a',email:'cap@example.com',name:'Cap One',share:1000});
 await post('cap@example.com',{action:'invite.answer',propertyId:'home-a',accept:true});
 assert.equal((await post('a@example.com',{action:'contribution.save',propertyId:'home-a',email:'cap@example.com',amount:5000000,date:'2026-12-01',note:'NEFT'})).status,201);
 assert.equal((await post('b@example.com',{action:'contribution.save',propertyId:'home-a',email:'cap@example.com',amount:1,date:'2026-12-01'})).status,404);
 assert.equal((await post('a@example.com',{action:'contribution.save',propertyId:'home-a',email:'nobody@example.com',amount:1,date:'2026-12-01'})).status,404);
 const mine=await get('cap@example.com','view=investor');assert.equal(mine.contributions.length,1);assert.equal(mine.contributions[0].amount,5000000);
 assert.equal((await get('meena@example.com','view=investor')).contributions.length,0);
 const id=(await get('a@example.com','view=manage')).contributions.find(c=>c.email==='cap@example.com').id;
 assert.equal((await post('b@example.com',{action:'contribution.delete',id})).status,404);
 assert.equal((await post('a@example.com',{action:'contribution.delete',id})).status,200);
});
test('only the host gives access: investors cannot ask for it',async()=>{
 assert.equal((await post('new@example.com',{action:'request.create',propertyId:'home-b',message:'I invested 20%'})).status,403);
 assert.equal((await get('new@example.com','view=investor')).homes.length,0);
 assert.ok(!sql.prepare("SELECT 1 FROM platform_emails WHERE subject LIKE 'Investor access request%'").get());
});
test('anyone with a share is a co-host with full host access',async()=>{
 sql.prepare("INSERT INTO property_investors(property_id,email,name,share,status,invited_by,created_at,joined_at) VALUES('home-b','old@example.com','Old Partner',2000,'active','b@example.com',?,?)").run(now,now);
 const a=await tenancy.accessForEmail('old@example.com');assert.equal(a.role,'company_admin');assert.deepEqual(a.propertyIds,['home-b']);
 const v=await get('old@example.com','view=manage');assert.deepEqual(v.homes.map(h=>[h.id,h.canManage]),[['home-b',true]]);
 assert.equal((await post('old@example.com',{action:'investor.invite',propertyId:'home-b',email:'new2@example.com',name:'New Two'})).status,403,'only the main host adds partners');assert.equal(v.homes[0].lead,false);
 sql.prepare("DELETE FROM property_investors WHERE property_id='home-b'").run();sql.prepare("DELETE FROM property_hosts WHERE property_id='home-b'").run();
});
test('splitting the investment sets shares from the money each partner put in',async()=>{
 for(const [e,n] of [['c2@example.com','Cee'],['d2@example.com','Dee'],['e2@example.com','Eee']])assert.equal((await post('b@example.com',{action:'investor.invite',propertyId:'home-b',email:e,name:n})).status,201);
 const split=(people)=>post('b@example.com',{action:'split.save',propertyId:'home-b',date:'2026-12-01',people});
 assert.equal((await split([{email:'b@example.com',amount:7000000}])).status,400,'every partner needs an amount');
 assert.equal((await split([['b@example.com',7000000],['c2@example.com',3000000],['d2@example.com',10000000],['e2@example.com',5000000]].map(([email,amount])=>({email,amount})))).status,200);
 let v=await get('b@example.com','view=manage');
 assert.deepEqual(v.investors.map(i=>[i.email,i.share]).sort(),[['b@example.com',2800],['c2@example.com',1200],['d2@example.com',4000],['e2@example.com',2000]]);
 assert.equal(v.homes[0].invested,25000000);assert.equal(v.contributions.filter(c=>c.propertyId==='home-b').length,4);
 assert.equal((await split(['b@example.com','c2@example.com','d2@example.com','e2@example.com'].map(email=>({email,amount:1000000})))).status,200);
 v=await get('b@example.com','view=manage');assert.deepEqual(v.investors.map(i=>i.share),[2500,2500,2500,2500]);assert.equal(v.contributions.filter(c=>c.propertyId==='home-b').length,4,'a new split replaces the last one');
 assert.equal((await post('a@example.com',{action:'split.save',propertyId:'home-b',date:'2026-12-01',people:[]})).status,404);
 for(const e of ['c2@example.com','d2@example.com','e2@example.com'])await post('b@example.com',{action:'investor.remove',propertyId:'home-b',email:e});
 sql.prepare("DELETE FROM property_investors WHERE property_id='home-b'").run();sql.prepare("DELETE FROM investor_contributions WHERE property_id='home-b'").run();sql.prepare("DELETE FROM property_account_settings WHERE property_id='home-b'").run();
});
test('the main host transfers share from one partner to another',async()=>{
 await post('b@example.com',{action:'investor.invite',propertyId:'home-b',email:'t2@example.com',name:'Tee'});
 const move=(by,from,to,share)=>post(by,{action:'share.transfer',propertyId:'home-b',from,to,share});
 assert.equal((await move('t2@example.com','b@example.com','t2@example.com',1000)).status,403);
 assert.equal((await move('b@example.com','b@example.com','t2@example.com',6000)).status,409,'cannot give more than they have');assert.equal((await move('b@example.com','b@example.com','t2@example.com',10001)).status,400,'never more than 100%');
 assert.equal((await move('b@example.com','b@example.com','t2@example.com',2000)).status,200);
 const v=await get('b@example.com','view=manage');assert.deepEqual(v.investors.map(i=>[i.email,i.share]).sort(),[['b@example.com',3000],['t2@example.com',7000]]);assert.equal(v.homes[0].lead,true);
 await post('b@example.com',{action:'investor.remove',propertyId:'home-b',email:'t2@example.com'});sql.prepare("DELETE FROM property_investors WHERE property_id='home-b'").run();
});
test('a deleted property disappears for its host and its investors',async()=>{sql.prepare('INSERT INTO property_deletions VALUES(?,?,?)').run('home-b','b@example.com',now);assert.equal((await get('b@example.com','view=manage')).homes.length,0);assert.equal((await get('new@example.com','view=investor')).homes.length,0);assert.equal((await post('b@example.com',entry('home-b'))).status,404)});
test('month sums, shares and monthly reminders',()=>{
 const e=(o)=>({id:'1',propertyId:'p',kind:'expense',category:'Rent',amount:100,date:'2026-10-31',note:'',repeat:false,repeatDay:31,hasBill:false,...o});
 const r=math.report([e({}),e({kind:'income',amount:1000,date:'2026-12-01'}),e({amount:50,date:'2025-01-01'})],'12','2026-12-23');assert.equal(r.rows.length,12);assert.equal(r.net,900);assert.equal(r.rows.at(-1).net,1000);
 assert.equal(math.monthsIn('fy',[],'2027-02-10')[0],'2026-04');assert.equal(math.monthsIn('fy',[],'2026-04-01').length,1);assert.equal(math.shareOf(900,3333),300);
 assert.deepEqual(math.dueEntries([e({repeat:true})],'2026-12-31').map(x=>x.date),['2026-11-30','2026-12-31']);
 assert.equal(math.dueEntries([e({repeat:true}),e({date:'2026-11-30'})],'2026-12-31').length,0);
});
