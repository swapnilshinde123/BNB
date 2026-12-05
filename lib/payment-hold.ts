import {database} from './server';
import {ensureTenancy} from './tenancy';
import {gatewayOrder,syncOpenOrders,closeOrder} from './gateway';
// "Pay now" bookings hold their dates for HOLD_MS while the guest pays in their UPI app.
// If the guest has not tapped "Yes, I've paid" by then, the booking is cancelled and the dates are freed.
// GRACE_MS lets a tap that was sent just before the timer ran out still count.
export const HOLD_MS=3*60_000;
export const GRACE_MS=60_000;
export const HOLD_REASON='Payment was not completed in time.';

export const holdOpen=(expiresAt:number,now=Date.now())=>now<=expiresAt+GRACE_MS;

function cancelStatements(db:D1Database,id:string,reason:string,actor:string,now:number){
 const unpaid="NOT EXISTS(SELECT 1 FROM booking_payments p WHERE p.booking_id=?)";
 return [
  db.prepare(`UPDATE bookings SET status='cancelled',updated_at=? WHERE id=? AND status='payment_pending' AND ${unpaid}`).bind(new Date(now).toISOString(),id,id),
  db.prepare('INSERT INTO booking_resolutions(booking_id,status,reason,actor_email,actor_role,created_at) SELECT ?,?,?,?,?,? WHERE changes()>0 ON CONFLICT(booking_id) DO NOTHING').bind(id,'cancelled',reason,'',actor,now),
  db.prepare("DELETE FROM nights WHERE booking_id=? AND EXISTS(SELECT 1 FROM bookings WHERE id=? AND status='cancelled')").bind(id,id),
  db.prepare("DELETE FROM booking_holds WHERE booking_id=? AND NOT EXISTS(SELECT 1 FROM bookings WHERE id=? AND status='payment_pending')").bind(id,id),
 ];
}

/** Cancels every unpaid "pay now" booking whose hold ran out (plus the grace period). Safe to call often. */
export async function expireHolds(now=Date.now()){
 await ensureTenancy();const db=database();
 const rows=(await db.prepare("SELECT h.booking_id FROM booking_holds h JOIN bookings b ON b.id=h.booking_id WHERE h.expires_at<? AND b.status='payment_pending' AND NOT EXISTS(SELECT 1 FROM booking_payments p WHERE p.booking_id=h.booking_id) LIMIT 50").bind(now-GRACE_MS).all<{booking_id:string}>()).results;
 // Online (Cashfree) bookings: a payment that went through at the last second must not be cancelled.
 const paid=rows.length?await paidOnline(rows.map(r=>r.booking_id)):new Set<string>();
 const expired=rows.filter(r=>!paid.has(r.booking_id));
 if(expired.length){await db.batch(expired.flatMap(r=>cancelStatements(db,r.booking_id,HOLD_REASON,'system',now)));for(const r of expired)await closeOrder(r.booking_id).catch(()=>{})}
 // Holds for bookings that were paid, rejected or cancelled some other way are no longer needed.
 await db.prepare("DELETE FROM booking_holds WHERE booking_id IN (SELECT h.booking_id FROM booking_holds h LEFT JOIN bookings b ON b.id=h.booking_id WHERE b.id IS NULL OR b.status<>'payment_pending' OR EXISTS(SELECT 1 FROM booking_payments p WHERE p.booking_id=h.booking_id))").run();
 return expired.length;
}

export async function readHold(id:string){
 await ensureTenancy();
 return database().prepare('SELECT booking_id,expires_at FROM booking_holds WHERE booking_id=?').bind(id).first<{booking_id:string;expires_at:number}>();
}

async function paidOnline(ids:string[]){
 const online:string[]=[];for(const id of ids)if(await gatewayOrder(id).catch(()=>null))online.push(id);
 return online.length?syncOpenOrders(online):new Set<string>();
}

/** The guest ran out of time or chose not to pay: cancel the held booking at once so the dates free up. */
export async function cancelHeld(id:string,reason:string,now=Date.now()){
 const db=database();
 const r=await db.batch(cancelStatements(db,id,reason,'guest',now));
 return r[0].meta.changes>0;
}
