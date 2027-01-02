'use client';
import {useEffect,useMemo,useState} from 'react';
import {Dialog} from 'radix-ui';
import {ShieldCheck,Plus,X,Camera,Receipt,ChevronLeft,ChevronRight,Clock,CheckCircle2,AlertCircle,ImagePlus,Trash2} from 'lucide-react';
import {brand} from '@/lib/brand';
import './insurance-claims.css';

type Status='submitted'|'under_review'|'info_needed'|'approved'|'rejected'|'paid'|'withdrawn';
type Claim={id:string;propertyId:string;propertyName:string;bookingId:string;guestName:string;checkIn:string;checkOut:string;category:string;incidentDate:string;description:string;amount:number;approvedAmount:number|null;status:Status;adminNote:string;hostEmail:string;history:{at:number;by:string;status:Status;note:string}[];createdAt:number;updatedAt:number;files?:{id:string;kind:string;addedBy:string;createdAt:number}[]};
type Eligible={id:string;propertyId:string;propertyName:string;guestName:string;checkIn:string;checkOut:string;lastDay:string};

const CATEGORIES:[string,string][]=[['damage','Damage to the home or furniture'],['missing','Missing or stolen items'],['cleaning','Extra cleaning beyond normal use'],['appliance','Broken appliance or electronics'],['other','Something else']];
const LABEL:Record<Status,string>={submitted:'Submitted',under_review:'Under review',info_needed:'More info needed',approved:'Approved',rejected:'Not approved',paid:'Paid',withdrawn:'Withdrawn'};
const CAP=200000,MIN_PHOTOS=2,MAX_FILES=12;
const rupees=(n:number)=>'₹'+Math.round(n).toLocaleString('en-IN');
const day=(d:string)=>new Date(d+'T12:00:00+05:30').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
const when=(t:number)=>new Date(t).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'});
const catLabel=(k:string)=>CATEGORIES.find(c=>c[0]===k)?.[1]||k;

/** Shrinks a photo in the browser so a claim with many photos still uploads quickly. */
async function compress(file:File):Promise<string>{
 const bmp=await createImageBitmap(file);const max=1600,scale=Math.min(1,max/Math.max(bmp.width,bmp.height));
 const c=document.createElement('canvas');c.width=Math.round(bmp.width*scale);c.height=Math.round(bmp.height*scale);
 c.getContext('2d')!.drawImage(bmp,0,0,c.width,c.height);
 for(const q of [.78,.66,.55,.45]){const url=c.toDataURL('image/jpeg',q);if(url.length<1_300_000)return url}
 throw new Error('This photo is too large. Try a smaller one.');
}

function PhotoPicker({label,hint,icon,files,setFiles,limit}:{label:string;hint:string;icon:React.ReactNode;files:string[];setFiles:(f:string[])=>void;limit:number}){
 const [busy,setBusy]=useState(false),[err,setErr]=useState('');
 async function add(list:FileList|null){if(!list)return;setErr('');setBusy(true);const out=[...files];
  try{for(const f of Array.from(list)){if(out.length>=limit){setErr(`You can add up to ${limit}.`);break}if(!f.type.startsWith('image/')){setErr('Add photos (JPG or PNG). For a PDF bill, take a photo or screenshot of it.');continue}out.push(await compress(f))}}catch(e){setErr(e instanceof Error?e.message:'Could not read that photo.')}
  setFiles(out);setBusy(false)}
 return <div className="claim-picker"><div className="claim-picker-head">{icon}<div><b>{label}</b><small>{hint}</small></div></div>
  <div className="claim-thumbs">{files.map((f,i)=><figure key={i}><img loading="lazy" decoding="async" src={f} alt={label+' '+(i+1)}/><button type="button" aria-label="Remove photo" onClick={()=>setFiles(files.filter((_,j)=>j!==i))}><X size={14}/></button></figure>)}
   {files.length<limit&&<label className="claim-add"><ImagePlus size={20}/><span>{busy?'Adding…':'Add'}</span><input type="file" accept="image/*" multiple disabled={busy} onChange={e=>{void add(e.target.files);e.target.value=''}}/></label>}</div>
  {err&&<p className="error" role="alert">{err}</p>}</div>
}

