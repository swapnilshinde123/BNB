import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const m=await import('data:text/javascript;base64,'+Buffer.from(ts.transpile(readFileSync(new URL('../lib/coupons.ts',import.meta.url),'utf8'),{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext})).toString('base64'));
const c=(o)=>({id:o.id||Math.random().toString(36).slice(2),kind:'festival',name:'Offer',percent:20,start:'2026-12-20',end:'2026-12-31',enabled:true,...o});
// 2026-12-19 and 2026-12-20 are Saturday and Sunday.
test('date offers may not share a night; first-stay runs alongside them',()=>{
 const diwali=c({id:'d',name:'Diwali',start:'2026-12-21',end:'2026-12-25'});
 const weekend=c({id:'w',kind:'weekend',name:'Weekend',start:'2026-12-01',end:'2026-12-31'});
 assert.equal(m.overlapNights(diwali,weekend).length,0,'Mon–Fri festival does not clash with weekend nights');
 const xmas=c({id:'x',name:'Xmas',start:'2026-12-25',end:'2026-12-27'});
 assert.deepEqual(m.overlapNights(xmas,weekend),['2026-12-26','2026-12-27']);
 assert.deepEqual(m.overlapNights(xmas,diwali),['2026-12-25']);
 assert.match(m.conflictMessage(xmas,[diwali,weekend]),/Diwali \(20% off/);
 const first=c({id:'f',kind:'first',name:'First',start:'2026-12-01',end:'2027-12-01'});
 assert.equal(m.couponConflicts(first,[diwali,weekend,xmas]).length,0);
 assert.equal(m.couponConflicts(c({id:'f2',kind:'first',start:'2026-12-10',end:'2026-12-12'}),[first]).length,1,'two first-stay offers clash');
 assert.equal(m.couponConflicts({...xmas,enabled:false},[weekend]).length,0,'an offer that is off never clashes');
 assert.throws(()=>m.validateCoupons([xmas,weekend]),/overlaps/);
 assert.equal(m.validateCoupons([diwali,weekend,first]).length,3);
 assert.throws(()=>m.validateCoupons([c({percent:60})]),/1 to 50%/);
});
test('only the coupon the guest applied comes off, on the nights it covers',()=>{
 const quote={nights:[{date:'2026-12-19',amount:3000},{date:'2026-12-21',amount:2000}],subtotal:5000,gst:250,total:5250};
 const weekend=c({id:'w',kind:'weekend',name:'Weekend',percent:10,start:'2026-12-01',end:'2026-12-31'});
 const first=c({id:'f',kind:'first',name:'First',percent:20,start:'2026-12-01',end:'2026-12-31'});
 assert.equal(m.applyCoupons(quote,[weekend,first],{coupon:null,firstStay:true}),quote,'nothing comes off on its own');
 const a=m.applyCoupons(quote,[weekend,first],{coupon:'w',firstStay:false});
 assert.equal(a.offer.discount,300);assert.equal(a.subtotal,4700);assert.equal(a.gst,235);assert.equal(a.total,4935);
 assert.deepEqual(a.offer.items.map(i=>[i.name,i.nights,i.discount]),[['Weekend',1,300]]);
 const b=m.applyCoupons(quote,[weekend,first],{coupon:'f',firstStay:true});
 assert.equal(b.offer.discount,1000,'the applied first-stay coupon covers every night');
 assert.equal(m.applyCoupons(quote,[weekend,first],{coupon:'f',firstStay:false}),quote,'first stay needs a first booking');
 assert.deepEqual(b.offer.items.map(i=>[i.name,i.nights]),[['First',2]]);
 assert.equal(m.applyCoupons(quote,[{...weekend,enabled:false}],{coupon:'w',firstStay:false}),quote);
});
test('an older first-stay setting becomes a coupon; homes with no setting have none',()=>{
 assert.deepEqual(m.couponsOf({},'2026-12-05'),[]);
 const [x]=m.couponsOf({firstStayPercent:15,firstStayEnabled:true,firstStayTitle:'Hi {percent}'},'2026-12-05');
 assert.equal(x.kind,'first');assert.equal(x.percent,15);assert.equal(x.start,'2026-12-05');assert.equal(x.end,'2027-12-05');
 assert.equal(m.offerText(x).title,'Hi 15');
 assert.deepEqual(m.couponsOf({coupons:[],firstStayPercent:15},'2026-12-05'),[]);
 assert.equal(m.liveOffers([c({end:'2026-12-01'}),c({id:'live'})],'2026-12-05').map(o=>o.id).join(),'live');
});
