import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
const root=resolve(import.meta.dirname,'..'),out=resolve(root,'.tmp/tenancy-tests');mkdirSync(out,{recursive:true});
const sql=new DatabaseSync(':memory:');for(const f of readdirSync(resolve(root,'drizzle')).filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync(resolve(root,'drizzle',f),'utf8'));
const db={prepare(query){let args=[];return {bind(...values){args=values;return this},async first(){return sql.prepare(query).get(...args)||null},async all(){return {results:sql.prepare(query).all(...args)}},async run(){const r=sql.prepare(query).run(...args);return {meta:{changes:r.changes}}}}},async batch(commands){// D1 runs batches one at a time; queue them the same way here.
const run=async()=>{sql.exec('BEGIN');try{const results=[];for(const c of commands)results.push(await c.run());sql.exec('COMMIT');return results}catch(e){sql.exec('ROLLBACK');throw e}};const p=(globalThis.__batchQueue||Promise.resolve()).then(run,run);globalThis.__batchQueue=p.catch(()=>{});return p}};
const state={email:'owner@example.com',db};globalThis.__tenancy=state;
const mock=resolve(out,'server.mjs');writeFileSync(mock,`export const config=()=>({ADMIN_EMAIL:'owner@example.com'});export const identity=async()=>globalThis.__tenancy.email?{email:globalThis.__tenancy.email,userId:globalThis.__tenancy.email,displayName:'Host'}:null;export const database=()=>globalThis.__tenancy.db;export const json=(data,status=200)=>Response.json(data,{status});export const isAdmin=async()=> (await (await import('./lib_tenancy.ts.mjs')).hostAccess()).role!=='guest';export const transition=async()=>true;`);
const mockIds=resolve(out,'guest-id.mjs');writeFileSync(mockIds,`export const idReady=()=>false;export const idPhase=()=>'before_booking';export const attachGuestIds=async()=>[];export const bookingIdsApproved=async()=>true;export const purgeGuestIds=async()=>{};`);const mockMail=resolve(out,'mail.mjs');writeFileSync(mockMail,`export const mailJob=(db)=>db.prepare('SELECT 1');export const emailPolicy=()=>({configured:false,adminOnly:true});`);
const built=new Map();
function compile(file){file=resolve(root,file);if(built.has(file))return built.get(file);const target=resolve(out,file.slice(root.length+1).replaceAll('/','_')+'.mjs');built.set(file,target);let code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;code=code.replace(/from\s+(['"])([^'"]+)\1/g,(all,q,spec)=>{let dependency;if(spec==='@/lib/server'||spec==='./server'||spec==='../server')dependency=mock;else if(spec==='@/lib/email/service')dependency=mockMail;else if(spec==='@/lib/guest-id'||spec==='./guest-id')dependency=mockIds;else if(spec.startsWith('@/'))dependency=compile(spec.slice(2)+'.ts');else if(spec.startsWith('.'))dependency=compile(resolve(dirname(file),spec+'.ts'));else return all;return 'from '+JSON.stringify(pathToFileURL(dependency).href)});writeFileSync(target,code);return target}
const load=async file=>import(pathToFileURL(compile(file)).href);
const team=await load('app/api/team/route.ts'),accept=await load('app/api/team/accept/route.ts'),props=await load('app/api/properties/route.ts'),review=await load('app/api/properties/review/route.ts'),tenancy=await load('lib/tenancy.ts'),bookings=await load('app/api/bookings/route.ts'),availability=await load('app/api/availability/route.ts'),pricing=await load('app/api/pricing/route.ts'),emailAction=await load('app/api/bookings/email-action/route.ts');
const directory=await load('app/api/host-directory/route.ts'),paySettings=await load('app/api/payment-settings/route.ts'),offline=await load('app/api/bookings/offline/route.ts'),payment=await load('app/api/bookings/payment/route.ts');
const req=(path,body,method='POST',origin='https://host.test')=>new Request('https://host.test'+path,{method,headers:{origin,'Content-Type':'application/json'},...(method==='GET'?{}:{body:JSON.stringify(body)})});
const invite=async(email,companyName)=>{state.email='owner@example.com';const r=await team.POST(req('/api/team',{email,companyName}));assert.equal(r.status,201);const row=sql.prepare('SELECT * FROM host_invitations WHERE email=? AND status=?').get(email,'pending');const mail=JSON.parse(sql.prepare('SELECT payload FROM platform_emails WHERE id=?').get('invite-'+row.id).payload);const token=new URL(mail.text.match(/https:\/\/\S+/)[0]).searchParams.get('token');return {row,token}};
const draft={whatsapp:'+91 98765 43210',name:'Company A home',area:'Baner',city:'Pune',state:'Maharashtra',address:'A private address in Baner',type:'2 BHK',guests:4,beds:2,baths:2,price:3500,tag:'Peaceful home',category:'Design-led',description:'A comfortable home with plenty of natural light.',lat:18.55,lng:73.78,amenities:['Wi-Fi'],photos:['https://example.com/home.jpg'],active:true};
test('company onboarding, approval and tenant isolation end to end',async()=>{
 const a=await invite('a@example.com','Company A');state.email='intruder@example.com';assert.equal((await accept.POST(req('/api/team/accept',{token:a.token}))).status,403);assert.equal((await tenancy.hostAccess()).role,'guest');
 state.email='a@example.com';assert.equal((await accept.POST(req('/api/team/accept',{token:a.token}))).status,200);assert.equal((await accept.POST(req('/api/team/accept',{token:a.token}))).status,409);assert.equal((await tenancy.hostAccess()).role,'company_admin');assert.equal((await team.GET()).status,403);assert.equal((await directory.GET()).status,403);assert.equal((await team.POST(req('/api/team',{email:'bad@example.com',companyName:'Bad'}))).status,403);
 let r=await props.POST(req('/api/properties',draft));assert.equal(r.status,201);const id=(await r.json()).property.id;let gov=sql.prepare('SELECT * FROM property_governance WHERE property_id=?').get(id);assert.equal(gov.status,'pending');
 state.email=null;assert.ok(!(await (await props.GET(req('/api/properties',null,'GET'))).json()).some(p=>p.id===id));
 const b=await invite('b@example.com','Company B');state.email='b@example.com';assert.equal((await accept.POST(req('/api/team/accept',{token:b.token}))).status,200);assert.equal((await props.PATCH(req('/api/properties',{...draft,id},'PATCH'))).status,404);assert.deepEqual(await (await props.GET(req('/api/properties?admin=1',null,'GET'))).json(),[]);assert.equal(await tenancy.canManageProperty(id),false);assert.equal((await review.POST(req('/api/properties/review',{id,version:1,status:'approved',reason:''}))).status,403);
 assert.equal((await availability.GET(req('/api/availability?propertyId='+id+'&month=2026-12',null,'GET'))).status,404);assert.equal((await availability.POST(req('/api/availability',{propertyId:id,date:'2027-12-01',blocked:true}))).status,404);assert.equal((await pricing.GET(req('/api/pricing?propertyId='+id+'&admin=1',null,'GET'))).status,404);assert.equal((await pricing.PUT(req('/api/pricing',{propertyId:id,version:0,plan:{weekendEnabled:false,weekendPercent:20,rules:[]}},'PUT'))).status,404);
 sql.prepare("INSERT INTO bookings VALUES('ANG-1234ABCD','guest','Guest','guest@example.com','9999999999',?,'2027-12-01','2027-12-03',2,7000,'pending','website','now','now')").run(id);
 sql.prepare("INSERT INTO nights VALUES('fixture-night','ANG-1234ABCD',?,'2027-12-01')").run(id);
 assert.deepEqual(await (await bookings.GET(req('/api/bookings?admin=1',null,'GET'))).json(),[]);assert.equal((await bookings.PATCH(req('/api/bookings',{id:'ANG-1234ABCD',status:'payment_pending'},'PATCH'))).status,403);assert.equal((await bookings.POST(req('/api/bookings',{manual:true,propertyId:id}))).status,403);assert.equal((await emailAction.GET(req('/api/bookings/email-action?id=ANG-1234ABCD&action=payment_pending',null,'GET'))).status,404);assert.equal((await emailAction.POST(req('/api/bookings/email-action?id=ANG-1234ABCD&action=payment_pending',{}))).status,404);
 state.email='a@example.com';const calendar=await (await availability.GET(req('/api/availability?propertyId='+id+'&month=2027-12',null,'GET'))).json();assert.deepEqual(calendar.booked,[{date:'2027-12-01',booking_id:'ANG-1234ABCD',status:'pending',source:'website',name:'Guest'}]);const ownRows=await (await bookings.GET(req('/api/bookings?admin=1',null,'GET'))).json();assert.equal(ownRows.length,1);assert.equal(ownRows[0].host_admins,undefined);assert.equal((await bookings.PATCH(req('/api/bookings',{id:'ANG-1234ABCD',status:'rejected',reason:'x'.repeat(501)},'PATCH'))).status,400);
 state.email='owner@example.com';const owned=(await (await bookings.GET(req('/api/bookings?admin=1',null,'GET'))).json())[0];assert.equal(owned.company_name,'Company A');assert.equal(owned.host_admins[0].email,'a@example.com');assert.equal(owned.host_admins[0].name,'Host');const companies=await (await directory.GET()).json();assert.equal(companies.find(c=>c.name==='Company A').admins[0].name,'Host');assert.equal(companies.find(c=>c.id==='platform').admins[0].email,'owner@example.com');assert.equal((await review.POST(req('/api/properties/review',{id,version:0,status:'approved',reason:''}))).status,409);assert.equal(sql.prepare('SELECT active FROM properties WHERE id=?').get(id).active,0);assert.equal((await review.POST(req('/api/properties/review',{id,version:1,status:'approved',reason:''}))).status,200);assert.equal((await review.POST(req('/api/properties/review',{id,version:1,status:'rejected',reason:'Repeated decision'}))).status,409);
 state.email=null;const publicHome=(await (await props.GET(req('/api/properties',null,'GET'))).json()).find(p=>p.id===id);assert.ok(publicHome);assert.equal(publicHome.companyId,undefined);assert.equal(publicHome.address,undefined);
 state.email='a@example.com';assert.equal((await props.PATCH(req('/api/properties',{...draft,id,name:'Edited home'},'PATCH'))).status,200);gov=sql.prepare('SELECT * FROM property_governance WHERE property_id=?').get(id);assert.equal(gov.version,2);assert.equal(gov.status,'pending');state.email=null;assert.ok(!(await (await props.GET(req('/api/properties',null,'GET'))).json()).some(p=>p.id===id));
 state.email='owner@example.com';assert.equal((await review.POST(req('/api/properties/review',{id,version:2,status:'rejected',reason:'Please add complete photos.'}))).status,200);assert.equal(sql.prepare('SELECT active FROM properties WHERE id=?').get(id).active,0);assert.ok(sql.prepare("SELECT count(*) AS n FROM platform_emails WHERE subject='Property changes requested'").get().n>0);
 assert.equal((await team.PATCH(req('/api/team',{action:'revoke-member',email:'a@example.com'},'PATCH'))).status,200);state.email='a@example.com';assert.equal((await tenancy.hostAccess()).role,'guest');assert.equal((await props.POST(req('/api/properties',draft))).status,403);
 const c=await invite('c@example.com','Company C');assert.equal((await team.PATCH(req('/api/team',{action:'revoke-invite',id:c.row.id},'PATCH'))).status,200);state.email='c@example.com';assert.equal((await accept.POST(req('/api/team/accept',{token:c.token}))).status,409);
 const d=await invite('d@example.com','Company D');sql.prepare('UPDATE host_invitations SET expires_at=0 WHERE id=?').run(d.row.id);state.email='d@example.com';assert.equal((await accept.POST(req('/api/team/accept',{token:d.token}))).status,409);
 state.email='owner@example.com';assert.equal((await team.POST(req('/api/team',{email:'x@example.com',companyName:'X'},'POST','https://evil.test'))).status,403);
 const data=JSON.stringify(await (await team.GET()).json());assert.ok(!data.includes(a.token));assert.ok(!data.includes('token_hash'));
});

test('host UPI settings, guest UTR submission and host review stay isolated per company',async()=>{
 const e=await invite('e@example.com','Company E');state.email='e@example.com';assert.equal((await accept.POST(req('/api/team/accept',{token:e.token}))).status,200);
 const id=(await (await props.POST(req('/api/properties',{...draft,name:'Company E home'}))).json()).property.id;
 state.email='owner@example.com';assert.equal((await review.POST(req('/api/properties/review',{id,version:1,status:'approved',reason:''}))).status,200);
 sql.prepare("INSERT INTO bookings VALUES('ANG-PAY00001','guest2','Guest Two','guest2@example.com','9999999999',?,'2028-01-01','2028-01-03',2,7000,'pending','website','now','now')").run(id);
 state.email='e@example.com';
 assert.deepEqual(await (await paySettings.GET()).json(),{upiId:'',payeeName:'',configured:false,whatsapp:''});
 assert.equal((await bookings.PATCH(req('/api/bookings',{id:'ANG-PAY00001',status:'payment_pending'},'PATCH'))).status,409);
 assert.equal((await paySettings.PUT(req('/api/payment-settings',{upiId:'not a upi',payeeName:'Company E'},'PUT'))).status,400);
 assert.equal((await paySettings.PUT(req('/api/payment-settings',{upiId:'companye@okaxis',payeeName:'Company E'},'PUT','https://evil.test'))).status,403);
 assert.equal((await paySettings.PUT(req('/api/payment-settings',{upiId:'companye@okaxis',payeeName:'Company  E'},'PUT'))).status,200);
 assert.deepEqual(await (await paySettings.GET()).json(),{upiId:'companye@okaxis',payeeName:'Company E',configured:true,whatsapp:''});
 state.email='owner@example.com';assert.equal((await (await paySettings.GET()).json()).upiId,'swapnil69011@ybl');
 sql.prepare("UPDATE bookings SET status='payment_pending' WHERE id='ANG-PAY00001'").run();
 state.email='guest2@example.com';let mine=(await (await bookings.GET(req('/api/bookings',null,'GET'))).json()).find(b=>b.id==='ANG-PAY00001');assert.equal(mine.payment_upi,'companye@okaxis');assert.equal(mine.payment_payee,'Company E');assert.equal(mine.payment_utr,null);
 state.email='intruder@example.com';assert.equal((await payment.POST(req('/api/bookings/payment',{id:'ANG-PAY00001',utr:'412345678901'}))).status,404);
 state.email='guest2@example.com';assert.equal((await payment.POST(req('/api/bookings/payment',{id:'ANG-PAY00001',utr:'12'}))).status,400);
 assert.equal((await payment.POST(req('/api/bookings/payment',{id:'ANG-PAY00001',utr:'4123 4567 8901'}))).status,200);
 mine=(await (await bookings.GET(req('/api/bookings',null,'GET'))).json()).find(b=>b.id==='ANG-PAY00001');assert.equal(mine.payment_utr,'412345678901');
 // A company's home notifies that company's hosts (next line), not the Gomzo admin inbox.
 const adminMail=sql.prepare("SELECT * FROM booking_emails WHERE booking_id='ANG-PAY00001' AND kind='payment-submitted'").get();assert.equal(adminMail,undefined);
 assert.ok(sql.prepare("SELECT count(*) AS n FROM platform_emails WHERE recipient='e@example.com' AND subject='Guest payment submitted'").get().n>0);
 state.email='b@example.com';assert.equal((await payment.DELETE(req('/api/bookings/payment',{id:'ANG-PAY00001'},'DELETE'))).status,404);
 state.email='e@example.com';const row=(await (await bookings.GET(req('/api/bookings?admin=1',null,'GET'))).json()).find(b=>b.id==='ANG-PAY00001');assert.equal(row.payment_utr,'412345678901');
 assert.equal((await payment.DELETE(req('/api/bookings/payment',{id:'ANG-PAY00001'},'DELETE'))).status,200);
 state.email='guest2@example.com';mine=(await (await bookings.GET(req('/api/bookings',null,'GET'))).json()).find(b=>b.id==='ANG-PAY00001');assert.equal(mine.payment_utr,null);
 state.email='e@example.com';assert.equal((await bookings.PATCH(req('/api/bookings',{id:'ANG-PAY00001',status:'confirmed'},'PATCH'))).status,409);
 state.email='guest2@example.com';assert.equal((await payment.POST(req('/api/bookings/payment',{id:'ANG-PAY00001',utr:'412345678902'}))).status,200);
 state.email='e@example.com';assert.equal((await bookings.PATCH(req('/api/bookings',{id:'ANG-PAY00001',status:'confirmed'},'PATCH'))).status,200);state.email='guest2@example.com';
 sql.prepare("UPDATE bookings SET status='confirmed' WHERE id='ANG-PAY00001'").run();assert.equal((await payment.POST(req('/api/bookings/payment',{id:'ANG-PAY00001',utr:'412345678901'}))).status,409);
});

test('host records a WhatsApp booking from the calendar; nights are held and clashes are refused',async()=>{
 const f=await invite('f@example.com','Company F');state.email='f@example.com';assert.equal((await accept.POST(req('/api/team/accept',{token:f.token}))).status,200);
 const id=(await (await props.POST(req('/api/properties',{...draft,name:'Company F home'}))).json()).property.id;
 const body={propertyId:id,checkIn:'2028-02-01',checkOut:'2028-02-04',guests:2,name:'Nandani Sharma',phone:'+91 98765 43210',email:'',source:'whatsapp',amount:9000,status:'confirmed'};
 state.email='b@example.com';assert.equal((await offline.POST(req('/api/bookings/offline',body))).status,404);
 state.email='f@example.com';assert.equal((await offline.POST(req('/api/bookings/offline',{...body,source:'nope'}))).status,400);
 const r=await offline.POST(req('/api/bookings/offline',body));assert.equal(r.status,201);const {id:bid}=await r.json();
 const row=sql.prepare('SELECT * FROM bookings WHERE id=?').get(bid);assert.equal(row.source,'whatsapp');assert.equal(row.status,'confirmed');assert.equal(row.total,9000);
 assert.equal(sql.prepare('SELECT count(*) n FROM nights WHERE booking_id=?').get(bid).n,3);
 assert.equal((await offline.POST(req('/api/bookings/offline',{...body,checkIn:'2028-02-03',checkOut:'2028-02-05'}))).status,409);
 const cal=await (await availability.GET(req('/api/availability?propertyId='+id+'&month=2028-02',null,'GET'))).json();
 assert.deepEqual(cal.booked.map(x=>[x.date,x.source,x.name]),[['2028-02-01','whatsapp','Nandani Sharma'],['2028-02-02','whatsapp','Nandani Sharma'],['2028-02-03','whatsapp','Nandani Sharma']]);
});
