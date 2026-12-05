import {SeoPage,Answer} from '@/components/stays/seo-page';
import {pageMetadata,areaPages,areaPath,jsonLd,origin} from '@/lib/seo';
import {areaGuides} from '@/lib/area-guides';
import {seoHomes,propertySlug} from '@/lib/seo-inventory';
import {money} from '@/lib/properties';
const path='/guides/where-to-stay-in-pune';
export const metadata=pageMetadata('Where to Stay in Pune: Best Areas by Trip (2026 Guide) | Gomzo','Which area of Pune suits your trip? Koregaon Park, Viman Nagar, Baner, Wakad and more compared for airport, IT parks, cafés and families.',path);
// Who each area suits, written for quick comparison. Travel times come from the area guides.
const tripFit:[string,string,string[]][]=[
 ['Early flights or a short airport stopover','Viman Nagar','viman-nagar'],
 ['Offices in Kharadi, EON IT Park or Nagar Road','Viman Nagar or Kalyani Nagar','viman-nagar,kalyani-nagar'],
 ['Cafés, restaurants and evenings out','Koregaon Park','koregaon-park'],
 ['A calmer base between the airport and the city','Kalyani Nagar','kalyani-nagar'],
 ['Offices in Hinjewadi IT park','Wakad or Hinjewadi','wakad,hinjewadi'],
 ['Baner or Balewadi High Street offices and restaurants','Baner','baner'],
 ['Greenery and a quiet west-side stay','Pashan','pashan'],
].map(([a,b,c])=>[a,b,c.split(',')]) as any;
const faqs:[string,string][]=[
 ['Which is the best area to stay in Pune?','It depends on why you are visiting. Koregaon Park is best for cafés and evenings out, Viman Nagar for the airport and Kharadi offices, Wakad or Hinjewadi for the Hinjewadi IT park, and Baner for Balewadi High Street and the west-side offices. For a quieter stay, Kalyani Nagar and Pashan are good choices.'],
 ['Where should I stay in Pune near the airport?','Viman Nagar is the closest neighbourhood to Pune International Airport, roughly 2–4 km away, often a 10–20 minute drive. Kalyani Nagar is a calmer option a little further away.'],
 ['Where should I stay in Pune for the Hinjewadi IT park?','Wakad is the most practical base for Hinjewadi, with the IT park roughly 4–7 km away. Staying in Hinjewadi itself is closest, and Baner is a good option if you also want restaurants on Balewadi High Street.'],
 ['Is Koregaon Park a good area to stay in Pune?','Yes, if you want to be close to cafés, restaurants and green, tree-lined lanes. It is about 6–8 km from the airport and around 4 km from Pune railway station. It can be busier and pricier than the outer neighbourhoods.'],
 ['How much does a short stay in Pune cost?','On Gomzo, homestays and short-stay apartments in Pune currently start from the lowest nightly rate shown below, before 5% GST. Weekends and festivals can cost more, and you see the exact total for your dates before you send a request.'],
 ['Are homestays in Pune couple-friendly?','House rules are set by each host and differ from home to home. On Gomzo, message the host or the Gomzo team before you request if you are travelling as a couple, and get their answer in writing.'],
 ['Can I book a short stay in Pune for one night?','Yes. On Gomzo you can request one night or longer stays of up to 90 nights, and you see the exact total, including 5% GST, before you book. Cancellation is free until 24 hours before check-in.'],
];
export default async function WhereToStayInPune(){
 const homes=await seoHomes();
 const inArea=(k:string)=>homes.filter(h=>h.area.toLowerCase()===(areaPages[k]?.area||'').toLowerCase());
 const from=homes.length?money(Math.min(...homes.map(h=>h.price))):'';
 const areaKeys=Object.keys(areaGuides).filter(k=>areaPages[k]?.area&&inArea(k).length);
 const priceFaq=faqs.map(([q,a])=>q.startsWith('How much')&&from?[q,a.replace('from the lowest nightly rate shown below',`from ${from} a night`)]:[q,a]) as [string,string][];
 return <SeoPage title="Where to stay in Pune" description="A neighbourhood-by-neighbourhood guide to Pune for short stays: which area suits the airport, IT parks, cafés, families or a quiet break, with approximate travel times." path={path} crumbs={[{name:'Stays in Pune',path:'/stays/pune'}]}>
  <section className="sp-answer"><h2>Quick answer: which area suits your trip?</h2><div className="table-wrap"><table className="sp-table"><thead><tr><th>Your trip</th><th>Best area</th><th>Gomzo homes</th></tr></thead><tbody>{tripFit.map(([trip,best,keys]:any)=><tr key={trip}><td>{trip}</td><td>{keys.map((k:string,i:number)=><span key={k}>{i?' or ':''}{inArea(k).length?<a href={areaPath(k)}>{areaPages[k].area}</a>:areaPages[k].area}</span>)}</td><td>{keys.reduce((n:number,k:string)=>n+inArea(k).length,0)||'—'}</td></tr>)}</tbody></table></div></section>
  {areaKeys.map(k=>{const g=areaGuides[k],hs=inArea(k);return <section className="sp-answer" key={k}><h2>Staying in {areaPages[k].area}</h2><p>{g.intro}</p><p><b>Best for:</b> {g.goodFor}</p><p><b>Getting around (approximate):</b> {g.gettingAround}</p>{g.nearby?.length?<p><b>Close by:</b> {g.nearby.join(' · ')}</p>:null}<p>{hs.length?<>Gomzo homes here: {hs.map((h,i)=><span key={h.id}>{i?', ':''}<a href={'/stays/pune/'+propertySlug(h)}>{h.name}</a> ({money(h.price)}/night)</span>)}. </>:null}<a href={areaPath(k)}>See stays in {areaPages[k].area}</a></p></section>})}
  {priceFaq.map(([q,a])=><Answer key={q} question={q}>{a}</Answer>)}
  <p><a className="sp-btn dark" href="/stays/pune">Browse all stays in Pune</a></p>
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd({'@context':'https://schema.org','@graph':[{'@type':'Article','@id':origin+path+'#article',headline:'Where to stay in Pune: best areas by trip',description:'A neighbourhood-by-neighbourhood guide to Pune for short stays.',url:origin+path,inLanguage:'en-IN',author:{'@id':origin+'/#organization'},publisher:{'@id':origin+'/#organization'},about:{'@type':'City',name:'Pune'},dateModified:'2026-11-29'},{'@type':'FAQPage','@id':origin+path+'#faq',mainEntity:priceFaq.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}]})}}/>
 </SeoPage>}
