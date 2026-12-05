import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=async(path,replace=s=>s)=>import('data:text/javascript;base64,'+Buffer.from(replace(ts.transpile(readFileSync(new URL(path,import.meta.url),'utf8'),{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}))).toString('base64'));
const P=await load('../lib/dashboard-periods.ts');
const periodsUrl='data:text/javascript;base64,'+Buffer.from(ts.transpile(readFileSync(new URL('../lib/dashboard-periods.ts',import.meta.url),'utf8'),{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext})).toString('base64');
const A=await load('../lib/platform-analytics.ts',s=>s.replace(/from ['"]\.\/dashboard-periods['"]/,`from '${periodsUrl}'`));

test('week tab: Monday–Sunday by day, compared with the week before, arrows move by a week',()=>{
 const sel=P.defaultSelection('week','2026-12-05');assert.deepEqual(sel,{kind:'week',from:'2026-11-30',to:'2026-12-06'});
 const d=P.describe(sel);assert.equal(d.buckets.length,7);assert.equal(d.buckets[0].label,'Mon');assert.deepEqual(d.previous,[{start:'2026-11-23',end:'2026-11-30'}]);
 assert.deepEqual(P.shift(sel,-1,'2026-12-05'),{kind:'week',from:'2026-11-23',to:'2026-11-29'});
 assert.equal(P.describe({kind:'week',from:'2026-11-06',to:'2026-12-05'}).buckets[0].label,'6 Nov');
});
test('month tab: one month by week, several months by month, earliest year 2025',()=>{
 const one=P.describe({kind:'month',months:['2026-02']});assert.deepEqual(one.buckets.map(b=>b.label),['1–7','8–14','15–21','22–28']);
 const many=P.describe({kind:'month',months:['2026-12','2026-10','2026-11']});assert.equal(many.label,'Oct, Nov, Dec 2026');assert.equal(P.describe({kind:'month',months:['2026-01','2026-02','2026-03','2026-04']}).buckets.length,3);assert.deepEqual(many.buckets.map(b=>b.label),['Oct','Nov','Dec']);assert.equal(many.previous[0].start,'2026-07-01');
 assert.deepEqual(P.yearsSince('2026-12-05'),[2025,2026]);
 assert.equal(P.shift({kind:'year',year:2025},-1,'2026-12-05').year,2025);
 assert.equal(P.describe({kind:'year',year:2025}).previous.length,0);
});
test('analytics: Gomzo and platform bookings, awaiting, cancellations and abandoned pay-now holds',()=>{
 const b=(id,status,check_in,extra={})=>({id,status,check_in,check_out:check_in,property_id:'h1',total:4000,name:'',email:'',phone:'',guests:2,source:'website',created_at:'',...extra});
 const bookings=[b('1','confirmed','2026-12-02'),b('2','pending','2026-12-09'),b('3','payment_pending','2026-12-10',{payment_submitted_at:1}),b('4','cancelled','2026-12-11',{resolution_reason:'Plans changed'}),b('5','cancelled','2026-12-12',{resolution_reason:'Payment was not completed within 3 minutes.'}),b('6','external','2026-12-03'),b('7','confirmed','2026-11-20')];
 const stays=[{id:'a',platform:'airbnb',property_id:'h1',check_in:'2026-12-04',check_out:'2026-12-06',cancelled:false},{id:'b',platform:'airbnb',property_id:'h1',check_in:'2026-12-20',check_out:'2026-12-22',cancelled:true},{id:'c',platform:'booking',property_id:'h1',check_in:'2026-12-25',check_out:'2026-12-26',cancelled:false}];
 const s=A.dashboardAnalytics(bookings,stays,{kind:'month',months:['2026-12']});
 assert.deepEqual(s.rows.map(r=>[r.key,r.total,r.confirmed,r.awaiting,r.cancelled]),[['gomzo',1,1,2,1],['airbnb',1,1,null,1],['booking',1,1,null,0]]);
 assert.equal(s.total,3);assert.equal(s.newRequests,1);assert.equal(s.paymentCheck,1);assert.equal(s.value,4000);assert.equal(s.cancelled,2);
 assert.equal(s.previousTotal,1);assert.equal(s.growth,200);
 assert.equal(s.bars.reduce((n,x)=>n+x.total,0),3);
 const rejected=A.dashboardAnalytics([b('9','rejected','2026-12-05',{resolution_reason:'.C'})],[],{kind:'month',months:['2026-12']});assert.equal(rejected.total,0);assert.equal(rejected.rejected,1);assert.equal(rejected.bars.reduce((n,x)=>n+x.total,0),0);
});
test('pages: slices and clamps',async()=>{
 const src=readFileSync(new URL('../components/stays/pager.tsx',import.meta.url),'utf8').replace(/^import .*$/gm,'');
 const m=await import('data:text/javascript;base64,'+Buffer.from(ts.transpile(src.split('/** Page numbers')[0],{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext})).toString('base64'));
 const xs=Array.from({length:23},(_,i)=>i+1);
 assert.deepEqual(m.pageOf(xs,1,10).items,[1,2,3,4,5,6,7,8,9,10]);assert.equal(m.pageOf(xs,3,10).items.length,3);assert.equal(m.pageOf(xs,9,10).page,3);assert.equal(m.pageOf([],1,5).pages,1);
});
