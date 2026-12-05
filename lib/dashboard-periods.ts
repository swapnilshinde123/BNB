// Periods for the host dashboard: a date range (Week tab), one or more months (Month tab) or a year (Year tab).
// All dates are YYYY-MM-DD strings; a range is [start, end) so the end date is the day after the last one.
export type Selection={kind:'week';from:string;to:string}|{kind:'month';months:string[]}|{kind:'year';year:number};
export type Range={start:string;end:string};
export type Bucket=Range&{label:string};
export const FIRST_YEAR=2025;
export const MAX_MONTHS=3;
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAY=86400000;
const iso=(ms:number)=>new Date(ms).toISOString().slice(0,10);
const ms=(d:string)=>Date.parse(d+'T00:00:00Z');
export const addDays=(d:string,n:number)=>iso(ms(d)+n*DAY);
export const daysBetween=(a:string,b:string)=>Math.round((ms(b)-ms(a))/DAY);
export const monthKey=(d:string)=>d.slice(0,7);
export function addMonths(month:string,n:number){const [y,m]=month.split('-').map(Number),d=new Date(Date.UTC(y,m-1+n,1));return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}`}
const monthRange=(month:string):Range=>({start:month+'-01',end:addMonths(month,1)+'-01'});
const dayLabel=(d:string,year=false)=>{const t=new Date(ms(d));return `${t.getUTCDate()} ${MON[t.getUTCMonth()]}${year?' '+t.getUTCFullYear():''}`};
export const monthName=(month:string,year=true)=>MON[Number(month.slice(5))-1]+(year?' '+month.slice(0,4):'');
/** Monday-to-Sunday week holding the day. */
export function weekOf(day:string):{from:string;to:string}{const dow=(new Date(ms(day)).getUTCDay()+6)%7,from=addDays(day,-dow);return {from,to:addDays(from,6)}}
export function defaultSelection(kind:Selection['kind'],today:string):Selection{
 if(kind==='week')return {kind,...weekOf(today)};
 if(kind==='month')return {kind,months:[monthKey(today)]};
 return {kind,year:Math.max(FIRST_YEAR,Number(today.slice(0,4)))};
}
function sortedMonths(months:string[]){return [...new Set(months.filter(m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m)))].sort().slice(-MAX_MONTHS)}

/** What a selection covers, how its chart is split, and the equal period just before it for comparison. */
export function describe(sel:Selection){
 if(sel.kind==='week'){
  const from=sel.from<=sel.to?sel.from:sel.to,to=sel.from<=sel.to?sel.to:sel.from,end=addDays(to,1),days=daysBetween(from,end);
  const step=days<=14?1:days<=92?7:0;
  let buckets:Bucket[]=[];
  if(step)for(let d=from;d<end;d=addDays(d,step)){const e=addDays(d,step)<end?addDays(d,step):end;buckets.push({start:d,end:e,label:step===1?(days<=7?['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date(ms(d)).getUTCDay()]:String(new Date(ms(d)).getUTCDate())):dayLabel(d)})}
  else for(let m=monthKey(from);m+'-01'<end;m=addMonths(m,1)){const r=monthRange(m);buckets.push({start:r.start<from?from:r.start,end:r.end>end?end:r.end,label:monthName(m,false)})}
  return {label:from===to?dayLabel(from,true):`${dayLabel(from,from.slice(0,4)!==to.slice(0,4))} – ${dayLabel(to,true)}`,compare:days===7?'with the week before':`with the ${days} days before`,ranges:[{start:from,end}],previous:[{start:addDays(from,-days),end:from}],buckets};
 }
 if(sel.kind==='month'){
  const months=sortedMonths(sel.months);if(!months.length)months.push(monthKey(new Date().toISOString()));
  const n=months.length,ranges=months.map(monthRange),previous=months.map(m=>monthRange(addMonths(m,-n)));
  if(n===1){const r=ranges[0],last=daysBetween(r.start,r.end);const buckets=[1,8,15,22,29].filter(d=>d<=last).map((d,i,all)=>({start:addDays(r.start,d-1),end:i<all.length-1?addDays(r.start,all[i+1]-1):r.end,label:i<all.length-1?`${d}–${all[i+1]-1}`:`${d}–${last}`}));return {label:monthName(months[0]),compare:'with '+monthName(addMonths(months[0],-1)),ranges,previous,buckets}}
  const years=[...new Set(months.map(m=>m.slice(0,4)))];
  return {label:`${months.map(m=>monthName(m,years.length>1)).join(', ')}${years.length>1?'':' '+years[0]}`,compare:`with the ${n} months before`,ranges,previous,buckets:months.map(m=>({...monthRange(m),label:monthName(m,years.length>1)}))};
 }
 const y=String(sel.year),months=Array.from({length:12},(_,i)=>`${y}-${String(i+1).padStart(2,'0')}`);
 return {label:y,compare:sel.year<=FIRST_YEAR?'':`with ${sel.year-1}`,ranges:[{start:y+'-01-01',end:(sel.year+1)+'-01-01'}],previous:sel.year<=FIRST_YEAR?[]:[{start:(sel.year-1)+'-01-01',end:y+'-01-01'}],buckets:months.map(m=>({...monthRange(m),label:monthName(m,false)}))};
}

/** The ‹ › arrows: the same length of time just before or after. */
export function shift(sel:Selection,dir:1|-1,today:string):Selection{
 if(sel.kind==='week'){const days=daysBetween(sel.from,addDays(sel.to,1))*dir;return {kind:'week',from:addDays(sel.from,days),to:addDays(sel.to,days)}}
 if(sel.kind==='month'){const months=sortedMonths(sel.months),n=months.length*dir,next=months.map(m=>addMonths(m,n));return next[0]<`${FIRST_YEAR}-01`?sel:{kind:'month',months:next}}
 const year=Math.min(Math.max(FIRST_YEAR,sel.year+dir),Math.max(FIRST_YEAR,Number(today.slice(0,4))+1));return {kind:'year',year};
}
export const inRanges=(day:string,ranges:Range[])=>ranges.some(r=>day>=r.start&&day<r.end);
export function yearsSince(today:string){const last=Math.max(FIRST_YEAR,Number(today.slice(0,4)));return Array.from({length:last-FIRST_YEAR+1},(_,i)=>FIRST_YEAR+i)}
