import {database,json,identity} from '@/lib/server';
import {canManageBooking,ensureTenancy,sameOrigin} from '@/lib/tenancy';
import {cleanUtr,validUtr} from '@/lib/payments';
import {readHold,holdOpen,cancelHeld,HOLD_REASON} from '@/lib/payment-hold';
import {paidBatch} from '@/lib/booking-paid';
import {gatewayOrder,syncOrder,closeOrder} from '@/lib/gateway';
// Guest: "Mark as paid". For a "pay now" booking (held for 3 minutes) the guest just confirms they paid
// in their UPI app; the UTR is optional. Older bookings still need the UTR.
// The booking stays payment_pending until the host checks the money and the guest's ID and marks it paid.
// action "expire" / "cancel": the guest's timer ran out or they gave up, so the held dates are freed.
export async function POST(req:Request){
 if(!sameOrigin(req))return json({error:'Open My bookings.'},403);
 const u=await identity();if(!u)return json({error:'Please sign in first.'},401);
 let b:any;try{b=await req.json()}catch{return json({error:'Invalid request.'},400)}
 if(typeof b.id!=='string')return json({error:'Booking not found.'},404);
 await ensureTenancy();const db=database();
 const row=await db.prepare('SELECT * FROM bookings WHERE id=?').bind(b.id).first<any>();
 if(!row||(row.user_id!==u.userId&&String(row.email).toLowerCase()!==u.email.toLowerCase()))return json({error:'Booking not found.'},404);
 const hold=await readHold(row.id),order=await gatewayOrder(row.id);
 // Online (Cashfree) booking: ask Cashfree whether the guest has paid. Runs after the checkout window closes and when My bookings opens.
 if(b.action==='verify'){
  if(!order)return json({error:'This booking is not paid online.'},409);
  const status=await syncOrder(row.id).catch(()=>'pending' as const);
  return json({ok:true,status,booking:(await db.prepare('SELECT status FROM bookings WHERE id=?').bind(row.id).first<{status:string}>())?.status||row.status});
 }
 if(b.action==='expire'||b.action==='cancel'){
  if(!hold||row.status!=='payment_pending')return json({error:'This booking is not waiting for payment.'},409);
  if(b.action==='expire'&&Date.now()<hold.expires_at-5000)return json({error:'There is still time to pay.'},409);
  // Never cancel a booking whose online payment already went through.
  if(order&&await syncOrder(row.id).catch(()=>'pending')==='paid')return json({ok:true,status:'paid'});
  const cancelled=await cancelHeld(row.id,b.action==='expire'?HOLD_REASON:'Guest cancelled before paying.');
  if(cancelled&&order)await closeOrder(row.id);
  return cancelled?json({ok:true,status:'cancelled'}):json({error:'This booking was already updated.'},409);
 }
 if(order)return json({error:'This booking is paid online. Finish the payment in the Gomzo payment window.'},409);
 if(row.status!=='payment_pending')return json({error:row.status==='cancelled'?'Time ran out, so this booking was cancelled and the dates were freed.':'This booking is not waiting for payment.'},409);
 if(hold&&!holdOpen(hold.expires_at))return json({error:'Time ran out for this payment. Please book again.'},410);
 const utr=cleanUtr(b.utr);
 // A repeated tap (or a retry after a dropped connection) with the same reference changes nothing and alerts nobody twice.
 if(!hold){const done=await db.prepare('SELECT utr,submitted_at FROM booking_payments WHERE booking_id=?').bind(row.id).first<{utr:string;submitted_at:number}>();if(done&&(!utr||done.utr===utr))return json({ok:true,utr:done.utr,submittedAt:done.submitted_at})}
 if(!validUtr(utr))return json({error:'Enter the UTR / UPI transaction ID from your payment app (6–35 letters or numbers).'},400);
 const now=Date.now(),quick=!!hold;
 const {statements,push}=await paidBatch(db,row,utr,u.email,now,{quick,via:'upi'});
 const result=await db.batch(statements);
 await push();
 return result[0].meta.changes?json({ok:true,utr,submittedAt:now}):json({error:'Could not save the payment reference. Please try again.'},500);
}
// Host: payment not found — clear the reference so the guest sees the QR again and can resubmit.
export async function DELETE(req:Request){
 if(!sameOrigin(req))return json({error:'Open the host dashboard.'},403);
 const u=await identity();if(!u)return json({error:'Sign in required.'},401);
 let b:any;try{b=await req.json()}catch{return json({error:'Invalid request.'},400)}
 if(typeof b.id!=='string'||!await canManageBooking(b.id))return json({error:'Booking not found.'},404);
 await ensureTenancy();const db=database();
 if(await gatewayOrder(b.id))return json({error:'This booking was paid online and Cashfree verified the payment. Reject it instead to refund the guest.'},409);
 const r=await db.prepare("DELETE FROM booking_payments WHERE booking_id=? AND EXISTS(SELECT 1 FROM bookings WHERE id=? AND status='payment_pending')").bind(b.id,b.id).run();
 return r.meta.changes?json({ok:true}):json({error:'No payment reference to clear.'},409);
}
