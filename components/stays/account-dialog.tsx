'use client';
import {ProfileIdStatus} from "./guest-id";
import {Dialog} from 'radix-ui';
import {useState} from 'react';
import {ArrowLeftRight,ArrowUpRight,CalendarDays,Heart,LogOut,Mail,ShieldCheck,X} from 'lucide-react';
import {currentSite,switchSite} from './site-switch';
import './account-dialog.css';

type Props={open:boolean;onClose:()=>void;user?:{name?:string;email?:string};savedCount:number;onBookings:()=>void;onSaved:()=>void;canAdmin?:boolean};
export function AccountDialog({open,onClose,user,savedCount,onBookings,onSaved,canAdmin}:Props){
 // Same Google account on both sites: guests with host/admin rights can jump to the admin site, admins to the guest site.
 const site=currentSite(),switchTo=site==='admin'?'guest':site==='guest'&&canAdmin&&user?'admin':null;
 const [switching,setSwitching]=useState(false),[switchError,setSwitchError]=useState('');
 const doSwitch=async()=>{setSwitching(true);setSwitchError('');try{await switchSite('/')}catch(e){setSwitchError(e instanceof Error?e.message:'Could not switch.');setSwitching(false)}};
 const name=user?.name?.trim()||'Guest';
 const initials=name.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase();
 return <Dialog.Root open={open} onOpenChange={value=>{if(!value)onClose()}}><Dialog.Portal><Dialog.Overlay className="account-overlay"/><Dialog.Content className="gomzo-account-dialog"><Dialog.Close className="account-close" aria-label="Close profile"><X size={20}/></Dialog.Close><div className="account-banner"><span>YOUR Gomzo ACCOUNT</span><div className="account-avatar" aria-hidden="true">{initials}<span><ShieldCheck size={14}/></span></div></div><div className="account-content"><Dialog.Title className="account-name">Hello, {name.split(/\s+/)[0]}.</Dialog.Title><Dialog.Description className="account-description">{site==='admin'?'Your host workspace.':'Your next stay starts here.'}</Dialog.Description><div className="account-email"><Mail size={16}/><span>{user?.email}</span></div><ProfileIdStatus/><div className="account-links">{site!=='admin'&&<><button type="button" onClick={onBookings}><span className="account-link-icon"><CalendarDays size={22}/></span><span><strong>My bookings</strong><small>Requests, payments &amp; upcoming stays</small></span><ArrowUpRight size={19}/></button><button type="button" onClick={onSaved}><span className="account-link-icon"><Heart size={22}/></span><span><strong>Saved homes</strong><small>{savedCount?savedCount+' home'+(savedCount===1?'':'s')+' in your collection':'Keep your favourite places close'}</small></span><ArrowUpRight size={19}/></button></>}{switchTo&&<button type="button" className="account-switch" disabled={switching} onClick={doSwitch}><span className="account-link-icon"><ArrowLeftRight size={22}/></span><span><strong>{switching?'Switching…':switchTo==='admin'?'Switch to admin':'Switch to guest site'}</strong><small>{switchTo==='admin'?'Manage your homes and bookings with this account':'Browse and book stays with this account'}</small></span><ArrowUpRight size={19}/></button>}</div>{switchError&&<p className="account-switch-error" role="alert">{switchError}</p>}<div className="account-footer"><span><ShieldCheck size={15}/> Signed in with Google</span><a href="/api/auth/google/logout?return_to=/"><LogOut size={17}/>Sign out</a></div></div></Dialog.Content></Dialog.Portal></Dialog.Root>
}
