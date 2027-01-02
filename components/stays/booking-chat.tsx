'use client';
import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {MessageCircle,Send,X} from 'lucide-react';
import './booking-chat.css';

type Msg={id:string;side:'guest'|'host';sender_name:string;body:string;created_at:number};
type Thread={booking:{id:string;property_name:string;check_in:string;check_out:string;status:string;guest_name:string};side:'guest'|'host';messages:Msg[];otherReadAt:number};

// Unread counts for every Chat button on the page, fetched together in one request.
const counts=new Map<string,number>();const subs=new Set<()=>void>();let queue=new Set<string>(),timer:ReturnType<typeof setTimeout>|null=null;
function want(id:string,as:'guest'|'host'){queue.add(id);if(timer)return;timer=setTimeout(async()=>{const ids=[...queue];queue=new Set();timer=null;try{const r=await fetch(as==='host'?'/api/messages?unread=host&ids='+encodeURIComponent(ids.join(',')):'/api/messages?threads=guest');if(!r.ok)return;const d:Record<string,{unread:number}>=await r.json();for(const [k,v] of Object.entries(d))counts.set(k,v.unread);subs.forEach(f=>f())}catch{}},60)}
function useUnread(id:string,as:'guest'|'host'){useEffect(()=>{want(id,as)},[id,as]);return useSyncExternalStore(cb=>{subs.add(cb);return()=>{subs.delete(cb)}},()=>counts.get(id)||0,()=>0)}
const time=(t:number)=>new Date(t).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'});

/** "Chat" button for a booking row; opens the thread between the guest and the hosts. */
export function BookingChatButton({bookingId,as='host',label}:{bookingId:string;as?:'guest'|'host';label?:string}){
 const [open,setOpen]=useState(false);const unread=useUnread(bookingId,as);
 return <>
  <button type="button" className="booking-chat-button" onClick={()=>setOpen(true)} aria-label={unread?`Chat, ${unread} new`:'Chat'}><MessageCircle size={15} aria-hidden="true"/>{label||'Chat'}{unread>0&&<span className="booking-chat-badge">{unread}</span>}</button>
  {open&&<BookingChat bookingId={bookingId} as={as} onClose={()=>{setOpen(false);counts.set(bookingId,0);subs.forEach(f=>f())}}/>}
 </>;
}

export function BookingChat({bookingId,as,onClose}:{bookingId:string;as:'guest'|'host';onClose:()=>void}){
 const [t,setT]=useState<Thread|null>(null),[error,setError]=useState(''),[text,setText]=useState(''),[busy,setBusy]=useState(false);
 const list=useRef<HTMLDivElement>(null),input=useRef<HTMLTextAreaElement>(null);
 useEffect(()=>{let live=true;const load=async()=>{try{const r=await fetch(`/api/messages?booking=${encodeURIComponent(bookingId)}${as==='host'?'&as=host':''}`);const d:any=await r.json();if(!r.ok)throw Error(d.error||"Could not open the chat.");if(live)setT(d)}catch(e){if(live)setError(e instanceof Error?e.message:'Could not open the chat.')}};load();const i=setInterval(()=>{if(document.visibilityState==='visible')load()},5000);return()=>{live=false;clearInterval(i)}},[bookingId,as]);
 useEffect(()=>{list.current?.scrollTo({top:list.current.scrollHeight})},[t?.messages.length]);
 useEffect(()=>{const k=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose()};addEventListener('keydown',k);input.current?.focus();return()=>removeEventListener('keydown',k)},[onClose]);
 async function send(e?:React.FormEvent){e?.preventDefault();const body=text.trim();if(!body||busy)return;setBusy(true);setError('');
  // Optimistic: the message shows at once as "Sending…", is swapped for the saved one, or is taken back with the text restored.
  const temp='pending-'+Date.now();setText('');setT(x=>x?{...x,messages:[...x.messages,{id:temp,side:x.side||as,sender_name:'',body,created_at:Date.now()} as Msg]}:x);
  try{const r=await fetch('/api/messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({booking:bookingId,body,as})});const d:any=await r.json();if(!r.ok)throw Error(d.error||"Message not sent.");setT(x=>x?{...x,messages:x.messages.map(m=>m.id===temp?d.message:m)}:x)}catch(e){setT(x=>x?{...x,messages:x.messages.filter(m=>m.id!==temp)}:x);setText(current=>current||body);setError(e instanceof Error?e.message:'Message not sent.')}finally{setBusy(false)}}
 const me=t?.side||as,last=[...(t?.messages||[])].reverse().find(m=>m.side===me);
 return <div className="booking-chat-backdrop" onClick={onClose}>
  <section className="booking-chat" role="dialog" aria-modal="true" aria-label="Booking chat" onClick={e=>e.stopPropagation()}>
   <header><div><b>{t?(me==='host'?t.booking.guest_name:t.booking.property_name)||'Chat':'Chat'}</b><small>{t?`${t.booking.property_name} · ${t.booking.check_in} → ${t.booking.check_out} · ${bookingId}`:bookingId}</small></div><button type="button" className="booking-chat-close" onClick={onClose} aria-label="Close chat"><X size={18}/></button></header>
   <div className="booking-chat-list" ref={list} aria-live="polite">
    {!t&&!error&&<p className="booking-chat-empty">Loading…</p>}
    {t&&!t.messages.length&&<p className="booking-chat-empty">{me==='host'?'No messages yet. Say hello and share check-in details.':'Ask your host anything about your stay.'}</p>}
    {t?.messages.map(m=><div key={m.id} className={'booking-chat-msg '+(m.side===me?'mine':'theirs')+(m.id.startsWith('pending-')?' sending':'')}><p>{m.body}</p><small>{m.side===me?'You':m.sender_name} · {m.id.startsWith('pending-')?'Sending…':time(m.created_at)}{m===last&&t.otherReadAt>=m.created_at?' · Seen':''}</small></div>)}
   </div>
   {error&&<p className="booking-chat-error" role="alert">{error}</p>}
   <form onSubmit={send}><textarea ref={input} value={text} maxLength={2000} rows={1} placeholder="Write a message" aria-label="Message" onChange={e=>setText(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}}}/><button type="submit" disabled={busy||!text.trim()} aria-label="Send"><Send size={17}/></button></form>
  </section>
 </div>;
}
