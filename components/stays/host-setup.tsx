'use client';
import {useEffect,useState} from 'react';
import {Dialog} from 'radix-ui';
import {Bell,ArrowRight,CheckCircle2,X} from 'lucide-react';
import type {SetupItem} from '@/lib/host-setup-rules';
import './host-setup.css';
export function useHostSetup(enabled:boolean,revision:string){
 const [items,setItems]=useState<SetupItem[]>([]),[error,setError]=useState('');
 useEffect(()=>{if(!enabled){setItems([]);return}let current:AbortController|undefined,disposed=false;
 const load=async()=>{current?.abort();current=new AbortController();try{const r=await fetch('/api/host-setup',{cache:'no-store',signal:current.signal});const data=await r.json();if(!r.ok)throw Error(data.error);if(!disposed){setItems(data.items);setError('')}}catch(e){if(!disposed&&!(e instanceof Error&&e.name==='AbortError'))setError('Could not refresh setup notifications.')}};
 const focus=()=>{if(document.visibilityState==='visible')void load()};void load();const timer=setInterval(focus,60000);window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);
 return()=>{disposed=true;current?.abort();clearInterval(timer);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus)};
 },[enabled,revision]);return {items,error};
}
function Tasks({items,onAction}:{items:SetupItem[];onAction:(item:SetupItem)=>void}){return <ul className="host-setup-list">{items.map(item=><li key={item.id}><span className={'host-setup-dot'+(!item.actionable?' waiting':'')}/><div><b>{item.title}</b><small>{item.detail}</small></div>{item.actionable?<button type="button" aria-label={item.title+' — '+item.detail} onClick={()=>onAction(item)}>Open <ArrowRight size={14}/></button>:<span className="host-setup-waiting">In review</span>}</li>)}</ul>}
export function HostSetupBell({items,error,onAction}:{items:SetupItem[];error:string;onAction:(item:SetupItem)=>void}){
 const [open,setOpen]=useState(false);return <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Trigger className="host-setup-bell" aria-label={'Setup notifications'+(items.length?', '+items.length+' pending':'')}><Bell size={20}/>{items.length>0&&<span>{items.length}</span>}</Dialog.Trigger><Dialog.Portal><Dialog.Overlay className="host-setup-overlay"/><Dialog.Content className="host-setup-dialog"><Dialog.Close className="host-setup-close" aria-label="Close notifications"><X size={20}/></Dialog.Close><Dialog.Title>Host notifications</Dialog.Title><Dialog.Description>Pending setup and property review updates.</Dialog.Description>{error&&<p role="alert">{error}</p>}{items.length?<Tasks items={items} onAction={item=>{setOpen(false);onAction(item)}}/>:<p className="host-setup-done"><CheckCircle2 size={18}/>{error?'Check again when your connection returns.':'Your setup is up to date.'}</p>}<small className="host-setup-note">Pending actions receive one combined email reminder every 5 days.</small></Dialog.Content></Dialog.Portal></Dialog.Root>
}
export function HostSetupChecklist({items,error,onAction}:{items:SetupItem[];error:string;onAction:(item:SetupItem)=>void}){if(!items.length&&!error)return null;return <section className="panel host-setup-panel"><span className="eyebrow">YOUR NEXT STEPS</span><h2>Finish your host setup <span>{items.length}</span></h2><p>Keep your homes ready for guests. Open an item to finish it.</p>{error&&<p role="alert">{error}</p>}<Tasks items={items} onAction={onAction}/></section>}
