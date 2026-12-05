import {database} from './server';
import {ensureTenancy} from './tenancy';
import {gatewayConfig} from './gateway-settings';
import {cashfreeClient,CashfreeError,splitFor,cfId,cfPhone,releaseAt,vendorIdFor} from './cashfree';
import {PLATFORM_COMPANY} from './payments';
import {paidBatch} from './booking-paid';

// Online payments through Cashfree (see lib/cashfree.ts for the money flow).
// gateway_orders: one Cashfree order per "pay now" booking, its split and where the money is.
// payout_accounts: a host company's bank account, registered as a Cashfree Easy Split vendor.
//   Only the last 4 digits of the account and PAN are kept here; Cashfree holds the full details.

export const GATEWAY_HOLD_MS=10*60_000;

let ready=false;
export async function ensureGateway(){
 if(ready)return;await ensureTenancy();const db=database();
 await db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS gateway_orders(booking_id TEXT PRIMARY KEY,order_id TEXT NOT NULL UNIQUE,session_id TEXT NOT NULL,env TEXT NOT NULL,amount REAL NOT NULL,gomzo_amount REAL NOT NULL,host_amount REAL NOT NULL,vendor_id TEXT,status TEXT NOT NULL,cf_payment_id TEXT,bank_reference TEXT,paid_at INTEGER,release_at INTEGER,released_at INTEGER,release_error TEXT,release_attempts INTEGER NOT NULL DEFAULT 0,refund_id TEXT,refund_status TEXT,refunded_at INTEGER,refund_error TEXT,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL)'),
  db.prepare('CREATE TABLE IF NOT EXISTS payout_accounts(company_id TEXT PRIMARY KEY,vendor_id TEXT NOT NULL UNIQUE,holder TEXT NOT NULL,account_last4 TEXT NOT NULL,ifsc TEXT NOT NULL,pan_last4 TEXT NOT NULL,account_type TEXT NOT NULL,phone TEXT NOT NULL,email TEXT NOT NULL,status TEXT NOT NULL,remarks TEXT NOT NULL DEFAULT \'\',env TEXT NOT NULL,checked_at INTEGER NOT NULL,updated_at INTEGER NOT NULL,updated_by TEXT NOT NULL)'),
 ]);
 for(const sql of ["ALTER TABLE payout_accounts ADD COLUMN method TEXT NOT NULL DEFAULT 'bank'","ALTER TABLE payout_accounts ADD COLUMN upi_vpa TEXT NOT NULL DEFAULT ''",'ALTER TABLE gateway_orders ADD COLUMN fee_amount REAL NOT NULL DEFAULT 0','ALTER TABLE gateway_orders ADD COLUMN gst_amount REAL NOT NULL DEFAULT 0','ALTER TABLE gateway_orders ADD COLUMN charge_amount REAL NOT NULL DEFAULT 0','ALTER TABLE gateway_orders ADD COLUMN fee_gst_amount REAL NOT NULL DEFAULT 0']){try{await db.prepare(sql).run()}catch{}}
 ready=true;
}

/** Cashfree settings: saved by the super admin in Payments (preferred), else the CASHFREE_* worker secrets. */
export async function gatewaySetup(){const c=await gatewayConfig();return c?{cfg:c,cf:cashfreeClient(c)}:null}

export type PayoutAccount={method:string;upi_vpa:string;company_id:string;vendor_id:string;holder:string;account_last4:string;ifsc:string;pan_last4:string;account_type:string;phone:string;email:string;status:string;remarks:string;env:string;checked_at:number;updated_at:number};

/** The host's payout account, refreshing its Cashfree status while it is still being verified. */
export async function payoutAccount(companyId:string,refresh=true):Promise<PayoutAccount|null>{
 await ensureGateway();const db=database();
 const row=await db.prepare('SELECT * FROM payout_accounts WHERE company_id=?').bind(companyId).first<PayoutAccount>();
 const g=(await gatewaySetup());
 if(!row||!g||row.env!==g.cfg.env)return row||null;
 if(refresh&&row.status!=='ACTIVE'&&Date.now()-row.checked_at>60_000){
  try{const v=await g.cf.getVendor(row.vendor_id);const status=String(v.status||row.status).toUpperCase(),remarks=String(v.remarks||'');
   await db.prepare('UPDATE payout_accounts SET status=?,remarks=?,checked_at=? WHERE company_id=?').bind(status,remarks,Date.now(),companyId).run();return {...row,status,remarks,checked_at:Date.now()}}
  catch{await db.prepare('UPDATE payout_accounts SET checked_at=? WHERE company_id=?').bind(Date.now(),companyId).run()}
 }
 return row;
}

/**
 * Whether a home can be paid online, and to whom. Gomzo's own homes: the whole amount stays with Gomzo.
 * A host company's home: only once its payout account is ACTIVE in Cashfree (otherwise the UPI flow is used).
 */
