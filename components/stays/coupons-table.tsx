'use client';
import {useState} from 'react';
import {Dialog,Popover} from 'radix-ui';
import {DayPicker} from 'react-day-picker';
import {CalendarDays,Eye,Pencil,Plus,Search,TicketPercent,Trash2,TriangleAlert,X} from 'lucide-react';
import {FancySelect} from './controls';
import {HostTable} from './host-table';
import {money} from '@/lib/properties';
import {couponConflicts,KIND_LABEL,MAX_COUPON_PERCENT,offerText,shortDate,type Coupon,type CouponKind} from '@/lib/coupons';
import type {RatePlan} from '@/lib/date-pricing';
import {OfferPopup} from './offer-popup';
import './coupons-table.css';

const addDays=(d:string,n:number)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const blank=(today:string):Coupon=>({id:'',kind:'festival',name:'',percent:15,start:today,end:addDays(today,6),enabled:true});
const NAME:Record<CouponKind,string>={first:'First-stay offer',weekend:'Weekend offer',festival:''};

/** Pricing → Coupons & offers: every coupon of one home in a table; add, edit, turn on/off, delete. Two date offers can't share a night. */
export function CouponsTable({plan,today,busy,basePrice,onSave}:{plan:RatePlan;today:string;busy:boolean;basePrice:number;onSave:(next:RatePlan)=>Promise<boolean>}){
 const coupons=plan.coupons||[];
 const [draft,setDraft]=useState<Coupon|null>(null),[error,setError]=useState(''),[clash,setClash]=useState<{coupon:Coupon;list:ReturnType<typeof couponConflicts>}|null>(null);
 const [removing,setRemoving]=useState<Coupon|null>(null),[preview,setPreview]=useState<Coupon|null>(null);
 const [query,setQuery]=useState(''),[kindFilter,setKindFilter]=useState('all'),[statusFilter,setStatusFilter]=useState('all');
 async function store(next:Coupon[]){return onSave({...plan,coupons:next})}
 function conflictsOf(c:Coupon){return c.enabled?couponConflicts(c,coupons.filter(x=>x.id!==c.id)):[]}
 async function submit(){
  if(!draft)return;const c={...draft,name:draft.name.trim()||NAME[draft.kind]};
  if(c.name.length<2){setError('Give the coupon a name, for example Diwali offer.');return}
  if(!Number.isInteger(c.percent)||c.percent<1||c.percent>MAX_COUPON_PERCENT){setError(`Discount must be 1 to ${MAX_COUPON_PERCENT}%.`);return}
  if(c.end<c.start){setError('The last night must be on or after the first night.');return}
  if(!c.id&&c.end<today){setError('Choose dates from today onwards.');return}
  const list=conflictsOf(c);if(list.length){setClash({coupon:c,list});return}
  const withId={...c,id:c.id||crypto.randomUUID()};
  if(await store(draft.id?coupons.map(x=>x.id===draft.id?withId:x):[...coupons,withId])){setDraft(null);setError('')}
 }
 async function toggle(c:Coupon){
  const next={...c,enabled:!c.enabled};const list=conflictsOf(next);if(list.length){setClash({coupon:next,list});return}
  await store(coupons.map(x=>x.id===c.id?next:x));
 }
 const status=(c:Coupon)=>!c.enabled?'Off':c.end<today?'Ended':c.start>today?'Upcoming':'Running';
 const shown=coupons.filter(c=>(kindFilter==='all'||c.kind===kindFilter)&&(statusFilter==='all'||status(c).toLowerCase()===statusFilter)&&(!query.trim()||c.name.toLowerCase().includes(query.trim().toLowerCase())));
 const example=(c:Coupon)=>{const night=basePrice;return `${money(night)} → ${money(Math.round(night*(100-c.percent))/100)} a night`};
 return <section className="coupons-table">
  <header><div><h3><TicketPercent size={19}/> Coupons &amp; offers <span className="count">{coupons.length}</span></h3><p>Only for this home. Date offers apply automatically; the first-stay offer is claimed by the guest from the popup. One offer per night, the bigger one.</p></div><button type="button" className="primary" disabled={busy} onClick={()=>{setDraft(blank(today));setError('')}}><Plus size={16}/>Add coupon</button></header>
  {!coupons.length?<p className="muted coupons-empty">No coupons yet. Add a weekend, festival or first-stay offer, and guests see it in a popup on this home’s page.</p>:
  <><div className="coupon-toolbar">
   <label className="coupon-search"><Search size={16}/><input type="search" aria-label="Search coupons" placeholder="Search coupon name" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <FancySelect aria-label="Filter coupon type" value={kindFilter} onChange={e=>setKindFilter(e.target.value)}><option value="all">All types</option><option value="festival">Festival / special dates</option><option value="weekend">Weekend</option><option value="first">First stay</option></FancySelect>
   <FancySelect aria-label="Filter coupon status" value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="running">Running</option><option value="upcoming">Upcoming</option><option value="off">Off</option><option value="ended">Ended</option></FancySelect>
  </div>
  {!shown.length?<p className="muted coupons-empty">No coupons match these filters.</p>:<div className="table-wrap coupons-scroll"><HostTable className="coupon-host-table"><thead><tr><th>Coupon</th><th>Discount</th><th>Valid nights</th><th>Status</th><th>Actions</th></tr></thead><tbody>
   {shown.map(c=><tr key={c.id} className={c.enabled?'':'off'}>
    <td><b>{c.name}</b><span className={'coupon-kind '+c.kind}>{KIND_LABEL[c.kind]}</span></td>
    <td><b>{c.percent}%</b><small>{example(c)}</small></td>
    <td>{shortDate(c.start)} → {shortDate(c.end)}<small>{c.kind==='weekend'?'Saturday & Sunday nights':c.kind==='first'?'First booking only':'Every night'}</small></td>
    <td><label className="coupon-switch" title={c.enabled?'Turn off':'Turn on'}><input type="checkbox" checked={c.enabled} disabled={busy} onChange={()=>void toggle(c)}/><span aria-hidden="true"/><em className={'coupon-status '+status(c).toLowerCase()}>{status(c)}</em></label></td>
    <td className="coupon-actions"><button type="button" className="icon-btn" aria-label={'Preview popup for '+c.name} onClick={()=>setPreview(c)}><Eye size={16}/></button><button type="button" className="icon-btn" aria-label={'Edit '+c.name} disabled={busy} onClick={()=>{setDraft(c);setError('')}}><Pencil size={16}/></button><button type="button" className="icon-btn danger" aria-label={'Delete '+c.name} disabled={busy} onClick={()=>setRemoving(c)}><Trash2 size={16}/></button></td>
   </tr>)}
  </tbody></HostTable></div>}</>}

  {draft&&<Dialog.Root open onOpenChange={o=>{if(!o&&!busy)setDraft(null)}}><Dialog.Portal><Dialog.Overlay className="coupon-overlay"/><Dialog.Content className="coupon-dialog" aria-describedby={undefined} onInteractOutside={e=>{if(preview)e.preventDefault()}} onEscapeKeyDown={e=>{if(preview){e.preventDefault();setPreview(null)}}}>
   <Dialog.Close className="coupon-x" aria-label="Close"><X size={18}/></Dialog.Close>
   <Dialog.Title>{draft.id?'Edit coupon':'Add a coupon'}</Dialog.Title>
   <div className="coupon-kinds" role="radiogroup" aria-label="Coupon type">{(['festival','weekend','first'] as CouponKind[]).map(k=><button type="button" key={k} role="radio" aria-checked={draft.kind===k} className={draft.kind===k?'on':''} onClick={()=>setDraft({...draft,kind:k,name:!draft.name||Object.values(NAME).includes(draft.name)?NAME[k]:draft.name})}><b>{KIND_LABEL[k]}</b><small>{k==='festival'?'Every night between the dates':k==='weekend'?'Sat & Sun nights between the dates':'A guest’s first Gomzo booking'}</small></button>)}</div>
   <label>Name<input value={draft.name} maxLength={60} onChange={e=>setDraft({...draft,name:e.target.value})} placeholder={draft.kind==='festival'?'e.g. Diwali offer':NAME[draft.kind]}/></label>
   <label>Discount (%)<div className="coupon-pct"><input type="number" min={1} max={MAX_COUPON_PERCENT} value={draft.percent} onChange={e=>setDraft({...draft,percent:Math.round(Number(e.target.value))||0})}/>{[10,15,20,25].map(n=><button type="button" key={n} className={draft.percent===n?'on':''} onClick={()=>setDraft({...draft,percent:n})}>{n}%</button>)}</div></label>
   <div className="coupon-dates"><label>First night<CouponDate label="First night" min={draft.id?'2000-01-01':today} value={draft.start} onChange={v=>setDraft({...draft,start:v,end:draft.end<v?v:draft.end})}/></label><label>Last night (included)<CouponDate label="Last night" min={draft.start} value={draft.end} onChange={v=>setDraft({...draft,end:v})}/></label></div>
   <details className="coupon-words"><summary>Popup words (optional)</summary><label>Title<input maxLength={80} value={draft.title||''} onChange={e=>setDraft({...draft,title:e.target.value})} placeholder={offerText({...draft,title:undefined}).title}/></label><label>Message<textarea maxLength={220} rows={3} value={draft.message||''} onChange={e=>setDraft({...draft,message:e.target.value})} placeholder={offerText({...draft,message:undefined}).message}/></label><small>{'{percent}'} becomes the discount.</small></details>
   <label className="coupon-on"><input type="checkbox" checked={draft.enabled} onChange={e=>setDraft({...draft,enabled:e.target.checked})}/>Coupon is on</label>
   {error&&<p className="upi-error" role="alert">{error}</p>}
   <div className="coupon-dialog-actions"><button type="button" className="outline" onClick={()=>setPreview({...draft,name:draft.name||NAME[draft.kind]||'Offer'})}><Eye size={15}/>Preview popup</button><button type="button" className="primary" disabled={busy} onClick={()=>void submit()}>{busy?'Saving…':draft.id?'Save changes':'Add coupon'}</button></div>
  </Dialog.Content></Dialog.Portal></Dialog.Root>}

  {clash&&<Dialog.Root open onOpenChange={o=>{if(!o)setClash(null)}}><Dialog.Portal><Dialog.Overlay className="coupon-overlay coupon-overlay-top"/><Dialog.Content className="coupon-dialog coupon-clash" role="alertdialog">
   <span className="coupon-clash-icon"><TriangleAlert size={22}/></span>
   <Dialog.Title>These dates already have an offer</Dialog.Title>
   <Dialog.Description>Two offers can’t cover the same night. {clash.coupon.name} would overlap with:</Dialog.Description>
   <ul>{clash.list.map(x=><li key={x.coupon.id}><b>{x.coupon.name} · {x.coupon.percent}% off</b><span>{shortDate(x.coupon.start)} → {shortDate(x.coupon.end)}</span><small>Overlapping nights: {x.nights.slice(0,4).map(shortDate).join(', ')}{x.nights.length>4?` and ${x.nights.length-4} more`:''}</small></li>)}</ul>
   <p className="coupon-clash-help">Change the dates, or turn the other offer off first.</p>
   <div className="coupon-dialog-actions"><Dialog.Close className="primary">Change dates</Dialog.Close></div>
  </Dialog.Content></Dialog.Portal></Dialog.Root>}

  {removing&&<Dialog.Root open onOpenChange={o=>{if(!o)setRemoving(null)}}><Dialog.Portal><Dialog.Overlay className="coupon-overlay coupon-overlay-top"/><Dialog.Content className="coupon-dialog coupon-clash" role="alertdialog">
   <Dialog.Title>Delete {removing.name}?</Dialog.Title>
   <Dialog.Description>Guests won’t get this offer any more. Bookings already made keep their price.</Dialog.Description>
   <div className="coupon-dialog-actions"><Dialog.Close className="outline">Keep it</Dialog.Close><button type="button" className="primary danger" disabled={busy} onClick={async()=>{if(await store(coupons.filter(x=>x.id!==removing.id)))setRemoving(null)}}>{busy?'Deleting…':'Delete coupon'}</button></div>
  </Dialog.Content></Dialog.Portal></Dialog.Root>}

  {preview&&<OfferPopup preview percent={preview.percent} homeId="preview" offers={[{id:preview.id||'p',kind:preview.kind,name:preview.name,percent:preview.percent,start:preview.start,end:preview.end,...offerText(preview)}]} onClose={()=>setPreview(null)}/>}
 </section>;
}

function CouponDate({label,value,min,onChange}:{label:string;value:string;min:string;onChange:(v:string)=>void}){
 const [open,setOpen]=useState(false);
 return <Popover.Root open={open} onOpenChange={setOpen}><Popover.Trigger type="button" className="stay-date-trigger" aria-label={label}><span>{shortDate(value)}</span><CalendarDays size={15}/></Popover.Trigger><Popover.Portal><Popover.Content className="date-popover coupon-date-pop" align="start" sideOffset={8} collisionPadding={12}><h3>{label}</h3><DayPicker mode="single" weekStartsOn={1} selected={new Date(value+'T12:00:00')} defaultMonth={new Date(value+'T12:00:00')} disabled={{before:new Date(min+'T00:00:00')}} onSelect={d=>{if(d){onChange(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'));setOpen(false)}}}/></Popover.Content></Popover.Portal></Popover.Root>;
}
