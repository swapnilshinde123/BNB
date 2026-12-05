'use client';
import React,{Children,isValidElement,useState} from 'react';
import {Select,Popover,Dialog} from 'radix-ui';
import {DayPicker} from 'react-day-picker';
import {Check,ChevronDown,ChevronLeft,ChevronRight,CalendarDays,ArrowRight,MapPin,X} from 'lucide-react';
import 'react-day-picker/style.css';

function plainText(node:React.ReactNode):string{return Children.toArray(node).map(child=>isValidElement<{children?:React.ReactNode}>(child)?plainText(child.props.children):String(child)).join('')}
type SelectProps=React.SelectHTMLAttributes<HTMLSelectElement>&{menuClassName?:string};
export function FancySelect({value,onChange,children,disabled,required,menuClassName='','aria-label':label}:SelectProps){
 const options=Children.toArray(children).filter(isValidElement).map(child=>{const element=child as React.ReactElement<React.OptionHTMLAttributes<HTMLOptionElement>>;return {value:String(element.props.value??plainText(element.props.children)),label:plainText(element.props.children),disabled:element.props.disabled}}).filter((option,i,all)=>all.findIndex(x=>x.value===option.value)===i);
 return <Select.Root value={String(value??'')} disabled={disabled} required={required} onValueChange={next=>onChange?.({target:{value:next},currentTarget:{value:next}} as React.ChangeEvent<HTMLSelectElement>)}><Select.Trigger type="button" aria-label={label} title={options.find(option=>option.value===String(value??''))?.label} className="stay-select-trigger"><Select.Value/><Select.Icon><ChevronDown size={14}/></Select.Icon></Select.Trigger><Select.Portal><Select.Content className={'stay-select-menu '+menuClassName} onCloseAutoFocus={e=>{e.preventDefault();const t=document.activeElement as HTMLElement|null;t?.blur?.()}} position="popper" align="start" sideOffset={9} collisionPadding={12} onEscapeKeyDown={e=>e.stopPropagation()}><div className="select-menu-caption">{label||'CHOOSE YOUR OPTION'}</div><Select.ScrollUpButton className="select-scroll"><ChevronLeft size={14}/></Select.ScrollUpButton><Select.Viewport>{options.map(option=><Select.Item key={option.value} value={option.value} disabled={option.disabled} className="stay-select-option"><span className="select-option-dot"/><Select.ItemText>{option.label}</Select.ItemText><Select.ItemIndicator><Check size={15}/></Select.ItemIndicator></Select.Item>)}</Select.Viewport><Select.ScrollDownButton className="select-scroll"><ChevronDown size={14}/></Select.ScrollDownButton></Select.Content></Select.Portal></Select.Root>
}
const key=(date:Date)=>`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const asDate=(value:string)=>new Date(value+'T12:00:00');
const shortDate=(value:string)=>value?asDate(value).toLocaleDateString('en-IN',{day:'numeric',month:'short'}):'Add a date';
export function nextDate(value:string,days=1){const date=asDate(value);date.setDate(date.getDate()+days);return key(date)}
type DateProps={value:string;min:string;onChange:(value:string)=>void;kind:'checkin'|'checkout';start:string;end:string;blocked?:string[]};
export function StayDatePicker({value,min,onChange,kind,start,end,blocked=[]}:DateProps){
 const [open,setOpen]=useState(false);const [month,setMonth]=useState(asDate(value||min));
 const title=kind==='checkin'?'Check in':'Check out';
 const disabled=(date:Date)=>{const d=key(date);return d<min||(kind==='checkin'?blocked.includes(d):!!start&&(d>nextDate(start,90)||blocked.some(night=>night>=start&&night<d)))};
 const nights=start&&end?Math.max(0,Math.round((asDate(end).getTime()-asDate(start).getTime())/86400000)):0;
 return <Popover.Root open={open} onOpenChange={next=>{setOpen(next);if(next)setMonth(asDate(value||min))}}><Popover.Trigger type="button" className={'stay-date-trigger '+(!value?'placeholder':'')} aria-label={title} ><span>{shortDate(value)}</span><ChevronDown size={14}/></Popover.Trigger><Popover.Portal><Popover.Content className="date-popover" sideOffset={12} align="start" collisionPadding={12} onEscapeKeyDown={e=>e.stopPropagation()}><div className="date-popover-mhead"><small>{kind==='checkin'?'Check-in':'Check-out'}</small><b>{value?asDate(value).toLocaleDateString('en-IN',{day:'numeric',month:'short'}):'Add a date'}</b></div><div className="date-popover-head"><span className="date-icon"><CalendarDays size={20}/></span><div><small>A LITTLE TIME AWAY</small><h3>{kind==='checkin'?'When does your stay begin?':'When will you head home?'}</h3></div></div><div className="date-range-summary"><div className={kind==='checkin'?'active':''}><small>CHECK IN</small><b>{shortDate(start)}</b></div><ArrowRight size={14}/><div className={kind==='checkout'?'active':''}><small>CHECK OUT</small><b>{shortDate(end)}</b></div></div><DayPicker mode="single" selected={value?asDate(value):undefined} month={month} onMonthChange={setMonth} weekStartsOn={1} startMonth={asDate(min)} disabled={disabled} onSelect={selected=>{if(selected){onChange(key(selected));setOpen(false)}}} modifiers={{stayEdge:date=>key(date)===start||key(date)===end,stayStart:date=>!!end&&key(date)===start,stayEnd:date=>!!start&&key(date)===end,stayRange:date=>!!start&&!!end&&key(date)>start&&key(date)<end,unavailable:date=>blocked.includes(key(date))}} modifiersClassNames={{stayEdge:'stay-edge-day',stayStart:'stay-start-day',stayEnd:'stay-end-day',stayRange:'stay-range-day',unavailable:'stay-unavailable-day'}} showOutsideDays fixedWeeks/><div className="date-popover-footer"><span>{nights?`${nights} peaceful night${nights>1?'s':''}`:blocked.length?'Crossed dates are unavailable':'Pick a date. Start a little story.'}</span><button type="button" onClick={()=>{onChange('');setOpen(false)}}>Clear</button></div><Popover.Arrow className="date-popover-arrow"/></Popover.Content></Popover.Portal></Popover.Root>
}
// One field for check-in and check-out: opens a centred calendar; first tap sets check-in, second sets check-out.
export function StayRangePicker({start,end,min,blocked=[],onChange}:{start:string;end:string;min:string;blocked?:string[];onChange:(start:string,end:string)=>void}){
 const [open,setOpen]=useState(false),[month,setMonth]=useState(asDate(start||min)),[phase,setPhase]=useState<'in'|'out'>('in');
 const nights=start&&end?Math.max(0,Math.round((asDate(end).getTime()-asDate(start).getTime())/86400000)):0;
 const crosses=(a:string,b:string)=>blocked.some(n=>n>=a&&n<b);
 const disabled=(date:Date)=>{const d=key(date);if(d<min)return true;if(phase==='in'||!start||d<=start)return blocked.includes(d);return d>nextDate(start,90)||crosses(start,d)};
 const pick=(date?:Date)=>{if(!date)return;const d=key(date);if(phase==='in'||!start||d<=start){onChange(d,'');setPhase('out')}else{onChange(start,d);setPhase('in');setTimeout(()=>setOpen(false),280)}};
 const long=(v:string)=>v?asDate(v).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'}):'Add date';
 return <Dialog.Root open={open} onOpenChange={next=>{setOpen(next);if(next){setMonth(asDate(start||min));setPhase(start&&!end?'out':'in')}}}>
  <Dialog.Trigger asChild><button type="button" className={'stay-range-trigger'+(!start?' placeholder':'')} aria-label="Choose check-in and check-out dates"><span><small>Check in</small><b>{shortDate(start)}</b></span><ArrowRight size={15} aria-hidden="true"/><span><small>Check out</small><b>{shortDate(end)}</b></span>{nights>0&&<em>{nights} night{nights>1?'s':''}</em>}</button></Dialog.Trigger>
  <Dialog.Portal><Dialog.Overlay className="range-overlay"/><Dialog.Content className="range-dialog" aria-describedby={undefined} onEscapeKeyDown={e=>e.stopPropagation()}>
   <Dialog.Close className="range-x" aria-label="Close"><X size={18}/></Dialog.Close>
   <div className="range-head"><button type="button" className={phase==='in'?'on':''} onClick={()=>setPhase('in')}><small>Check-in</small><b>{long(start)}</b></button><button type="button" className={phase==='out'?'on':''} onClick={()=>start&&setPhase('out')}><small>Check-out</small><b>{long(end)}</b></button></div>
   <Dialog.Title className="range-title">{phase==='in'?'When does your stay begin?':'When will you head home?'}</Dialog.Title>
   <DayPicker mode="single" selected={undefined} month={month} onMonthChange={setMonth} weekStartsOn={1} startMonth={asDate(min)} disabled={disabled} onSelect={pick} modifiers={{stayStart:date=>!!start&&key(date)===start,stayEnd:date=>!!end&&key(date)===end,stayBand:date=>!!start&&!!end&&key(date)>start&&key(date)<end,bandStart:date=>!!start&&!!end&&key(date)===start,bandEnd:date=>!!start&&!!end&&key(date)===end,unavailable:date=>blocked.includes(key(date))}} modifiersClassNames={{stayStart:'r-edge',stayEnd:'r-edge',stayBand:'r-band',bandStart:'r-band-start',bandEnd:'r-band-end',unavailable:'stay-unavailable-day'}} showOutsideDays fixedWeeks/>
   <div className="range-foot"><span>{nights?`${nights} night${nights>1?'s':''} selected`:phase==='out'?'Now pick your check-out date':'Pick your check-in date'}</span><button type="button" onClick={()=>{onChange('','');setPhase('in')}}>Clear</button><button type="button" className="range-done" disabled={!nights} onClick={()=>setOpen(false)}>Done</button></div>
  </Dialog.Content></Dialog.Portal></Dialog.Root>
}
export function MonthPicker({value,onChange}:{value:string;onChange:(value:string)=>void}){const [open,setOpen]=useState(false),[year,setYear]=useState(Number(value.slice(0,4)));return <Popover.Root open={open} onOpenChange={next=>{setOpen(next);if(next)setYear(Number(value.slice(0,4)))}}><Popover.Trigger className="month-picker-trigger" aria-label="Reporting month" type="button">{asDate(value+'-01').toLocaleDateString('en-IN',{month:'long',year:'numeric'})}<ChevronDown size={14}/></Popover.Trigger><Popover.Portal><Popover.Content className="date-popover month-popover" sideOffset={10} collisionPadding={12} onEscapeKeyDown={e=>e.stopPropagation()}><div className="month-year-nav"><button type="button" aria-label="Previous year" onClick={()=>setYear(year-1)}><ChevronLeft size={17}/></button><b>{year}</b><button type="button" aria-label="Next year" onClick={()=>setYear(year+1)}><ChevronRight size={17}/></button></div><p>CHOOSE A MONTH TO EXPLORE</p><div className="month-options">{Array.from({length:12},(_,i)=>{const v=`${year}-${String(i+1).padStart(2,'0')}`;return <button type="button" aria-pressed={v===value} className={v===value?'selected':''} key={v} onClick={()=>{onChange(v);setOpen(false)}}>{new Date(year,i,1).toLocaleDateString('en-IN',{month:'short'})}</button>})}</div></Popover.Content></Popover.Portal></Popover.Root>}

/** Date range for reports, in the same calendar dialog as the booking picker. `to` is the last day shown (inclusive). */
export function ReportRangePicker({from,to,max,children,onChange}:{from:string;to:string;max:string;children:React.ReactNode;onChange:(from:string,to:string)=>void}){
 const [open,setOpen]=useState(false),[month,setMonth]=useState(asDate(from)),[phase,setPhase]=useState<'from'|'to'>('from'),[draft,setDraft]=useState({from,to});
 const days=draft.from&&draft.to?Math.round((asDate(draft.to).getTime()-asDate(draft.from).getTime())/86400000)+1:0;
 const pick=(date?:Date)=>{if(!date)return;const d=key(date);if(phase==='from'||!draft.from||d<draft.from){setDraft({from:d,to:''});setPhase('to')}else{setDraft({from:draft.from,to:d});setPhase('from')}};
 const long=(v:string)=>v?asDate(v).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'}):'Pick a date';
 const quick=(label:string,a:string,b:string)=><button type="button" className={'report-quick'+(draft.from===a&&draft.to===b?' on':'')} onClick={()=>{setDraft({from:a,to:b});setMonth(asDate(a));setPhase('from')}}>{label}</button>;
 const today=max,dow=(asDate(today).getDay()+6)%7,monday=nextDate(today,-dow);
 return <Dialog.Root open={open} onOpenChange={next=>{setOpen(next);if(next){setDraft({from,to});setMonth(asDate(from));setPhase('from')}}}>
  <Dialog.Trigger asChild>{children}</Dialog.Trigger>
  <Dialog.Portal><Dialog.Overlay className="range-overlay"/><Dialog.Content className="range-dialog report-range-dialog" aria-describedby={undefined} onEscapeKeyDown={e=>e.stopPropagation()}>
   <Dialog.Close className="range-x" aria-label="Close"><X size={18}/></Dialog.Close>
   <div className="range-head"><button type="button" className={phase==='from'?'on':''} onClick={()=>setPhase('from')}><small>From</small><b>{long(draft.from)}</b></button><button type="button" className={phase==='to'?'on':''} onClick={()=>draft.from&&setPhase('to')}><small>To</small><b>{long(draft.to)}</b></button></div>
   <Dialog.Title className="range-title">{phase==='from'?'Show bookings from…':'…until which day?'}</Dialog.Title>
   <div className="report-quicks">{quick('This week',monday,nextDate(monday,6))}{quick('Last week',nextDate(monday,-7),nextDate(monday,-1))}{quick('Last 30 days',nextDate(today,-29),today)}</div>
   <DayPicker mode="single" selected={undefined} month={month} onMonthChange={setMonth} weekStartsOn={1} startMonth={asDate('2025-01-01')} endMonth={asDate(nextDate(max,365))} onSelect={pick} modifiers={{stayStart:date=>!!draft.from&&key(date)===draft.from,stayEnd:date=>!!draft.to&&key(date)===draft.to,stayBand:date=>!!draft.from&&!!draft.to&&key(date)>draft.from&&key(date)<draft.to,bandStart:date=>!!draft.from&&!!draft.to&&draft.from!==draft.to&&key(date)===draft.from,bandEnd:date=>!!draft.from&&!!draft.to&&draft.from!==draft.to&&key(date)===draft.to}} modifiersClassNames={{stayStart:'r-edge',stayEnd:'r-edge',stayBand:'r-band',bandStart:'r-band-start',bandEnd:'r-band-end'}} showOutsideDays fixedWeeks/>
   <div className="range-foot"><span>{days?`${days} day${days>1?'s':''} selected`:'Now pick the last day'}</span><button type="button" onClick={()=>{setDraft({from,to});setPhase('from')}}>Reset</button><button type="button" className="range-done" disabled={!days} onClick={()=>{onChange(draft.from,draft.to);setOpen(false)}}>Show</button></div>
  </Dialog.Content></Dialog.Portal></Dialog.Root>
}

/** Several months at once (Month tab), in the same popover as the month picker. */
export function MultiMonthPicker({value,years,max=3,children,onChange}:{value:string[];years:number[];max?:number;children:React.ReactNode;onChange:(months:string[])=>void}){
 const last=years[years.length-1],[open,setOpen]=useState(false),[year,setYear]=useState(Number((value[value.length-1]||String(last)).slice(0,4))),[draft,setDraft]=useState<string[]>(value);
 const toggle=(m:string)=>setDraft(d=>d.includes(m)?d.filter(x=>x!==m):d.length>=max?d:[...d,m].sort());
 return <Popover.Root open={open} onOpenChange={next=>{setOpen(next);if(next){setDraft(value);setYear(Number((value[value.length-1]||String(last)).slice(0,4)))}}}><Popover.Trigger asChild>{children}</Popover.Trigger><Popover.Portal><Popover.Content className="date-popover month-popover report-month-popover" sideOffset={10} collisionPadding={12} onEscapeKeyDown={e=>e.stopPropagation()}>
  <div className="month-year-nav"><button type="button" aria-label="Previous year" disabled={year<=years[0]} onClick={()=>setYear(year-1)}><ChevronLeft size={17}/></button><b>{year}</b><button type="button" aria-label="Next year" disabled={year>=last} onClick={()=>setYear(year+1)}><ChevronRight size={17}/></button></div>
  <p>CHOOSE UP TO {max} MONTHS</p>
  <div className="month-options">{Array.from({length:12},(_,i)=>{const v=`${year}-${String(i+1).padStart(2,'0')}`,on=draft.includes(v);return <button type="button" aria-pressed={on} className={on?'selected':''} disabled={!on&&draft.length>=max} key={v} onClick={()=>toggle(v)}>{new Date(year,i,1).toLocaleDateString('en-IN',{month:'short'})}</button>})}</div>
  <div className="report-pop-foot"><span>{draft.length?draft.length>=max?`That’s the most at once`:'Tap more to compare':'Pick a month'}</span><button type="button" className="range-done" disabled={!draft.length} onClick={()=>{onChange(draft);setOpen(false)}}>Show</button></div>
 </Popover.Content></Popover.Portal></Popover.Root>
}

/** One year (Year tab), from the first year Gomzo took bookings. */
export function YearPicker({value,years,children,onChange}:{value:number;years:number[];children:React.ReactNode;onChange:(year:number)=>void}){
 const [open,setOpen]=useState(false);
 return <Popover.Root open={open} onOpenChange={setOpen}><Popover.Trigger asChild>{children}</Popover.Trigger><Popover.Portal><Popover.Content className="date-popover month-popover report-month-popover" sideOffset={10} collisionPadding={12} onEscapeKeyDown={e=>e.stopPropagation()}>
  <p>CHOOSE A YEAR</p>
  <div className="month-options report-years">{years.map(y=><button type="button" key={y} aria-pressed={y===value} className={y===value?'selected':''} onClick={()=>{onChange(y);setOpen(false)}}>{y}</button>)}</div>
 </Popover.Content></Popover.Portal></Popover.Root>
}
