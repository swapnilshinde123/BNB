import {env} from 'cloudflare:workers';
import {config,database,identity} from './server';
import {canManageBooking,ensureTenancy,tokenHash} from './tenancy';
import {supabaseIdBucket,kvIdBucket} from './guest-id-storage';
export const ID_LIMIT=5*1024*1024;
export type IdRow={id:string;user_id:string;property_id:string;booking_id:string|null;ordinal:number;full_name:string;id_type:string;last_four:string;foreign_guest:number;status:string;reason:string;created_at:number;expires_at:number;purged_at:number|null;version:number};
type Bucket={put:(key:string,value:ArrayBuffer,options?:unknown)=>Promise<unknown>;get:(key:string)=>Promise<{body:ReadableStream}|null>;delete:(key:string)=>Promise<void>};
export function idBucket(){const e=env as unknown as {GUEST_IDS?:Bucket;GUEST_IDS_KV?:Parameters<typeof kvIdBucket>[0]};return e.GUEST_IDS||kvIdBucket(e.GUEST_IDS_KV)||supabaseIdBucket()}
export function idPhase(){return config().ID_VERIFICATION_PHASE==='after_payment'?'after_payment':'before_booking'}
export function idReady(){return !!idBucket()&&(config().ID_FILE_SIGNING_KEY||"").length>=32&&config().ID_VERIFICATION_ENABLED==='true'}
let idsReady:Promise<void>|null=null;
export function ensureIds(){if(!idsReady)idsReady=(async()=>{await ensureTenancy();await database().batch([
 database().prepare('CREATE TABLE IF NOT EXISTS guest_ids(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,property_id TEXT NOT NULL,booking_id TEXT,ordinal INTEGER NOT NULL,full_name TEXT NOT NULL,id_type TEXT NOT NULL,last_four TEXT NOT NULL,foreign_guest INTEGER NOT NULL,status TEXT NOT NULL,reason TEXT NOT NULL DEFAULT \'\',created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,purged_at INTEGER,version INTEGER NOT NULL DEFAULT 1)'),
 database().prepare('CREATE UNIQUE INDEX IF NOT EXISTS guest_ids_slot ON guest_ids(user_id,property_id,ifnull(booking_id,\'draft\'),ordinal)'),
 database().prepare('CREATE TABLE IF NOT EXISTS guest_id_files(id TEXT PRIMARY KEY,submission_id TEXT NOT NULL,kind TEXT NOT NULL,object_key TEXT NOT NULL,mime TEXT NOT NULL,size INTEGER NOT NULL)'),
 database().prepare('CREATE TABLE IF NOT EXISTS guest_id_objects(object_key TEXT PRIMARY KEY,expires_at INTEGER NOT NULL)'),
 database().prepare('CREATE TABLE IF NOT EXISTS guest_id_kept(user_id TEXT PRIMARY KEY,file_id TEXT NOT NULL UNIQUE,object_key TEXT NOT NULL UNIQUE,kept_at INTEGER NOT NULL)'),
 database().prepare('CREATE TABLE IF NOT EXISTS guest_id_audit(id TEXT PRIMARY KEY,actor_id TEXT NOT NULL,booking_id TEXT,submission_id TEXT NOT NULL,action TEXT NOT NULL,created_at INTEGER NOT NULL)'),
 database().prepare('CREATE TABLE IF NOT EXISTS guest_id_profiles(user_id TEXT PRIMARY KEY,status TEXT NOT NULL,reviewed_at INTEGER NOT NULL,reviewer_id TEXT NOT NULL,submission_id TEXT NOT NULL,foreign_guest INTEGER NOT NULL DEFAULT 0)'),
 database().prepare('CREATE TABLE IF NOT EXISTS booking_id_requirements(booking_id TEXT PRIMARY KEY,adults INTEGER NOT NULL,reused_primary INTEGER NOT NULL DEFAULT 0)'),
 ])})().catch(error=>{idsReady=null;throw error});return idsReady}
