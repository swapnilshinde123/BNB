'use client';
import {countLabel} from '@/lib/count-label';
import {useEffect,useState,type CSSProperties} from 'react';
import {Building2,CalendarDays,TrendingUp,CheckCircle2,Clock,Ban,Wallet,ChevronDown,ChevronLeft,ChevronRight} from 'lucide-react';
import {FancySelect,ReportRangePicker,MultiMonthPicker,YearPicker} from './controls';
import {dashboardAnalytics,type PlatformStay} from '@/lib/platform-analytics';
import {defaultSelection,shift,yearsSince,type Selection} from '@/lib/dashboard-periods';
import type {HostCompany} from '@/lib/host-directory';
import type {Booking} from '@/lib/booking-feed';
import {money} from '@/lib/properties';

// A company set up from a host request is named "<owner> properties": show the owner's name then, otherwise the company's own name.
const companyLabel=(name:string)=>name.replace(/\s+properties$/i,'').trim()||name;
export function HostCompanyFilter({value,onChange}:{value:string;onChange:(id:string)=>void}){
 const [companies,setCompanies]=useState<HostCompany[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true),[revision,setRevision]=useState(0);
 useEffect(()=>{let current=true;setLoading(true);fetch('/api/host-directory',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();const data=await r.json() as HostCompany[];if(!Array.isArray(data))throw Error();if(current){setCompanies(data);setError('');if(value!=='all'&&!data.some((c:HostCompany)=>c.id===value))onChange('all')}}).catch(()=>{if(current)setError('Could not load company admins. Please retry.')}).finally(()=>{if(current)setLoading(false)});return()=>{current=false}},[revision]);
 const selected=companies.find(c=>c.id===value);
 return <section className="host-company-filter"><div><span className="eyebrow">SUPER ADMIN VIEW</span><h2>{selected?companyLabel(selected.name):value==='all'?'Your entire platform':'Selected company'}</h2><p>{selected?'Showing this company’s dashboard, bookings, reports and properties.':'Compare performance across every company and your own homes.'}</p></div><div className="host-company-picker"><label><Building2 size={16}/> Company admin</label><FancySelect menuClassName="host-company-menu" aria-label="Select company admin" disabled={loading} value={value} onChange={e=>onChange(e.target.value)}><option value="all">All company admins</option>{companies.map(c=><option key={c.id} value={c.id}>{companyLabel(c.name)}</option>)}</FancySelect>{error&&<p className="error" role="alert">{error} <button type="button" className="text-button" onClick={()=>setRevision(x=>x+1)}>Retry</button></p>}{selected&&<small>{selected.admins.map(a=>a.email).join(' · ')||'No company admin has joined yet.'}{selected.admins.length>1?' · Company totals shared by these admins.':''}</small>}</div></section>
}

