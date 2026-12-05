import {notFound} from 'next/navigation';
import {SeoPage,Answer} from '@/components/stays/seo-page';
import {seoHomes} from '@/lib/seo-inventory';
import {cityCollections,propertyPath} from '@/lib/seo-paths';
import {pageMetadata,origin,jsonLd} from '@/lib/seo';
import {countLabel} from '@/lib/count-label';
import {money} from '@/lib/properties';
import {photoUrl,photoAlt,absolutePhotoUrl} from '@/lib/photo-url';
import {DestinationDirectory} from '@/components/stays/destination-directory';
import {destinationGroups} from '@/lib/destinations';
const findCity=async(slug:string)=>cityCollections(await seoHomes()).find(g=>g.slug===slug);
export async function cityStaysMetadata(slug:string){
 const group=await findCity(slug);if(!group)return {title:'Page not found | GOMZO',robots:{index:false,follow:false}};
 return pageMetadata('Homestays & Short Stays in '+group.city+', '+group.state+' | GOMZO',
 'Compare '+countLabel(group.homes.length,'published home')+' in '+group.city+', '+group.state+'. Check photos, listed amenities and your date-specific quote before requesting a host-confirmed stay.',group.path,
 {url:absolutePhotoUrl(group.homes[0],0,1200,origin),alt:'Homestays in '+group.city+' on GOMZO'});
}
export async function CityStaysPage({slug}:{slug:string}){
 const group=await findCity(slug);if(!group)notFound();
 const {homes,city,state,path}=group,title='Homestays & short stays in '+city;
 return <SeoPage collection title={title} description={countLabel(homes.length,'published home')+' in '+city+', '+state+'. Compare the listed details and request your dates directly from the host.'} path={path} mainEntity={origin+path+'#homes'}>
 <section aria-label={'Homes in '+city}><ul className="sp-homes">{homes.map(p=><li key={p.id} className="sp-home"><a href={propertyPath(p)}><div className="sp-home-img"><img src={photoUrl(p,0,700)} alt={photoAlt(p,0)} width={700} height={625} loading="lazy"/><span className="sp-home-tag">{p.area}</span></div><div className="sp-home-top"><b>{p.type} in {p.area}</b></div><div className="sp-home-sub">{p.name}</div><div className="sp-home-sub">{countLabel(p.beds,'bedroom')} · up to {countLabel(p.guests,'guest')}</div></a><div className="sp-home-foot"><div><b>{money(p.price)}</b> / night</div><a href={propertyPath(p)}>About this home →</a></div></li>)}</ul></section>
 <p className="sp-note">Prices are base nightly rates. Date-specific rates and 5% GST are shown before you request.</p>
 <Answer question={'Where can I stay in '+city+'?'}>The published collection includes homes in {[...new Set(homes.map(p=>p.area))].join(', ')}. Each property page shows its actual photos, location, listed capacity and amenities. Ask the host about essential requirements before requesting.</Answer>
 <Answer question={'How much do stays in '+city+' cost?'}>Published homes currently have base rates from {money(Math.min(...homes.map(p=>p.price)))} to {money(Math.max(...homes.map(p=>p.price)))} per night. Choose dates for the exact nightly rates and GST; this collection is not a live availability guarantee.</Answer>
 <Answer question={'How do I book a stay in '+city+'?'}>Open a home, choose dates and guest count, and review the quote. Follow the booking and payment steps shown for that home. A host reviews and confirms the stay. <a href="/how-it-works">See how booking works</a>.</Answer>
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd({'@context':'https://schema.org','@type':'ItemList','@id':origin+path+'#homes',name:title,numberOfItems:homes.length,itemListElement:homes.map((p,i)=>({'@type':'ListItem',position:i+1,name:p.name,url:origin+propertyPath(p)}))})}}/>
 <DestinationDirectory groups={destinationGroups(homes)}/>
 </SeoPage>;
}
