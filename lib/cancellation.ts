// Gomzo cancellation policy: guests can cancel for free (full refund) until 24 hours before check-in.
// Check-in is 12 PM India time, so the deadline is 12 PM IST the day before check-in.
// A request the host has not accepted yet, or an unpaid booking, can be cancelled at any time.
export const CANCEL_HOURS=24;
export const checkInAt=(checkIn:string)=>Date.parse(checkIn+'T12:00:00+05:30');
export const cancelDeadline=(checkIn:string)=>checkInAt(checkIn)-CANCEL_HOURS*3600_000;
export const freeCancelOpen=(checkIn:string,now=Date.now())=>now<cancelDeadline(checkIn);
export function deadlineLabel(checkIn:string){
 return new Date(cancelDeadline(checkIn)).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',hour12:true}).replace(/\s?(am|pm)$/i,m=>m.toUpperCase());
}
/** Whether the guest may cancel this booking now, and why not. paid: money has been taken (UPI or online). */
export function guestCancel(b:{status:string;check_in:string},paid:boolean,now=Date.now()):{ok:true}|{ok:false;reason:string}{
 if(!['pending','payment_pending','confirmed'].includes(b.status))return {ok:false,reason:'This booking can no longer be cancelled.'};
 if((paid||b.status==='confirmed')&&!freeCancelOpen(b.check_in,now))return {ok:false,reason:`Free cancellation ended at ${deadlineLabel(b.check_in)} (24 hours before check-in). Please message your host.`};
 return {ok:true};
}
export const POLICY_TEXT='Free cancellation until 24 hours before check-in (12 PM the day before) with a full refund. After that, the booking can’t be cancelled or refunded.';
