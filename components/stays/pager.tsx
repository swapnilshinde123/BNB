'use client';
import {ChevronLeft,ChevronRight} from 'lucide-react';
import './pager.css';

/** The slice of `items` shown on `page` (1-based); the page is clamped to the ones that exist. */
export function pageOf<T>(items:T[],page:number,size:number){const pages=Math.max(1,Math.ceil(items.length/size)),p=Math.min(Math.max(1,page),pages);return {items:items.slice((p-1)*size,p*size),page:p,pages}}

/** Page numbers with gaps: 1 … 4 5 6 … 12 */
function numbers(page:number,pages:number){const out:(number|'…')[]=[];for(let i=1;i<=pages;i++){if(i===1||i===pages||Math.abs(i-page)<=1)out.push(i);else if(out[out.length-1]!=='…')out.push('…')}return out}

export function Pager({page,pages,total,size,label='items',onPage,className}:{page:number;pages:number;total:number;size:number;label?:string;onPage:(p:number)=>void;className?:string}){
 if(pages<=1)return null;
 const from=(page-1)*size+1,to=Math.min(total,page*size);
 return <nav className={'gz-pager'+(className?' '+className:'')} aria-label={'Pages of '+label}>
  <span className="gz-pager-count">{from}–{to} of {total} {label}</span>
  <div className="gz-pager-buttons">
   <button type="button" aria-label="Previous page" disabled={page<=1} onClick={()=>onPage(page-1)}><ChevronLeft size={17}/></button>
   {numbers(page,pages).map((n,i)=>n==='…'?<span key={'g'+i} className="gz-pager-gap">…</span>:<button type="button" key={n} aria-current={n===page?'page':undefined} className={n===page?'on':''} onClick={()=>onPage(n)}>{n}</button>)}
   <button type="button" aria-label="Next page" disabled={page>=pages} onClick={()=>onPage(page+1)}><ChevronRight size={17}/></button>
  </div>
 </nav>;
}
