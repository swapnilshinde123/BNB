import {database} from '@/lib/server';

// Chat between a guest and the hosts of one booking. One thread per booking; the guest and every
// host who can manage the booking see the same messages.
export type Side='guest'|'host';
export type Message={id:string;booking_id:string;side:Side;sender_name:string;body:string;created_at:number};
let ready=false;
export async function ensureMessages(){
 if(ready)return;
 await database().batch([
  database().prepare('CREATE TABLE IF NOT EXISTS booking_messages(id TEXT PRIMARY KEY,booking_id TEXT NOT NULL,side TEXT NOT NULL,sender_email TEXT NOT NULL,sender_name TEXT NOT NULL,body TEXT NOT NULL,created_at INTEGER NOT NULL)'),
  database().prepare('CREATE INDEX IF NOT EXISTS booking_messages_by_booking ON booking_messages(booking_id,created_at)'),
  database().prepare('CREATE TABLE IF NOT EXISTS booking_message_reads(booking_id TEXT NOT NULL,side TEXT NOT NULL,read_at INTEGER NOT NULL,PRIMARY KEY(booking_id,side))'),
 ]);
 ready=true;
}
export const MAX_BODY=2000;
export function cleanBody(v:unknown){return typeof v==='string'?v.replace(/\r\n/g,'\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').trim().slice(0,MAX_BODY):''}
export async function markRead(bookingId:string,side:Side,at=Date.now()){
 await database().prepare('INSERT INTO booking_message_reads(booking_id,side,read_at) VALUES(?,?,?) ON CONFLICT(booking_id,side) DO UPDATE SET read_at=MAX(read_at,excluded.read_at)').bind(bookingId,side,at).run();
}
/** Per booking: messages from the other side since this side last read the thread, plus the newest message. */
export async function summaries(ids:string[],side:Side){
 const out:Record<string,{unread:number;last:Message|null}>={};if(!ids.length)return out;
 const other=side==='guest'?'host':'guest',db=database();
 for(let i=0;i<ids.length;i+=80){
  const part=ids.slice(i,i+80),q=part.map(()=>'?').join(',');
  const [counts,lasts]=await Promise.all([
   db.prepare(`SELECT m.booking_id,COUNT(*) AS n FROM booking_messages m LEFT JOIN booking_message_reads r ON r.booking_id=m.booking_id AND r.side=? WHERE m.booking_id IN (${q}) AND m.side=? AND m.created_at>COALESCE(r.read_at,0) GROUP BY m.booking_id`).bind(side,...part,other).all<{booking_id:string;n:number}>(),
   db.prepare(`SELECT m.id,m.booking_id,m.side,m.sender_name,m.body,m.created_at FROM booking_messages m WHERE m.booking_id IN (${q}) AND m.created_at=(SELECT MAX(created_at) FROM booking_messages x WHERE x.booking_id=m.booking_id)`).bind(...part).all<Message>(),
  ]);
  for(const id of part)out[id]={unread:0,last:null};
  for(const c of counts.results)out[c.booking_id].unread=c.n;
  for(const l of lasts.results)out[l.booking_id].last=l;
 }
 return out;
}