function NewClaim({open,onClose,onDone}:{open:boolean;onClose:()=>void;onDone:()=>void}){
 const [step,setStep]=useState(0),[eligible,setEligible]=useState<Eligible[]|null>(null),[loadErr,setLoadErr]=useState('');
 const [bookingId,setBookingId]=useState(''),[category,setCategory]=useState(''),[incident,setIncident]=useState(''),[description,setDescription]=useState(''),[amount,setAmount]=useState('');
 const [photos,setPhotos]=useState<string[]>([]),[receipts,setReceipts]=useState<string[]>([]),[agree,setAgree]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{if(!open)return;setStep(0);setBookingId('');setCategory('');setIncident('');setDescription('');setAmount('');setPhotos([]);setReceipts([]);setAgree(false);setError('');setEligible(null);setLoadErr('');
  fetch('/api/claims?eligible=1',{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);setEligible(d)}).catch(e=>setLoadErr(e instanceof Error&&e.message?e.message:'Could not load your bookings.'))},[open]);
 const booking=eligible?.find(b=>b.id===bookingId),amt=Number(amount);
 const checks=[!!booking,!!category&&!!incident&&description.trim().length>=30&&amt>=100&&amt<=CAP,photos.length>=MIN_PHOTOS,agree];
 const steps=['Booking','What happened','Photos & bills','Review'];
 function next(){setError('');
  if(step===0&&!booking)return setError('Choose the booking this claim is for.');
  if(step===1){if(!category)return setError('Choose what happened.');if(!incident)return setError('Choose the date you found the damage.');if(description.trim().length<30)return setError('Describe what happened in at least 30 characters.');if(!(amt>=100&&amt<=CAP))return setError(`Enter an amount between ₹100 and ${rupees(CAP)}.`)}
  if(step===2&&photos.length<MIN_PHOTOS)return setError(`Add at least ${MIN_PHOTOS} clear photos of the damage.`);
  setStep(s=>s+1)}
 async function submit(){if(!agree)return setError('Please confirm the details are true.');setBusy(true);setError('');
  try{const r=await fetch('/api/claims',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({bookingId,category,incidentDate:incident,description,amount:amt,photos,receipts,declaration:true})});const d=await r.json();if(!r.ok)throw new Error(d.error);onDone();onClose()}
  catch(e){setError(e instanceof Error&&e.message?e.message:'Could not submit the claim. Please try again.')}finally{setBusy(false)}}
 return <Dialog.Root open={open} onOpenChange={o=>{if(!o)onClose()}}><Dialog.Portal><Dialog.Overlay className="claim-overlay"/><Dialog.Content className="claim-dialog" aria-describedby={undefined}>
  <div className="claim-dialog-head"><Dialog.Title>File an insurance claim</Dialog.Title><Dialog.Close className="claim-x" aria-label="Close"><X size={18}/></Dialog.Close></div>
  <ol className="claim-steps">{steps.map((s,i)=><li key={s} className={i===step?'on':i<step?'done':''}><span>{i<step?<CheckCircle2 size={14}/>:i+1}</span>{s}</li>)}</ol>
  <div className="claim-body">
   {step===0&&<>{loadErr&&<p className="error" role="alert">{loadErr}</p>}{!eligible&&!loadErr&&<p className="claim-muted">Loading your Gomzo bookings…</p>}
    {eligible&&!eligible.length&&<div className="claim-empty"><AlertCircle size={22}/><b>No bookings can be claimed right now</b><p>Claims are open for confirmed <b>Gomzo bookings</b> from check-in until {14} days after check-out. Stays from Airbnb, Booking.com, direct or offline bookings are not covered.</p></div>}
    {eligible&&!!eligible.length&&<div className="claim-bookings" role="radiogroup" aria-label="Booking">{eligible.map(b=><label key={b.id} className={'claim-booking'+(b.id===bookingId?' on':'')}><input type="radio" name="booking" checked={b.id===bookingId} onChange={()=>setBookingId(b.id)}/><div><b>{b.propertyName}</b><span>{b.guestName} · {day(b.checkIn)} → {day(b.checkOut)}</span><small>File by {day(b.lastDay)}</small></div></label>)}</div>}</>}
   {step===1&&<div className="claim-form">
    <fieldset><legend>What happened?</legend><div className="claim-cats">{CATEGORIES.map(([k,l])=><label key={k} className={category===k?'on':''}><input type="radio" name="cat" checked={category===k} onChange={()=>setCategory(k)}/>{l}</label>)}</div></fieldset>
    <label>Date you found it<input type="date" value={incident} min={booking?.checkIn} max={booking?.lastDay} onChange={e=>setIncident(e.target.value)}/></label>
    <label>Describe what happened<textarea rows={5} maxLength={3000} value={description} onChange={e=>setDescription(e.target.value)} placeholder="What was damaged or missing, where in the home, and how you found it after check-out."/><small>{description.trim().length}/30 characters minimum</small></label>
    <label>Amount you are claiming (₹)<input type="number" inputMode="numeric" min={100} max={CAP} value={amount} onChange={e=>setAmount(e.target.value)} placeholder="e.g. 8500"/><small>Repair or replacement cost, up to {rupees(CAP)}. Add bills or quotes in the next step.</small></label>
   </div>}
   {step===2&&<div className="claim-form">
    <PhotoPicker label="Photos of the damage" hint={`At least ${MIN_PHOTOS}: a close-up and a wider shot of each item.`} icon={<Camera size={20}/>} files={photos} setFiles={setPhotos} limit={MAX_FILES-receipts.length}/>
    <PhotoPicker label="Bills, quotes or receipts (optional)" hint="Repair quote, purchase bill or cleaning invoice. Photos or screenshots." icon={<Receipt size={20}/>} files={receipts} setFiles={setReceipts} limit={MAX_FILES-photos.length}/>
   </div>}
   {step===3&&booking&&<div className="claim-review">
    <dl><div><dt>Home</dt><dd>{booking.propertyName}</dd></div><div><dt>Guest</dt><dd>{booking.guestName}</dd></div><div><dt>Stay</dt><dd>{day(booking.checkIn)} → {day(booking.checkOut)}</dd></div><div><dt>What happened</dt><dd>{catLabel(category)} · found {day(incident)}</dd></div><div><dt>Amount claimed</dt><dd><b>{rupees(amt)}</b></dd></div><div><dt>Evidence</dt><dd>{photos.length} photo{photos.length===1?'':'s'}{receipts.length?` · ${receipts.length} bill${receipts.length===1?'':'s'}`:''}</dd></div></dl>
    <p className="claim-desc">{description}</p>
    <div className="claim-next"><b>What happens next</b><ol><li>Gomzo reviews your claim, usually within 2 working days.</li><li>We contact the guest and may ask you for more photos or bills.</li><li>If approved, the approved amount is paid to you.</li></ol></div>
    <label className="claim-agree"><input type="checkbox" checked={agree} onChange={e=>setAgree(e.target.checked)}/>I confirm these details and photos are true, and the damage happened during this Gomzo stay.</label>
   </div>}
   {error&&<p className="error" role="alert">{error}</p>}
  </div>
  <div className="claim-dialog-foot">{step>0?<button type="button" className="outline" onClick={()=>{setError('');setStep(s=>s-1)}} disabled={busy}><ChevronLeft size={16}/>Back</button>:<span/>}
   {step<3?<button type="button" className="primary" onClick={next} disabled={step===0&&!eligible?.length}>Continue<ChevronRight size={16}/></button>:<button type="button" className="primary" onClick={submit} disabled={busy||!checks.every(Boolean)}>{busy?'Submitting…':'Submit claim'}</button>}</div>
 </Dialog.Content></Dialog.Portal></Dialog.Root>
}

