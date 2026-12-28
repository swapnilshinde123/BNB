import {database,identity,json,config} from '@/lib/server';
import {canManageBooking,ensureTenancy,sameOrigin} from '@/lib/tenancy';
import {cleanBody,ensureMessages,markRead,summaries,type Message,type Side} from '@/lib/messages';
import {pushTo,bookingAlertRecipients} from '@/lib/push';
import {platformJob,platformMessage,propertyRecipients,isGomzoHome} from '@/lib/email/platform';
import {findProperty} from '@/lib/property-data';

type Row={id:string;user_id:string;email:string;name:string;property_id:string;check_in:string;check_out:string;status:string};
const isGuest=(b:Row,u:{userId:string;email:string})=>b.user_id===u.userId||String(b.email).toLowerCase()===u.email.toLowerCase();

// Which side the signed-in person is on for this booking. A host who is also the guest picks with ?as=host.
async function sideFor(b:Row,u:{userId:string;email:string},want:string|null):Promise<Side|null>{
 const guest=isGuest(b,u);
 if(want==='host')return await canManageBooking(b.id)?'host':null;
 if(guest)return 'guest';
 return await canManageBooking(b.id)?'host':null;
}

/**
 * GET ?booking=ID[&as=host][&after=ms]  messages of one booking (marks them read for that side)
 * GET ?threads=guest                       the signed-in guest's bookings with unread counts and last message
 * GET ?unread=host&ids=A,B                 unread counts for hosts, for the booking list badges
 */
export async function GET(req:Request){
 const u=await identity();if(!u)return json({error:'Please sign in first.'},401);
 await ensureTenancy();await ensureMessages();const db=database(),q=new URL(req.url).searchParams;
 if(q.get('threads')==='guest'){
  const rows=(await db.prepare('SELECT id FROM bookings WHERE user_id=? OR lower(email)=lower(?) ORDER BY created_at DESC LIMIT 200').bind(u.userId,u.email).all<{id:string}>()).results;
  return json(await summaries(rows.map(r=>r.id),'guest'));
 }
 if(q.get('unread')==='host'){
  const ids=(q.get('ids')||'').split(',').filter(x=>/^[A-Z0-9-]{4,40}$/i.test(x)).slice(0,200),allowed:string[]=[];
  for(const id of ids)if(await canManageBooking(id))allowed.push(id);
  return json(await summaries(allowed,'host'));
 }
 const id=q.get('booking')||'';
 const b=await db.prepare('SELECT id,user_id,email,name,property_id,check_in,check_out,status FROM bookings WHERE id=?').bind(id).first<Row>();
 const side=b?await sideFor(b,u,q.get('as')):null;
 if(!b||!side)return json({error:'Chat not found.'},404);
 const after=Number(q.get('after'))||0;
 const messages=(await db.prepare('SELECT id,booking_id,side,sender_name,body,created_at FROM booking_messages WHERE booking_id=? AND created_at>? ORDER BY created_at ASC LIMIT 500').bind(b.id,after).all<Message>()).results;
 const now=Date.now();await markRead(b.id,side,now);
 const other=await db.prepare('SELECT read_at FROM booking_message_reads WHERE booking_id=? AND side=?').bind(b.id,side==='guest'?'host':'guest').first<{read_at:number}>();
 const home=await findProperty(b.property_id,true);
 return json({booking:{id:b.id,property_id:b.property_id,property_name:home?.name||'',check_in:b.check_in,check_out:b.check_out,status:b.status,guest_name:b.name},side,messages,otherReadAt:other?.read_at||0,serverNow:now});
}

// POST {booking, body, as?}: send a message. The other side gets a push alert and an email.
export async function POST(req:Request){
 if(!sameOrigin(req))return json({error:'Open the chat in Gomzo.'},403);
 const u=await identity();if(!u)return json({error:'Please sign in first.'},401);
 let b:any;try{b=await req.json()}catch{return json({error:'Invalid request.'},400)}
 const body=cleanBody(b.body);if(!body)return json({error:'Write a message first.'},400);
 await ensureTenancy();await ensureMessages();const db=database();
 const row=await db.prepare('SELECT id,user_id,email,name,property_id,check_in,check_out,status FROM bookings WHERE id=?').bind(String(b.booking||'')).first<Row>();
 const side=row?await sideFor(row,u,b.as==='host'?'host':null):null;
 if(!row||!side)return json({error:'Chat not found.'},404);
 const recent=await db.prepare('SELECT COUNT(*) AS n FROM booking_messages WHERE booking_id=? AND sender_email=? AND created_at>?').bind(row.id,u.email.toLowerCase(),Date.now()-10*60_000).first<{n:number}>();
 if((recent?.n||0)>=40)return json({error:'Too many messages. Please wait a few minutes.'},429);
 const now=Date.now(),home=await findProperty(row.property_id,true);
 const name=side==='guest'?(row.name||u.displayName||'Guest').split(' ')[0]:(u.displayName||'Your host').split(' ')[0];
 const msg:Message={id:'msg-'+crypto.randomUUID(),booking_id:row.id,side,sender_name:name,body,created_at:now};
 const statements=[db.prepare('INSERT INTO booking_messages(id,booking_id,side,sender_email,sender_name,body,created_at) VALUES(?,?,?,?,?,?,?)').bind(msg.id,row.id,side,u.email.toLowerCase(),name,body,now)];
 statements.push(db.prepare('INSERT INTO booking_message_reads(booking_id,side,read_at) VALUES(?,?,?) ON CONFLICT(booking_id,side) DO UPDATE SET read_at=MAX(read_at,excluded.read_at)').bind(row.id,side,now));
 // Email the other side at most once per 15 minutes per thread, so a quick back-and-forth isn't a pile of emails.
 const lastMail=await db.prepare('SELECT MAX(created_at) AS t FROM booking_messages WHERE booking_id=? AND side=? AND created_at<?').bind(row.id,side,now).first<{t:number|null}>();
 const mail=!lastMail?.t||now-lastMail.t>15*60_000;
 const preview=body.length>280?body.slice(0,277)+'…':body,details={Booking:row.id,Home:home?.name||'',Dates:`${row.check_in} to ${row.check_out}`,Message:preview};
 const slot=Math.floor(now/(15*60_000));
 if(mail){
  if(side==='host')statements.push(platformJob(row.email,platformMessage(`New message from ${name} · ${home?.name||'your host'}`,'Your host sent you a message about your booking. Reply in the Gomzo app or in My bookings.',details,'/my-bookings',true),`chat-${row.id}-guest-${slot}`));
  else{const to=new Set([...(await propertyRecipients(row.property_id,home?.companyId).catch(()=>[] as string[]))]);if(isGomzoHome(home?.companyId)&&config().ADMIN_EMAIL)to.add(config().ADMIN_EMAIL.toLowerCase());for(const e of to)statements.push(platformJob(e,platformMessage(`New message from ${name} (guest)`,'A guest sent a message about their booking. Reply from Bookings in your host space.',details,'/host?section=bookings'),`chat-${row.id}-${e}-${slot}`))}
 }
 await db.batch(statements);
 try{
  if(side==='guest')await pushTo(await bookingAlertRecipients(row.property_id),{title:`💬 ${name} · ${home?.name||'Guest message'}`,body:preview,url:'/host?section=bookings',tag:'chat-'+row.id});
  else await pushTo([row.email],{title:`💬 ${name} · ${home?.name||'Your host'}`,body:preview,url:'/my-bookings',tag:'chat-'+row.id});
 }catch{}
 return json({ok:true,message:msg},201);
}
