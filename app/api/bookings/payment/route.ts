import {database,json,identity,config} from '@/lib/server';
import {canManageBooking,ensureTenancy,sameOrigin} from '@/lib/tenancy';
import {cleanUtr,validUtr} from '@/lib/payments';
import {platformJob,platformMessage,propertyRecipients} from '@/lib/email/platform';
import {findProperty} from '@/lib/property-data';
import {readHold,holdOpen,cancelHeld,HOLD_REASON} from '@/lib/payment-hold';
import {mailJob} from '@/lib/email/service';
import {pushTo,bookingAlertRecipients} from '@/lib/push';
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
 const hold=await readHold(row.id);
 if(b.action==='expire'||b.action==='cancel'){
  if(!hold||row.status!=='payment_pending')return json({error:'This booking is not waiting for payment.'},409);
  if(b.action==='expire'&&Date.now()<hold.expires_at-5000)return json({error:'There is still time to pay.'},409);
  return await cancelHeld(row.id,b.action==='expire'?HOLD_REASON:'Guest cancelled before paying.')?json({ok:true,status:'cancelled'}):json({error:'This booking was already updated.'},409);
 }
 if(row.status!=='payment_pending')return json({error:row.status==='cancelled'?'Time ran out, so this booking was cancelled and the dates were freed.':'This booking is not waiting for payment.'},409);
 if(hold&&!holdOpen(hold.expires_at))return json({error:'Time ran out for this payment. Please book again.'},410);
 const utr=cleanUtr(b.utr);
 // A repeated tap (or a retry after a dropped connection) with the same reference changes nothing and alerts nobody twice.
 if(!hold){const done=await db.prepare('SELECT utr,submitted_at FROM booking_payments WHERE booking_id=?').bind(row.id).first<{utr:string;submitted_at:number}>();if(done&&(!utr||done.utr===utr))return json({ok:true,utr:done.utr,submittedAt:done.submitted_at})}
 if(!validUtr(utr))return json({error:'Enter the UTR / UPI transaction ID from your payment app (6–35 letters or numbers).'},400);
 const home=await findProperty(row.property_id,true),now=Date.now();
 const booking={...row,property_name:home?.name||row.property_id,utr};
 const quick=!!hold,details:Record<string,string>={Reference:row.id,Home:booking.property_name,Guest:row.name,...(utr?{'UTR / UPI reference':utr}:{}),Amount:'INR '+row.total,'Check-in':row.check_in,'Check-out':row.check_out};
 const admin=(config().CONTACT_EMAIL||config().ADMIN_EMAIL||'').trim();
 const hostEmails=home?await propertyRecipients(home.id,home.companyId):[];
 const result=await db.batch([
  db.prepare('INSERT INTO booking_payments(booking_id,utr,submitted_at,submitted_by) VALUES(?,?,?,?) ON CONFLICT(booking_id) DO UPDATE SET utr=excluded.utr,submitted_at=excluded.submitted_at,submitted_by=excluded.submitted_by').bind(row.id,utr,now,u.email),
  ...(admin?[mailJobOnce(db,booking,admin,now)]:[]),
  ...hostEmails.map(email=>platformJob(email,platformMessage(quick?'New paid booking · review payment & ID':'Guest payment submitted',quick?'The guest paid by UPI from the Gomzo booking page. Check the exact amount reached your UPI app and review the guest ID, then mark the booking paid to confirm it, or reject it.':'The guest marked this booking as paid. Check your UPI app for this UTR and the exact amount, then mark the booking paid.',details,'/host?section=bookings'),`payment-${row.id}-${now}-${email}`)),
  ...(quick?[mailJob(db,booking,'guest-request',row.email),db.prepare('DELETE FROM booking_holds WHERE booking_id=?').bind(row.id)]:[]),
 ]);
 if(quick&&home){try{await pushTo(await bookingAlertRecipients(home.id),{title:'💰 New paid booking · '+booking.property_name,body:`${row.name} says they paid ₹${Number(row.total).toLocaleString('en-IN')} · ${row.check_in} → ${row.check_out}\nRef ${row.id} · check payment & ID`,url:'/host?section=bookings',tag:row.id})}catch{console.error('Payment push alert failed')}}
 return result[0].meta.changes?json({ok:true,utr,submittedAt:now}):json({error:'Could not save the payment reference. Please try again.'},500);
}
// The standard mail job id is one per booking and kind; a guest may resubmit a corrected UTR, so each submission gets its own id.
function mailJobOnce(db:D1Database,booking:any,recipient:string,at:number){return db.prepare('INSERT OR IGNORE INTO booking_emails(id,booking_id,kind,recipient,payload,created_at) VALUES(?,?,?,?,?,?)').bind(`${booking.id}:payment-submitted:${at}`,booking.id,'payment-submitted',recipient,JSON.stringify(booking),at)}
// Host: payment not found — clear the reference so the guest sees the QR again and can resubmit.
export async function DELETE(req:Request){
 if(!sameOrigin(req))return json({error:'Open the host dashboard.'},403);
 const u=await identity();if(!u)return json({error:'Sign in required.'},401);
 let b:any;try{b=await req.json()}catch{return json({error:'Invalid request.'},400)}
 if(typeof b.id!=='string'||!await canManageBooking(b.id))return json({error:'Booking not found.'},404);
 await ensureTenancy();const db=database();
 const r=await db.prepare("DELETE FROM booking_payments WHERE booking_id=? AND EXISTS(SELECT 1 FROM bookings WHERE id=? AND status='payment_pending')").bind(b.id,b.id).run();
 return r.meta.changes?json({ok:true}):json({error:'No payment reference to clear.'},409);
}