function ClaimDetail({id,superAdmin,onClose,onChanged}:{id:string|null;superAdmin:boolean;onClose:()=>void;onChanged:()=>void}){
 const [c,setC]=useState<Claim|null>(null),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[msg,setMsg]=useState('');
 const [status,setStatus]=useState<Status>('under_review'),[approved,setApproved]=useState(''),[note,setNote]=useState(''),[reply,setReply]=useState(''),[more,setMore]=useState<string[]>([]),[zoom,setZoom]=useState<string|null>(null);
 function load(){if(!id)return;setErr('');fetch('/api/claims?id='+encodeURIComponent(id),{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);setC(d);setStatus(d.status==='submitted'?'under_review':d.status);setApproved(d.approvedAmount!=null?String(d.approvedAmount):String(d.amount));setNote('')}).catch(e=>setErr(e instanceof Error&&e.message?e.message:'Could not open the claim.'))}
 useEffect(()=>{setC(null);setMsg('');setReply('');setMore([]);load()},[id]);
 async function send(body:object,done:string){setBusy(true);setErr('');setMsg('');
  try{const r=await fetch('/api/claims',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,...body})});const d=await r.json();if(!r.ok)throw new Error(d.error);setMsg(done);setReply('');setMore([]);load();onChanged()}
  catch(e){setErr(e instanceof Error&&e.message?e.message:'Could not save.')}finally{setBusy(false)}}
 const open=!!c&&['submitted','under_review','info_needed'].includes(c.status);
 const photos=c?.files?.filter(f=>f.kind==='photo')||[],bills=c?.files?.filter(f=>f.kind==='receipt')||[];
 return <Dialog.Root open={!!id} onOpenChange={o=>{if(!o)onClose()}}><Dialog.Portal><Dialog.Overlay className="claim-overlay"/><Dialog.Content className="claim-dialog" aria-describedby={undefined}>
  <div className="claim-dialog-head"><Dialog.Title>{c?c.propertyName:'Insurance claim'}</Dialog.Title><Dialog.Close className="claim-x" aria-label="Close"><X size={18}/></Dialog.Close></div>
  <div className="claim-body">
   {!c&&!err&&<p className="claim-muted">Loading…</p>}
   {c&&<>
    <div className="claim-detail-top"><span className={'claim-status s-'+c.status}>{LABEL[c.status]}</span><span className="claim-muted">Claim {c.id.slice(0,8).toUpperCase()} · filed {when(c.createdAt)}</span></div>
    <dl className="claim-review-dl"><div><dt>Guest</dt><dd>{c.guestName}</dd></div><div><dt>Stay</dt><dd>{day(c.checkIn)} → {day(c.checkOut)}</dd></div><div><dt>What happened</dt><dd>{catLabel(c.category)} · found {day(c.incidentDate)}</dd></div><div><dt>Claimed</dt><dd><b>{rupees(c.amount)}</b></dd></div>{c.approvedAmount!=null&&<div><dt>Approved</dt><dd><b>{rupees(c.approvedAmount)}</b></dd></div>}{superAdmin&&<div><dt>Host</dt><dd>{c.hostEmail}</dd></div>}</dl>
    <p className="claim-desc">{c.description}</p>
    {c.adminNote&&<div className={'claim-note'+(c.status==='info_needed'?' warn':'')}><b>Note from Gomzo</b><p>{c.adminNote}</p></div>}
    {!!photos.length&&<><h4>Photos</h4><div className="claim-gallery">{photos.map(f=><button type="button" key={f.id} onClick={()=>setZoom('/api/claims?file='+f.id)}><img loading="lazy" src={'/api/claims?file='+f.id} alt="Damage photo"/></button>)}</div></>}
    {!!bills.length&&<><h4>Bills and receipts</h4><div className="claim-gallery">{bills.map(f=><button type="button" key={f.id} onClick={()=>setZoom('/api/claims?file='+f.id)}><img loading="lazy" src={'/api/claims?file='+f.id} alt="Bill or receipt"/></button>)}</div></>}
    <h4>Timeline</h4><ol className="claim-timeline">{[...c.history].reverse().map((h,i)=><li key={i}><span className={'dot s-'+h.status}/><div><b>{LABEL[h.status]}</b><small>{when(h.at)}{superAdmin?` · ${h.by}`:''}</small>{h.note&&<p>{h.note}</p>}</div></li>)}</ol>
    {superAdmin&&<div className="claim-admin"><h4>Review</h4>
     <label>Status<select value={status} onChange={e=>setStatus(e.target.value as Status)}>{(['under_review','info_needed','approved','rejected','paid'] as Status[]).map(s=><option key={s} value={s}>{LABEL[s]}</option>)}</select></label>
     {(status==='approved'||status==='paid')&&<label>Approved amount (₹)<input type="number" min={0} max={Math.min(CAP,c.amount)} value={approved} onChange={e=>setApproved(e.target.value)}/></label>}
     <label>Note to host{status==='info_needed'||status==='rejected'?' (required)':''}<textarea rows={3} value={note} onChange={e=>setNote(e.target.value)} placeholder={status==='info_needed'?'What else do you need? e.g. a repair quote or a photo of the full room.':status==='rejected'?'Why the claim was not approved.':'Optional'}/></label>
     <button type="button" className="primary" disabled={busy} onClick={()=>send({action:'review',status,note,approvedAmount:Number(approved)},'Saved. The host has been emailed.')}>{busy?'Saving…':'Save and notify host'}</button></div>}
    {!superAdmin&&open&&<div className="claim-admin"><h4>{c.status==='info_needed'?'Reply to Gomzo':'Add more information'}</h4>
     <textarea rows={3} value={reply} onChange={e=>setReply(e.target.value)} placeholder="Add details, or tell us what the new photos show."/>
     <PhotoPicker label="More photos or bills" hint="Optional" icon={<Camera size={18}/>} files={more} setFiles={setMore} limit={6}/>
     <div className="claim-row"><button type="button" className="primary" disabled={busy||(!reply.trim()&&!more.length)} onClick={()=>send({action:'reply',note:reply,files:more},'Sent to Gomzo.')}>{busy?'Sending…':'Send'}</button>
      <button type="button" className="text-button danger" disabled={busy} onClick={()=>{if(confirm('Withdraw this claim? You can’t reopen it.'))void send({action:'withdraw'},'Claim withdrawn.')}}><Trash2 size={14}/>Withdraw claim</button></div></div>}
   </>}
   {msg&&<p className="claim-ok" role="status"><CheckCircle2 size={16}/>{msg}</p>}
   {err&&<p className="error" role="alert">{err}</p>}
  </div>
  {zoom&&<button type="button" className="claim-zoom" onClick={()=>setZoom(null)} aria-label="Close photo"><img src={zoom} alt="Claim photo, full size"/></button>}
 </Dialog.Content></Dialog.Portal></Dialog.Root>
}