export async function gatewayPlan(companyId:string|null|undefined){
 const g=(await gatewaySetup());if(!g)return null;
 const company=companyId||PLATFORM_COMPANY;
 if(company===PLATFORM_COMPANY)return {vendorId:null as string|null,cfg:g.cfg};
 const acct=await payoutAccount(company).catch(()=>null);
 if(!acct||acct.status!=='ACTIVE'||acct.env!==g.cfg.env)return null;
 return {vendorId:acct.vendor_id as string|null,cfg:g.cfg};
}

export type GatewayOrder={booking_id:string;order_id:string;session_id:string;env:string;amount:number;gomzo_amount:number;host_amount:number;vendor_id:string|null;status:string;cf_payment_id:string|null;bank_reference:string|null;paid_at:number|null;release_at:number|null;released_at:number|null;release_error:string|null;release_attempts:number;refund_id:string|null;refund_status:string|null;refunded_at:number|null;refund_error:string|null};

export async function gatewayOrder(bookingId:string){
 await ensureGateway();
 return database().prepare('SELECT * FROM gateway_orders WHERE booking_id=?').bind(bookingId).first<GatewayOrder>();
}

/** Creates the Cashfree order (with the host's split) for a booking that is already saved and holding its dates. */
export async function startOrder(b:{id:string;total:number;gst:number;name:string;email:string;phone:string;userId:string;propertyName:string;checkIn:string;checkOut:string},plan:{vendorId:string|null},origin:string){
 const g=(await gatewaySetup());if(!g)throw new CashfreeError('Online payment is not set up.',0);
 await ensureGateway();
 const split=splitFor(b.total,{fee:g.cfg.fee,feeGstPct:g.cfg.feeGstPct,gst:b.gst,gstTo:g.cfg.gstTo,chargePct:g.cfg.chargePct},!!plan.vendorId);
 const phone=cfPhone(b.phone);if(!phone)throw new CashfreeError('Enter a 10-digit Indian mobile number to pay online.',400,'phone');
 const orderId=cfId(b.id);
 const customerId=cfId('g'+(await shortHash(b.email.toLowerCase())),50);
 const o=await g.cf.createOrder({orderId,amount:b.total,note:`Gomzo ${b.id} · ${b.propertyName} · ${b.checkIn} to ${b.checkOut}`,
  customer:{id:customerId,name:b.name,email:b.email,phone},
  returnUrl:`${origin}/my-bookings?cf_booking=${encodeURIComponent(b.id)}`,notifyUrl:`${origin}/api/payments/cashfree`,
  split:plan.vendorId&&split.host>0?{vendorId:plan.vendorId,amount:split.host}:null,tags:{booking:b.id}});
 if(!o.payment_session_id)throw new CashfreeError('Cashfree did not start the payment.',502);
 const now=Date.now();
 await database().prepare('INSERT INTO gateway_orders(booking_id,order_id,session_id,env,amount,gomzo_amount,host_amount,vendor_id,status,release_at,created_at,updated_at,fee_amount,gst_amount,charge_amount,fee_gst_amount) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(booking_id) DO UPDATE SET session_id=excluded.session_id,updated_at=excluded.updated_at')
  .bind(b.id,orderId,o.payment_session_id,g.cfg.env,b.total,split.gomzo,split.host,plan.vendorId&&split.host>0?plan.vendorId:null,'created',plan.vendorId&&split.host>0?releaseAt(b.checkOut):null,now,now,split.fee,split.gst,split.charge,split.feeGst).run();
 return {orderId,sessionId:o.payment_session_id,mode:g.cfg.env,split};
}

async function shortHash(s:string){const d=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));return Array.from(d.slice(0,10),x=>x.toString(16).padStart(2,'0')).join('')}

/**
 * Asks Cashfree whether the booking's order is paid and records it. Safe to call many times.
 * 'paid' also covers a payment that arrived after the booking was cancelled (it is refunded automatically).
 */
export async function syncOrder(bookingId:string):Promise<'paid'|'pending'|'failed'>{
 const order=await gatewayOrder(bookingId);if(!order)return 'failed';
 if(order.status==='paid'||order.status==='refunded')return 'paid';
 const g=(await gatewaySetup());if(!g)return 'pending';
 const payments=await g.cf.orderPayments(order.order_id);
 const ok=(Array.isArray(payments)?payments:[]).find(p=>String(p.payment_status).toUpperCase()==='SUCCESS');
 if(!ok)return (Array.isArray(payments)&&payments.length&&payments.every(p=>['FAILED','USER_DROPPED','CANCELLED'].includes(String(p.payment_status).toUpperCase())))?'failed':'pending';
 if(Math.abs(Number(ok.payment_amount)-order.amount)>0.009){console.error('Cashfree amount mismatch',bookingId);return 'pending'}
 await markPaid(order,String(ok.cf_payment_id),String(ok.bank_reference||''));
 return 'paid';
}