export function auditId(actor:string,row:IdRow,action:string,conditional=false){return database().prepare('INSERT INTO guest_id_audit SELECT ?,?,?,?,?,?'+(conditional?' WHERE changes()>0':'')).bind(crypto.randomUUID(),actor,row.booking_id,row.id,action,Date.now())}
export async function idAccess(row:IdRow,authenticatedUser?:Awaited<ReturnType<typeof identity>>){const u=authenticatedUser===undefined?await identity():authenticatedUser;if(!u)return null;if(row.user_id===u.userId)return {u,host:false};if(row.booking_id&&await canManageBooking(row.booking_id))return {u,host:true};return null}
export async function idProfile(userId:string){await ensureIds();return database().prepare('SELECT status,reviewed_at,foreign_guest FROM guest_id_profiles WHERE user_id=?').bind(userId).first<{status:string;reviewed_at:number;foreign_guest:number}>()}
export async function signingValue(value:string){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(config().ID_FILE_SIGNING_KEY),{name:'HMAC',hash:'SHA-256'},false,['sign']);return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('')}
export async function idFileGrant(fileId:string,userId:string,now=Date.now()){const expires=now+300000,signature=await signingValue(fileId+':'+userId+':'+expires);return '/api/guest-id/file?id='+encodeURIComponent(fileId)+'#expires='+expires+'&signature='+signature}
/** A guest's ID that is free to use for a new booking: never attached, or attached to their own cancelled booking. Binds the user id once. */
export const REUSABLE="(booking_id IS NULL OR booking_id IN (SELECT id FROM bookings WHERE status='cancelled' AND user_id=?))";
/** One submission per adult: the newest. */
export function latestPerAdult<T extends {ordinal:number}>(rows:T[]){const seen=new Set<number>();return rows.filter(r=>!seen.has(r.ordinal)&&!!seen.add(r.ordinal))}
export async function attachGuestIds(userId:string,propertyId:string,bookingId:string,checkout:string,adults:number){
 await ensureIds();const profile=await idProfile(userId),reused=profile?.status==='approved'&&profile.foreign_guest===0;
 // IDs uploaded for this home and not yet used, or used by one of the guest's own bookings that was cancelled
 // (for example the payment timer ran out), so the guest never has to upload again just to retry.
 const rows=latestPerAdult((await database().prepare(`SELECT * FROM guest_ids WHERE user_id=? AND property_id=? AND ${REUSABLE} AND expires_at>? AND purged_at IS NULL AND status='pending' ORDER BY ordinal,created_at DESC`).bind(userId,propertyId,userId,Date.now()).all<IdRow>()).results);
 if(idPhase()==='before_booking')for(let i=1;i<=adults;i++){if(i===1&&reused)continue;if(!rows.some(r=>r.ordinal===i))throw Error('Upload an ID for every adult guest before booking.')}
 const expiry=Date.parse(checkout+'T10:00:00+05:30')+7*86400000;
 return [database().prepare('INSERT INTO booking_id_requirements VALUES(?,?,?)').bind(bookingId,adults,reused?1:0),database().prepare('UPDATE guest_id_kept SET kept_at=? WHERE user_id=?').bind(Date.now(),userId),...rows.filter(r=>r.ordinal<=adults&&!(reused&&r.ordinal===1)).flatMap(row=>[database().prepare(`UPDATE guest_ids SET booking_id=?,expires_at=? WHERE id=? AND user_id=? AND ${REUSABLE}`).bind(bookingId,expiry,row.id,userId,userId),database().prepare('UPDATE guest_id_objects SET expires_at=? WHERE object_key IN (SELECT object_key FROM guest_id_files WHERE submission_id=?) AND EXISTS(SELECT 1 FROM guest_ids WHERE id=? AND booking_id=? AND user_id=?)').bind(expiry,row.id,row.id,bookingId,userId)])];
}
export async function bookingIdsApproved(bookingId:string){await ensureIds();const requirement=await database().prepare('SELECT adults,reused_primary FROM booking_id_requirements WHERE booking_id=?').bind(bookingId).first<{adults:number;reused_primary:number}>();if(!requirement)return true;const rows=(await database().prepare("SELECT ordinal FROM guest_ids WHERE booking_id=? AND status='approved'").bind(bookingId).all<{ordinal:number}>()).results;return Array.from({length:requirement.adults},(_,i)=>i+1).every(i=>i===1&&requirement.reused_primary===1||rows.some(r=>r.ordinal===i))}
export async function purgeGuestIds(){if(!idBucket())return;await ensureIds();await purgeInactiveSavedIds();const rows=(await database().prepare('SELECT * FROM guest_ids WHERE expires_at<=? AND purged_at IS NULL LIMIT 30').bind(Date.now()).all<IdRow>()).results;const objects=(await database().prepare("SELECT object_key FROM guest_id_objects WHERE expires_at<=? AND NOT EXISTS(SELECT 1 FROM guest_id_kept k WHERE k.object_key=guest_id_objects.object_key) LIMIT 100").bind(Date.now()).all<{object_key:string}>()).results;for(const object of objects){await idBucket()!.delete(object.object_key);await database().prepare("DELETE FROM guest_id_objects WHERE object_key=?").bind(object.object_key).run()}for(const row of rows){const files=(await database().prepare('SELECT object_key FROM guest_id_files WHERE submission_id=? AND NOT EXISTS(SELECT 1 FROM guest_id_kept k WHERE k.file_id=guest_id_files.id)').bind(row.id).all<{object_key:string}>()).results;for(const f of files)await idBucket()!.delete(f.object_key);await database().batch([database().prepare('DELETE FROM guest_id_files WHERE submission_id=? AND NOT EXISTS(SELECT 1 FROM guest_id_kept k WHERE k.file_id=guest_id_files.id)').bind(row.id),database().prepare("UPDATE guest_ids SET purged_at=?,full_name='',last_four='' WHERE id=?").bind(Date.now(),row.id),auditId('system',row,'auto_delete')])}}
export function validFile(bytes:Uint8Array,mime:string){return mime==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:mime==='image/png'?bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10':mime==='application/pdf'?new TextDecoder().decode(bytes.slice(0,5))==='%PDF-':false}

/** Saved primary ID (kept after host approval for faster future bookings). Removed when the guest asks, or after 12 months without bookings. */
export const SAVED_ID_INACTIVE_MS=365*86400000;
export async function savedIdFor(userId:string){await ensureIds();return database().prepare('SELECT file_id,object_key,kept_at FROM guest_id_kept WHERE user_id=?').bind(userId).first<{file_id:string;object_key:string;kept_at:number}>()}
export async function deleteSavedId(userId:string,actor:string,action:'guest_delete'|'inactive_delete'){
 await ensureIds();const db=database(),kept=await savedIdFor(userId);
 // The approved profile status depends on the saved file, so it goes too: the next booking asks for a fresh ID.
 const profile=await db.prepare('SELECT submission_id FROM guest_id_profiles WHERE user_id=?').bind(userId).first<{submission_id:string}>();
 if(!kept&&!profile)return false;
 await db.batch([
  db.prepare('DELETE FROM guest_id_kept WHERE user_id=?').bind(userId),
  db.prepare('DELETE FROM guest_id_profiles WHERE user_id=?').bind(userId),
  db.prepare('INSERT INTO guest_id_audit VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),actor,null,profile?.submission_id||kept?.file_id||'',action,Date.now()),
 ]);
 if(kept){
  // A booking still inside its 7-days-after-checkout window keeps its own copy until the normal purge; otherwise delete now.
  const live=await db.prepare('SELECT 1 AS ok FROM guest_id_objects WHERE object_key=? AND expires_at>?').bind(kept.object_key,Date.now()).first();
  if(!live){const bucket=idBucket();if(bucket)await bucket.delete(kept.object_key);await db.batch([db.prepare('DELETE FROM guest_id_objects WHERE object_key=?').bind(kept.object_key),db.prepare('DELETE FROM guest_id_files WHERE id=?').bind(kept.file_id)])}
 }
 return true;
}
export async function purgeInactiveSavedIds(now=Date.now()){
 await ensureIds();const cutoff=now-SAVED_ID_INACTIVE_MS,cutoffIso=new Date(cutoff).toISOString();
 const rows=(await database().prepare('SELECT user_id FROM guest_id_kept k WHERE kept_at<=? AND NOT EXISTS(SELECT 1 FROM bookings b WHERE b.user_id=k.user_id AND b.created_at>?) LIMIT 20').bind(cutoff,cutoffIso).all<{user_id:string}>()).results;
 for(const r of rows)await deleteSavedId(r.user_id,'system','inactive_delete');
}
