'use client';
import {DropdownMenu} from 'radix-ui';
import {CalendarCheck,Heart,Menu,Search,UserRound,LogIn,BadgeIndianRupee,ArrowLeftRight} from 'lucide-react';
import {currentSite,switchSite} from './site-switch';
import './profile-menu.css';
type Props={user?:{name:string;email:string;picture?:string|null}|null;saved:number;current:string;onNavigate:(page:'explore'|'bookings'|'saved'|'host-plan')=>void;onAccount:()=>void;onLogin:()=>void;canAdmin?:boolean};
export function ProfileMenu({user,saved,current,onNavigate,onAccount,onLogin,canAdmin}:Props){
 // Shown only to signed-in people whose email has host / admin rights, on the guest site.
 const toAdmin=!!user&&!!canAdmin&&currentSite()==='guest';
 const item=(page:'explore'|'bookings'|'saved'|'host-plan',icon:React.ReactNode,label:string,extra?:React.ReactNode)=><DropdownMenu.Item className={'pm-item'+(current===page?' on':'')} onSelect={()=>onNavigate(page)}>{icon}<span>{label}</span>{extra}</DropdownMenu.Item>;
 return <DropdownMenu.Root modal={false}><DropdownMenu.Trigger className="pm-trigger" aria-label={user?'Open your menu':'Open menu'}><Menu size={18}/>{user?<span className="pm-avatar">{user.picture?<img src={user.picture} alt="" referrerPolicy="no-referrer"/>:user.name.charAt(0).toUpperCase()}</span>:<span className="pm-avatar ghost"><UserRound size={16}/></span>}{saved>0&&<i className="pm-dot" aria-hidden="true"/>}</DropdownMenu.Trigger>
 <DropdownMenu.Portal><DropdownMenu.Content className="pm-menu" align="end" sideOffset={10} collisionPadding={12}>
  {user&&<div className="pm-head"><span className="pm-avatar big">{user.picture?<img src={user.picture} alt="" referrerPolicy="no-referrer"/>:user.name.charAt(0).toUpperCase()}</span><span><b>{user.name}</b><small>{user.email}</small></span></div>}
  {item('explore',<Search size={17}/>,'Find a stay')}
  {item('bookings',<CalendarCheck size={17}/>,'My bookings')}
  {item('saved',<Heart size={17}/>,'Saved homes',saved>0?<em>{saved}</em>:null)}
  {item('host-plan',<BadgeIndianRupee size={17}/>,'Host plan')}
  <DropdownMenu.Separator className="pm-sep"/>
  {toAdmin&&<DropdownMenu.Item className="pm-item pm-switch" onSelect={()=>{void switchSite('/').catch(e=>alert(e instanceof Error?e.message:'Could not switch.'))}}><ArrowLeftRight size={17}/><span>Switch to admin</span></DropdownMenu.Item>}
  {user?<DropdownMenu.Item className="pm-item" onSelect={onAccount}><UserRound size={17}/><span>Account</span></DropdownMenu.Item>:<DropdownMenu.Item className="pm-item strong" onSelect={onLogin}><LogIn size={17}/><span>Log in</span></DropdownMenu.Item>}
 </DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>}