async function markPaid(order:GatewayOrder,cfPaymentId:string,bankRef:string){
 const db=database(),now=Date.now();
 const claimed=await db.prepare("UPDATE gateway_orders SET status='paid',cf_payment_id=?,bank_reference=?,paid_at=?,updated_at=? WHERE booking_id=? AND status NOT IN ('paid','refunded')").bind(cfPaymentId,bankRef||null,now,now,order.booking_id).run();
 if(!claimed.meta.changes)return;// another request already recorded it
 const row=await db.prepare('SELECT * FROM bookings WHERE id=?').bind(order.booking_id).first<any>();
 if(row?.status==='payment_pending'){
  const ref=bankRef||('CF'+cfPaymentId);
  const {statements,push}=await paidBatch(db,row,ref,'cashfree',now,{quick:true,via:'online'});
  await db.batch(statements);await push();return;
 }
 // The money arrived after the booking was cancelled (for example the timer ran out): give it straight back.
 await refundBooking(order.booking_id,'Booking was cancelled before the payment arrived.').catch(e=>console.error('Late payment refund failed',e));
}

/** Stops a cancelled booking's order from being paid later. Best effort. */
export async function closeOrder(bookingId:string){
 const order=await gatewayOrder(bookingId);const g=(await gatewaySetup());if(!order||!g||order.status!=='created')return;
 try{await g.cf.terminateOrder(order.order_id)}catch{}
 await database().prepare("UPDATE gateway_orders SET status='closed',updated_at=? WHERE booking_id=? AND status='created'").bind(Date.now(),bookingId).run();
}

/** Full refund to the guest (host's split is taken back from their held share). */
export async function refundBooking(bookingId:string,note:string){
 const order=await gatewayOrder(bookingId);const g=(await gatewaySetup());
 if(!order||!g||order.status!=='paid'||order.refund_id)return null;
 const refundId=cfId('rf_'+order.order_id);
 const db=database();
 await db.prepare('UPDATE gateway_orders SET refund_id=?,updated_at=? WHERE booking_id=? AND refund_id IS NULL').bind(refundId,Date.now(),bookingId).run();
 try{
  const r=await g.cf.refund(order.order_id,{refundId,amount:order.amount,note,split:order.vendor_id&&order.host_amount>0?{vendorId:order.vendor_id,amount:order.host_amount}:null});
  await db.prepare("UPDATE gateway_orders SET status='refunded',refund_status=?,refunded_at=?,refund_error=NULL,updated_at=? WHERE booking_id=?").bind(String(r.refund_status||'PENDING'),Date.now(),Date.now(),bookingId).run();
  return r;
 }catch(e){
  await db.prepare('UPDATE gateway_orders SET refund_id=NULL,refund_error=?,updated_at=? WHERE booking_id=?').bind(e instanceof Error?e.message.slice(0,300):'Refund failed',Date.now(),bookingId).run();
  throw e;
 }
}

/** Cron: once a guest has checked out, release the host's held share. */
export async function releaseDuePayouts(now=Date.now()){
 const g=(await gatewaySetup());if(!g)return 0;await ensureGateway();const db=database();
 const due=(await db.prepare("SELECT o.* FROM gateway_orders o JOIN bookings b ON b.id=o.booking_id WHERE o.status='paid' AND o.vendor_id IS NOT NULL AND o.released_at IS NULL AND o.release_attempts<8 AND o.release_at<=? AND b.status='confirmed' AND o.env=? LIMIT 25").bind(now,g.cfg.env).all<GatewayOrder>()).results;
 let done=0;
 for(const o of due){
  try{await g.cf.releaseVendor(o.order_id,o.vendor_id!,now);await db.prepare('UPDATE gateway_orders SET released_at=?,release_error=NULL,updated_at=? WHERE booking_id=?').bind(now,now,o.booking_id).run();done++}
  catch(e){
   const msg=e instanceof Error?e.message:'Release failed';
   // Past the deferral window Cashfree has already paid the host on its own schedule.
   if(/max_eligib|beyond/i.test(msg)){await db.prepare('UPDATE gateway_orders SET released_at=?,release_error=?,updated_at=? WHERE booking_id=?').bind(now,'Paid out by Cashfree on its schedule.',now,o.booking_id).run();continue}
   await db.prepare('UPDATE gateway_orders SET release_attempts=release_attempts+1,release_error=?,updated_at=? WHERE booking_id=?').bind(msg.slice(0,300),now,o.booking_id).run();
  }
 }
 return done;
}

/** Cron: online bookings whose payment window closed — record late payments before the hold expiry cancels them. */
export async function syncOpenOrders(bookingIds:string[]){
 const paid=new Set<string>();
 for(const id of bookingIds){try{if(await syncOrder(id)==='paid')paid.add(id)}catch{}}
 return paid;
}
