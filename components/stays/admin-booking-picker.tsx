'use client';
import {Dialog} from 'radix-ui';
import {useState} from 'react';
import {ArrowRight,Home,Search,X} from 'lucide-react';
import type {Property} from '@/lib/properties';

export function AdminBookingPicker({open,homes,onClose,onSelect}:{open:boolean;homes:Property[];onClose:()=>void;onSelect:(home:Property)=>void}){
 const [query,setQuery]=useState('');
 const matches=homes.filter(home=>(home.name+' '+home.area).toLowerCase().includes(query.trim().toLowerCase()));
 return <Dialog.Root open={open} onOpenChange={next=>{if(!next){setQuery('');onClose()}}}><Dialog.Portal><Dialog.Overlay className="admin-booking-overlay"/><Dialog.Content className="admin-property-picker"><Dialog.Close className="admin-picker-close" aria-label="Close add booking"><X size={20}/></Dialog.Close><span className="eyebrow">NEW GUEST BOOKING</span><Dialog.Title>Choose a property</Dialog.Title><Dialog.Description>Select the home you want to add this booking to.</Dialog.Description><label className="admin-picker-search"><Search size={18}/><input aria-label="Search your properties" placeholder="Search by property or area" value={query} onChange={e=>setQuery(e.target.value)}/></label><div className="admin-picker-homes">{matches.map(home=><button type="button" key={home.id} onClick={()=>{setQuery('');onSelect(home)}}><span className="admin-picker-home-icon"><Home size={20}/></span><span><b>{home.name}</b><small>{home.area}</small></span><ArrowRight size={18}/></button>)}{!matches.length&&<p role="status">{homes.length?'No matching properties. Try a different name or area.':'Add a property before creating a booking.'}</p>}</div></Dialog.Content></Dialog.Portal></Dialog.Root>
}
