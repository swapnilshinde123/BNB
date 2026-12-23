import type {Entry} from './accounts';
// Pure sums for the accounts screens, shared by hosts and investors.
export type Range='6'|'12'|'fy'|'all';
export type Row={month:string;income:number;expense:number;net:number};
const pad=(n:number)=>String(n).padStart(2,'0');
export const addMonths=(month:string,n:number)=>{const i=Number(month.slice(0,4))*12+Number(month.slice(5,7))-1+n;return Math.floor(i/12)+'-'+pad(i%12+1)};
export function totals(entries:Entry[]){let income=0,expense=0;for(const e of entries)if(e.kind==='income')income+=e.amount;else expense+=e.amount;return {income,expense,net:income-expense}}
export function monthsIn(range:Range,entries:Entry[],today:string):string[]{
 const now=today.slice(0,7);let from=now;
 if(range==='fy')from=(Number(now.slice(0,4))-(Number(now.slice(5))<4?1:0))+'-04';
 else if(range==='all')from=entries.reduce((a,e)=>e.date.slice(0,7)<a?e.date.slice(0,7):a,now);
 else from=addMonths(now,1-Number(range));
 const out:string[]=[];for(let m=from;m<=now&&out.length<600;m=addMonths(m,1))out.push(m);return out;
}
export function report(entries:Entry[],range:Range,today:string){
 const months=monthsIn(range,entries,today),last=months[months.length-1],inRange=entries.filter(e=>e.date.slice(0,7)>=months[0]&&e.date.slice(0,7)<=last);
 const by=new Map<string,Entry[]>(months.map(m=>[m,[]]));for(const e of inRange)by.get(e.date.slice(0,7))?.push(e);
 return {entries:inRange,rows:months.map(month=>({month,...totals(by.get(month)!)})) as Row[],...totals(inRange)};
}
export const shareOf=(amount:number,share:number)=>Math.round(amount*share/10000);
/** Monthly entries that have reached their day but are not recorded yet, oldest first. */
export function dueEntries(entries:Entry[],today:string){
 const latest=new Map<string,Entry>();
 for(const e of entries){const k=[e.propertyId,e.kind,e.category,e.note.toLowerCase()].join('|'),old=latest.get(k);if(!old||e.date>old.date)latest.set(k,e)}
 const out:(Omit<Entry,'id'>&{key:string})[]=[];
 for(const [key,e] of latest){if(!e.repeat)continue;const day=e.repeatDay||Number(e.date.slice(8));
  for(let i=1;i<=12;i++){const m=addMonths(e.date.slice(0,7),i),end=new Date(Date.UTC(Number(m.slice(0,4)),Number(m.slice(5)),0)).getUTCDate(),date=m+'-'+pad(Math.min(day,end));if(date>today)break;const {id:_id,...rest}=e;out.push({...rest,date,repeatDay:day,hasBill:false,key:key+date})}}
 return out.sort((a,b)=>a.date.localeCompare(b.date));
}