/** Host → Insurance claims. Hosts file and follow their claims; the super admin reviews every claim. */
export function InsuranceClaims({superAdmin}:{superAdmin:boolean}){
 const [claims,setClaims]=useState<Claim[]|null>(null),[error,setError]=useState(''),[filter,setFilter]=useState<'open'|'closed'|'all'>('open'),[creating,setCreating]=useState(false),[openId,setOpenId]=useState<string|null>(null),[rev,setRev]=useState(0);
 useEffect(()=>{let live=true;fetch('/api/claims',{cache:'no-store'}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);if(live){setClaims(d);setError('')}}).catch(e=>{if(live)setError(e instanceof Error&&e.message?e.message:'Could not load claims.')});return()=>{live=false}},[rev]);
 const isOpen=(s:Status)=>['submitted','under_review','info_needed'].includes(s);
 const shown=useMemo(()=>(claims||[]).filter(c=>filter==='all'||(filter==='open'?isOpen(c.status):!isOpen(c.status))),[claims,filter]);
 const paid=(claims||[]).filter(c=>c.status==='paid').reduce((s,c)=>s+(c.approvedAmount||0),0),openCount=(claims||[]).filter(c=>isOpen(c.status)).length;
 return <section className="claims">
  <div className="claims-hero"><div className="claims-hero-icon"><ShieldCheck size={26}/></div><div><h2>Insurance claims</h2><p>Your home is covered up to <b>₹2 lakh</b> for damage during <b>Gomzo bookings</b>. File within <b>14 days of check-out</b> with clear photos.</p></div>
   {!superAdmin&&<button type="button" className="primary" onClick={()=>setCreating(true)}><Plus size={16}/>File a claim</button>}</div>
  <div className="claims-rules"><div><b>1. Gomzo bookings only</b><span>Airbnb, Booking.com, direct and offline stays are not covered.</span></div><div><b>2. Within 14 days</b><span>From check-in until 14 days after check-out.</span></div><div><b>3. Photos and bills</b><span>At least 2 photos. Repair quotes or bills help us decide faster.</span></div><div><b>4. Gomzo reviews</b><span>We contact the guest, then approve and pay, or explain why not.</span></div></div>
  <div className="claims-bar"><div className="claims-tabs" role="group" aria-label="Show claims">{(['open','closed','all'] as const).map(f=><button type="button" key={f} aria-pressed={filter===f} className={filter===f?'on':''} onClick={()=>setFilter(f)}>{f==='open'?`Open${openCount?` (${openCount})`:''}`:f==='closed'?'Closed':'All'}</button>)}</div>{paid>0&&<span className="claim-muted">Paid out: <b>{rupees(paid)}</b></span>}</div>
  {error&&<p className="error" role="alert">{error}</p>}
  {!claims&&!error&&<p className="claim-muted">Loading claims…</p>}
  {claims&&!shown.length&&<div className="claim-empty"><ShieldCheck size={22}/><b>{filter==='open'?'No open claims':'No claims here yet'}</b><p>{superAdmin?'Claims filed by hosts will appear here for review.':'If a Gomzo guest damages something, file a claim with photos and we’ll take it from there.'}</p></div>}
  <div className="claims-list">{shown.map(c=><button type="button" key={c.id} className="claim-card" onClick={()=>setOpenId(c.id)}>
   <div className="claim-card-top"><b>{c.propertyName}</b><span className={'claim-status s-'+c.status}>{LABEL[c.status]}</span></div>
   <span className="claim-muted">{catLabel(c.category)}</span>
   <div className="claim-card-meta"><span><Clock size={13}/>{when(c.createdAt)}</span><span>{c.guestName}</span></div>
   <div className="claim-card-amount"><span>Claimed</span><b>{rupees(c.amount)}</b>{c.approvedAmount!=null&&<><span>Approved</span><b className="ok">{rupees(c.approvedAmount)}</b></>}</div>
  </button>)}</div>
  <p className="claim-muted claims-help">Questions about a claim? WhatsApp Gomzo customer care at <a href={'https://wa.me/'+brand.whatsapp} target="_blank" rel="noreferrer">{brand.whatsappLabel}</a>.</p>
  <NewClaim open={creating} onClose={()=>setCreating(false)} onDone={()=>setRev(r=>r+1)}/>
  <ClaimDetail id={openId} superAdmin={superAdmin} onClose={()=>setOpenId(null)} onChanged={()=>setRev(r=>r+1)}/>
 </section>
}
