'use client';
import {ArrowRight,MapPin} from 'lucide-react';
import {openHostEnquiry} from './host-enquiry';
import {photo,type Property} from '@/lib/properties';
import './home-explore-extras.css';
// Homepage: popular neighbourhoods + "Have a home in Pune?" banner, using real listing photos only.
const slug=(s:string)=>s.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export function HomeExploreExtras({homes=[]}:{homes?:Property[]}){
 const live=homes.filter(h=>h.active!==false&&h.image);const seen=new Set<string>();
 const AREAS=live.filter(h=>!seen.has(h.area)&&seen.add(h.area)).slice(0,3).map(h=>[h.area,slug(h.area),h.image] as const);
 const hostImg=live[3]?.image||live[0]?.image;
 return <>
  {AREAS.length>0&&<section className="hx-areas" aria-labelledby="hx-areas-title">
   <div className="hx-areas-copy"><h2 id="hx-areas-title">Popular<br/>neighbourhoods</h2><p>Where guests love to stay in Pune.</p><a className="hx-btn dark" href="/stays/pune">View all stays <ArrowRight size={17}/></a></div>
   <div className="hx-area-cards">{AREAS.map(([name,slug,id])=><a key={slug} href={'/stays/pune/'+slug}><img src={photo(id,700)} alt={`${name}, Pune`} width={700} height={875} loading="lazy"/><span><b><MapPin size={18}/>{name}</b><small>Pune</small></span></a>)}</div>
  </section>}
  <section className="hx-host" aria-labelledby="hx-host-title">
   {hostImg?<img src={photo(hostImg,1600)} alt="A Gomzo home in Pune" width={1600} height={900} loading="lazy"/>:<div className="hx-host-fill" aria-hidden="true"/>}
   <div><span className="hx-eyebrow">For home owners <i/></span><h2 id="hx-host-title">Have a home in Pune?</h2><p>List it on Gomzo and welcome guests you approve.</p><button type="button" className="hx-btn light" onClick={openHostEnquiry}>List your home <ArrowRight size={17}/></button></div>
  </section>
 </>
}
