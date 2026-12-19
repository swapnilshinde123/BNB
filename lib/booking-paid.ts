import {config} from './server';
import {platformJob,platformMessage,propertyRecipients,isGomzoHome} from './email/platform';
import {findProperty} from './property-data';
import {mailJob} from '@/lib/email/service';
import {pushTo,bookingAlertRecipients} from './push';

export type PaidVia='upi'|'online';

/**
 * Everything that happens once a guest's payment is in: the payment record, the hold removal,
 * the guest's "request received" email and the host/admin alerts. Returns D1 statements to batch
 * (the payment row first) plus a push to send after the batch succeeds.
 * quick: a "pay now" booking (held while paying). online: verified by Cashfree, so no UTR check is needed.
 */
export async function paidBatch(db:D1Database,row:any,utr:string,submittedBy:string,now:number,{quick,via}:{quick:boolean;via:PaidVia}){
 const home=await findProperty(row.property_id,true);
 const booking={...row,property_name:home?.name||row.property_id,utr};
 const online=via==='online';
 const details:Record<string,string>={Reference:row.id,Home:booking.property_name,Guest:row.name,...(utr?{[online?'Payment reference':'UTR / UPI reference']:utr}:{}),Amount:'INR '+row.total,'Check-in':row.check_in,'Check-out':row.check_out};
 const admin=isGomzoHome(home?.companyId)?(config().CONTACT_EMAIL||config().ADMIN_EMAIL||'').trim():'';
 const hostEmails=home?await propertyRecipients(home.id,home.companyId):[];
 const subject=online?'New paid booking · paid online, review the ID':quick?'New paid booking · review payment & ID':'Guest payment submitted';
 const text=online?'The guest paid online through Gomzo and Cashfree verified the payment. Review the guest ID, then confirm the booking. If you reject it, the guest is refunded automatically.':quick?'The guest paid by UPI from the Gomzo booking page. Check the exact amount reached your UPI app and review the guest ID, then mark the booking paid to confirm it, or reject it.':'The guest marked this booking as paid. Check your UPI app for this UTR and the exact amount, then mark the booking paid.';
 const statements=[
  db.prepare('INSERT INTO booking_payments(booking_id,utr,submitted_at,submitted_by) VALUES(?,?,?,?) ON CONFLICT(booking_id) DO UPDATE SET utr=excluded.utr,submitted_at=excluded.submitted_at,submitted_by=excluded.submitted_by').bind(row.id,utr,now,submittedBy),
  ...(admin?[db.prepare('INSERT OR IGNORE INTO booking_emails(id,booking_id,kind,recipient,payload,created_at) VALUES(?,?,?,?,?,?)').bind(`${row.id}:payment-submitted:${now}`,row.id,'payment-submitted',admin,JSON.stringify(booking),now)]:[]),
  ...hostEmails.map(email=>platformJob(email,platformMessage(subject,text,details,'/host?section=bookings'),`payment-${row.id}-${now}-${email}`)),
  ...(quick?[mailJob(db,booking,'guest-request',row.email),db.prepare('DELETE FROM booking_holds WHERE booking_id=?').bind(row.id)]:[]),
 ];
 const push=async()=>{if(!quick||!home)return;try{await pushTo(await bookingAlertRecipients(home.id),{title:'💰 New paid booking · '+booking.property_name,body:`${row.name} ${online?'paid':'says they paid'} ₹${Number(row.total).toLocaleString('en-IN')} · ${row.check_in} → ${row.check_out}\nRef ${row.id} · ${online?'check the guest ID':'check payment & ID'}`,url:'/host?section=bookings',tag:row.id})}catch{console.error('Payment push alert failed')}};
 return {statements,push};
}
