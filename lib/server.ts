import {timedDatabase} from './timing';
import {hostAccess,ensureTenancy} from './tenancy';
import {env} from 'cloudflare:workers';
import {mailJob} from '@/lib/email/service';
import type {BookingMail,MailKind} from '@/lib/email/templates';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {readGoogleUser,readSessionUser} from '@/app/google-auth';
export function config(){return env as unknown as Record<string,string>}
export async function identity(){
 const google=await readGoogleUser(config().GOOGLE_CLIENT_ID);
 if(google)return google;
 try{const session=await readSessionUser(database() as any);if(session)return session}catch{}
 // The Sites mock identity is only for local preview. Production must use the
 // verified Google token; never trust caller-supplied identity headers on a Worker.
 return import.meta.env.DEV?getChatGPTUser():null;
}
export async function isAdmin(){return (await hostAccess()).role!=='guest'}
export function database(){if(!env.DB)throw new Error('Database unavailable');return timedDatabase(env.DB)}
export function json(data:unknown,status=200){return Response.json(data,{status,headers:{'Cache-Control':'no-store'}})}
export async function transition(id:string,status:string,resolution?:{reason?:string;actorEmail?:string;actorRole?:string;mailNote?:string}){
 const {idReady,bookingIdsApproved}=await import('./guest-id');if(status==='confirmed'&&idReady()&&!await bookingIdsApproved(id))return false;
 if(!['payment_pending','confirmed','rejected','cancelled'].includes(status))throw new Error('Invalid booking status');
 const from=status==='confirmed'?'payment_pending':'pending';
 await ensureTenancy();
 const db=database();
 const row=status==='rejected'
  ?await db.prepare("SELECT * FROM bookings WHERE id=? AND status IN ('pending','payment_pending')").bind(id).first<BookingMail>()
  :status==='cancelled'?await db.prepare("SELECT * FROM bookings WHERE id=? AND status IN ('pending','payment_pending','confirmed')").bind(id).first<BookingMail>()
  :await db.prepare('SELECT * FROM bookings WHERE id=? AND status=?').bind(id,from).first<BookingMail>();
 if(!row)return false;
 const previous=row.status;
 const home=await db.prepare('SELECT name FROM properties WHERE id=?').bind(row.property_id).first<{name:string}>();
 const {properties}=await import('@/lib/properties');
 const booking={...row,status,previous_status:previous,...(resolution?.mailNote?{note:resolution.mailNote}:{}),property_name:home?.name||properties.find(p=>p.id===row.property_id)?.name||row.property_id};
 const emailKind=status==='payment_pending'?'payment-pending':status as MailKind;
 // Never ask a guest to pay before the home's host has saved where the money should go.
 if(status==='payment_pending'){const {paymentSettingsForProperty}=await import('./payments');const s=await paymentSettingsForProperty(row.property_id);if(!s)return false;(booking as BookingMail).upi=s.upiId}
 const result=await db.batch([
  db.prepare('UPDATE bookings SET status=?,updated_at=? WHERE id=? AND status=?').bind(status,new Date().toISOString(),id,previous),
  mailJob(db,booking,emailKind,row.email,true),
  ...(['cancelled','rejected'].includes(status)?[db.prepare('INSERT INTO booking_resolutions(booking_id,status,reason,actor_email,actor_role,created_at) SELECT ?,?,?,?,?,? WHERE changes()>0 ON CONFLICT(booking_id) DO NOTHING').bind(id,status,resolution?.reason?.trim().slice(0,500)||'',resolution?.actorEmail||'',resolution?.actorRole||'host',Date.now())]:[]),
  db.prepare("DELETE FROM nights WHERE booking_id=? AND EXISTS(SELECT 1 FROM bookings WHERE id=? AND status IN ('rejected','cancelled'))").bind(id,id)
 ]);
 return result[0].meta.changes>0;
}