const changeLabel=(value:number|null,compare:string)=>value===null?(compare?'No bookings in the period before':'First year on Gomzo'):`${value>0?'+':''}${value}% ${compare.replace(/^with /,'vs ')}`;
const todayKey=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function HostDashboard({bookings,month,listings,feedError,onOpenBookings}:{bookings:Booking[];month:string;listings:{id:string;name:string}[];feedError?:string;onOpenBookings?:(status:string,month:string|null)=>void}){
 const today=todayKey(),years=yearsSince(today);
 const [kind,setKind]=useState<Selection['kind']>('month');
 const [sel,setSel]=useState<Selection>({kind:'month',months:[month||today.slice(0,7)]});
 const [property,setProperty]=useState('all');
 const [stays,setStays]=useState<PlatformStay[]>([]),[staysError,setStaysError]=useState('');
 useEffect(()=>{let live=true;fetch('/api/channels/reservations',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();const d=await r.json();if(live&&Array.isArray(d)){setStays(d);setStaysError('')}}).catch(()=>{if(live)setStaysError('Airbnb and other platform bookings could not be loaded.')});return()=>{live=false}},[]);
 useEffect(()=>{if(property!=='all'&&!listings.some(p=>p.id===property))setProperty('all')},[listings,property]);
 const ids=new Set(listings.map(p=>p.id)),pick=(id:string)=>property==='all'?ids.has(id):id===property;// only the homes in view: a company with no homes shows no platform bookings
 const s=dashboardAnalytics(bookings.filter(b=>property==='all'||b.property_id===property),stays.filter(x=>pick(x.property_id)),sel);
 const switchKind=(k:Selection['kind'])=>{setKind(k);setSel(defaultSelection(k,today))};
 const trigger=<button type="button" className="month-picker-trigger report-trigger" aria-label="Choose the period to show"><CalendarDays size={15} aria-hidden="true"/><span>{s.label}</span><ChevronDown size={14} aria-hidden="true"/></button>;
 const picker=sel.kind==='week'?<ReportRangePicker from={sel.from} to={sel.to} max={today} onChange={(from,to)=>setSel({kind:'week',from,to})}>{trigger}</ReportRangePicker>:sel.kind==='month'?<MultiMonthPicker value={sel.months} years={years} onChange={months=>setSel({kind:'month',months})}>{trigger}</MultiMonthPicker>:<YearPicker value={sel.year} years={years} onChange={year=>setSel({kind:'year',year})}>{trigger}</YearPicker>;
 // Several months picked by hand have no single "previous/next", so the arrows hide then.
 const arrows=!(sel.kind==='month'&&sel.months.length>1);
 const others=s.rows.slice(1).map(r=>r.name).join(' & ')||'other platforms';
 // Clicking a figure opens Bookings filtered to the same status, and to the month when one month is shown.
 const open=(status:string)=>onOpenBookings?{role:'button',tabIndex:0,title:'See these bookings',onClick:()=>onOpenBookings(status,kind==='month'&&(sel as any).months?.length===1?(sel as any).months[0]:null),onKeyDown:(e:any)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onOpenBookings(status,kind==='month'&&(sel as any).months?.length===1?(sel as any).months[0]:null)}},className:' dash-link'}:{className:''};
 const cards=[
  {label:'Awaiting approval',value:String(s.awaiting),detail:`${countLabel(s.newRequests,'new request')} · ${s.paymentCheck} payment check · ${s.paymentPending} awaiting payment`,Icon:Clock,tone:'wait',status:'pending'},
  {label:'Cancellations',value:String(s.cancelled),detail:`${s.cancelledOwn} Gomzo · ${s.cancelledOthers} ${s.rows.length>1?others:'other platforms'}`,Icon:Ban,tone:'cancel',status:'cancelled'},
  {label:'Gomzo booking value',value:money(s.value),detail:`${changeLabel(s.valueGrowth,s.compare)} · ${money(s.averageValue)} average`,Icon:Wallet,tone:'value',status:'confirmed'},
 ];
 return <div className="host-performance">
  {listings.length>1&&<div className="dash-property"><label><Building2 size={16}/> Property</label><FancySelect menuClassName="host-company-menu" aria-label="Choose property" value={property} onChange={e=>setProperty(e.target.value)}><option value="all">All properties ({listings.length})</option>{listings.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</FancySelect></div>}
  <div className="host-performance-heading dash-heading"><div><h2>Performance overview</h2><p>Bookings from Gomzo, Airbnb and other platforms, by check-in date.</p></div>
   <div className="dash-controls"><div className="dash-tabs" role="group" aria-label="Period">{(['week','month','year'] as const).map(k=><button type="button" key={k} aria-pressed={kind===k} className={kind===k?'on':''} onClick={()=>switchKind(k)}>{k==='week'?'Week':k==='month'?'Month':'Year'}</button>)}</div>
    <div className="dash-range">{arrows&&<button type="button" className="dash-arrow" aria-label="Previous period" onClick={()=>setSel(shift(sel,-1,today))}><ChevronLeft size={18}/></button>}{picker}{arrows&&<button type="button" className="dash-arrow" aria-label="Next period" onClick={()=>setSel(shift(sel,1,today))}><ChevronRight size={18}/></button>}</div></div>
  </div>
  {feedError&&<p role="alert" className="error">{feedError} Figures may be out of date until the refresh succeeds.</p>}
  {staysError&&<p role="alert" className="error">{staysError} Gomzo figures are still correct.</p>}
  {(()=>{const {className:link,...act}=open('all');return <article {...act} className={"performance-stat dash-all"+link}><div><span>Confirmed bookings</span>{s.growth!==null?<em className={s.growth<0?'down':''} title={changeLabel(s.growth,s.compare)}>{s.growth<0?'▼':'▲'} {Math.abs(s.growth)}%</em>:<em className="flat">{s.hasPrevious?'New':'First year'}</em>}</div><strong>{s.total}</strong>
   <div className="dash-split" aria-hidden="true">{s.total?s.rows.filter(r=>r.total).map(r=><span key={r.key} style={{flexGrow:r.total,background:r.color}}/>):<span style={{flexGrow:1,background:'#e6e9e0'}}/>}</div>
   <ul className="dash-all-list">{s.rows.map(r=><li key={r.key}><i style={{background:r.color}}/><span>{r.name}</span><b>{r.total}</b><small>{r.share}%</small></li>)}</ul></article>})()}
  <div className="performance-stats dash-stats">{cards.map(({label,value,detail,Icon,extra,tone,status}:any)=>{const {className:link,...act}=open(status);return <article {...act} className={'performance-stat'+(tone?' dash-'+tone:'')+link} key={label}><div><span>{label}</span><Icon size={19}/></div><strong>{value}</strong>{extra}<small>{detail}</small></article>})}</div>
  <div className="performance-panels"><section className="panel performance-trend"><div className="performance-panel-title"><div><span className="eyebrow">GROWTH</span><h3>Bookings by platform</h3></div><TrendingUp size={22}/></div>
   <div className="dash-legend">{s.rows.map(r=><span key={r.key}><i style={{background:r.color}}/>{r.name}</span>)}</div>
   <div className="dash-bars" style={{'--bars':s.bars.length} as CSSProperties} aria-label="Bookings in each part of the period">{s.bars.map(b=><div className="dash-bar" key={b.start} title={b.segs.filter(x=>x.count).map(x=>`${s.rows.find(r=>r.key===x.key)?.name}: ${x.count}`).join(', ')||'No bookings'}><b>{b.total}</b><div className="dash-stack">{b.segs.filter(x=>x.count).map(x=><span key={x.key} style={{height:`${x.count/s.peak*100}%`,background:x.color}}/>)}</div><small>{b.label}</small></div>)}</div>
   <p className="performance-note">Confirmed bookings only, by check-in date. {s.compare?`Growth compares ${s.compare.replace(/^with /,'')}.`:''} The current period may be incomplete.</p></section>
   <section className="panel performance-status dash-share"><div className="performance-panel-title"><div><span className="eyebrow">SHARE</span><h3>Where bookings come from</h3></div></div>
    {s.rows.map(r=><div className="dash-share-row" key={r.key}><div><i style={{background:r.color}}/><span>{r.name}</span><b>{r.total}</b><small>{r.share}%</small></div><div className="dash-share-track"><span style={{width:`${r.share}%`,background:r.color}}/></div></div>)}
    <small>Airbnb and other platforms share dates but not prices through their calendars, so booking value counts Gomzo stays only. A platform booking counts as cancelled when it disappears from that calendar before the stay ends.</small></section></div>
  <section className="panel dash-table-panel"><h3>By platform</h3><div className="dash-table-wrap"><table className="dash-table"><thead><tr><th>Platform</th><th>Confirmed</th><th>Awaiting approval</th><th>Cancelled</th><th>Rejected</th><th>Value</th></tr></thead><tbody>{s.rows.map(r=><tr key={r.key}><td><i style={{background:r.color}}/>{r.name}</td><td className="ok"><b>{r.confirmed}</b></td><td className="wait">{r.awaiting===null?'—':r.awaiting}</td><td className="cancel">{r.cancelled}</td><td className="cancel">{r.key==='gomzo'?r.rejected:'—'}</td><td>{r.value===null?'—':money(r.value)}</td></tr>)}</tbody><tfoot><tr><td>All platforms</td><td>{s.total}</td><td>{s.awaiting}</td><td>{s.cancelled}</td><td>{s.rejected}</td><td>{money(s.value)}</td></tr></tfoot></table></div></section>
  <ReasonPanel title="Why bookings were cancelled" rows={s.cancellationReasons} empty="No Gomzo cancellations in this period."/>
 </div>
}
function ReasonPanel({title,rows,empty}:{title:string;rows:{reason:string;count:number}[];empty:string}){return <section className="panel performance-reasons"><h3>{title}</h3>{rows.length?rows.map(row=><div className="performance-reason" key={row.reason}><p>{row.reason}</p><span>{row.count}</span></div>):<p className="muted">{empty}</p>}{rows.some(row=>row.reason==='Reason not recorded')&&<small>Older bookings and actions made without a reason are shown as “Reason not recorded”.</small>}</section>}
