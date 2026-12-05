import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHmac} from 'node:crypto';
import ts from 'typescript';
const src=readFileSync(new URL('../lib/cashfree.ts',import.meta.url),'utf8');
const m=await import('data:text/javascript;base64,'+Buffer.from(ts.transpile(src,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext})).toString('base64'));

test('₹100 per booking to Gomzo, the rest to the host',()=>{
 assert.deepEqual(m.splitFor(2000,100,true),{gomzo:100,host:1900});
 assert.deepEqual(m.splitFor(5376.5,100,true),{gomzo:100,host:5276.5});
 // Gomzo's own homes have no host vendor: Gomzo keeps it all.
 assert.deepEqual(m.splitFor(2000,100,false),{gomzo:2000,host:0});
 // A booking that is not more than the fee leaves nothing to split.
 assert.deepEqual(m.splitFor(80,100,true),{gomzo:80,host:0});
});

test('config reads secrets, defaults to sandbox and a ₹100 fee',()=>{
 assert.equal(m.cashfreeConfig({}),null);
 assert.deepEqual(m.cashfreeConfig({CASHFREE_APP_ID:'a',CASHFREE_SECRET_KEY:'s'}),{appId:'a',secret:'s',env:'sandbox',fee:100});
 assert.equal(m.cashfreeConfig({CASHFREE_APP_ID:'a',CASHFREE_SECRET_KEY:'s',CASHFREE_ENV:'production',GOMZO_BOOKING_FEE:'150'}).fee,150);
 assert.equal(m.cashfreeConfig({CASHFREE_APP_ID:'a',CASHFREE_SECRET_KEY:'s',CASHFREE_ENV:'production'}).env,'production');
 assert.equal(m.pgBase('sandbox'),'https://sandbox.cashfree.com/pg');
 assert.equal(m.v2Base('production'),'https://api.cashfree.com/api/v2');
});

test('ids, phones and IST timestamps in Cashfree formats',()=>{
 assert.equal(m.cfId('ANG-1A2B3C4D'),'ANG-1A2B3C4D');
 assert.equal(m.vendorIdFor('co 9/x'),'gz_co_9_x');
 assert.equal(m.cfPhone('+91 98765 43210'),'9876543210');
 assert.equal(m.cfPhone('09876543210'),'9876543210');
 assert.equal(m.cfPhone('+44 7700 900123'),'');
 assert.equal(m.istStamp(Date.parse('2026-12-13T06:30:05Z')),'2026-12-13 12:00:05');
 assert.equal(m.releaseAt('2026-12-13'),Date.parse('2026-12-13T06:30:00Z'));
 assert.ok(m.validIfsc('HDFC0001234')&&!m.validIfsc('HDFC1001234'));
 assert.ok(m.validPan('ABCDE1234F')&&!m.validPan('ABCD1234F'));
 assert.ok(m.validAccount('50100123456789')&&!m.validAccount('12ab'));
});

test('webhook signature matches Cashfree (base64 HMAC-SHA256 of timestamp + body)',async()=>{
 const body='{"type":"PAYMENT_SUCCESS_WEBHOOK"}',ts=String(Date.now()),secret='topsecret';
 const sig=createHmac('sha256',secret).update(ts+body).digest('base64');
 assert.equal(await m.webhookSignature(secret,ts,body),sig);
 assert.equal(await m.webhookValid(secret,ts,body,sig),true);
 assert.equal(await m.webhookValid(secret,ts,body+' ',sig),false);
 assert.equal(await m.webhookValid('other',ts,body,sig),false);
 assert.equal(await m.webhookValid(secret,null,body,sig),false);
 const old=String(Date.now()-3*86400000);
 assert.equal(await m.webhookValid(secret,old,body,createHmac('sha256',secret).update(old+body).digest('base64')),false);
});

test('client sends the split with the order and releases the host share on the v2 API',async()=>{
 const calls=[];const f=async(url,init)=>{calls.push({url,init});return new Response(JSON.stringify(url.endsWith('/orders')?{payment_session_id:'sess_1',order_status:'ACTIVE'}:{status:'OK'}),{status:200})};
 const cf=m.cashfreeClient({appId:'id',secret:'sec',env:'sandbox',fee:100},f);
 const o=await cf.createOrder({orderId:'ANG-1',amount:2000,note:'n',customer:{id:'g1',name:'Asha',email:'a@x.in',phone:'9876543210'},returnUrl:'https://www.gomzo.co/my-bookings',notifyUrl:'https://www.gomzo.co/api/payments/cashfree',split:{vendorId:'gz_c1',amount:1900}});
 assert.equal(o.payment_session_id,'sess_1');
 const body=JSON.parse(calls[0].init.body);
 assert.deepEqual(body.order_splits,[{vendor_id:'gz_c1',amount:1900}]);
 assert.equal(body.order_amount,2000);assert.equal(calls[0].init.headers['x-client-id'],'id');
 await cf.releaseVendor('ANG-1','gz_c1',Date.parse('2026-12-13T06:30:00Z'));
 assert.equal(calls[1].url,'https://test.cashfree.com/api/v2/easy-split/orders/ANG-1/settlement-eligibility/vendors/gz_c1');
 assert.equal(calls[1].init.method,'PUT');
 assert.deepEqual(JSON.parse(calls[1].init.body),{settlementEligibilityDateUpdate:'2026-12-13 12:00:00'});
 await cf.refund('ANG-1',{refundId:'rf_ANG-1',amount:2000,note:'x',split:{vendorId:'gz_c1',amount:1900}});
 assert.deepEqual(JSON.parse(calls[2].init.body).refund_splits,[{vendor_id:'gz_c1',amount:1900}]);
 const bad=m.cashfreeClient({appId:'id',secret:'sec',env:'sandbox',fee:100},async()=>new Response(JSON.stringify({message:'order_id already exists',code:'order_already_exists'}),{status:409}));
 await assert.rejects(()=>bad.getOrder('x'),e=>e instanceof m.CashfreeError&&e.status===409&&/already exists/.test(e.message));
});
