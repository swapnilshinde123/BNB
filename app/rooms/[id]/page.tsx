import {propertyPath} from '@/lib/seo-paths';
import StayApp from '../../stay-app';
import {findProperty} from '@/lib/property-data';
import {pageMetadata} from '@/lib/seo';
import {cityOf,stateOf} from '@/lib/location';
import {countLabel} from '@/lib/count-label';
import {withPhotoLinks} from '@/lib/photo-url';
import {photo} from '@/lib/properties';
type Props={params:Promise<{id:string}>};
export async function generateMetadata({params}:Props){
 const {id}=await params;const p=/^[A-Za-z0-9_-]{1,120}$/.test(id)?await findProperty(id).catch(()=>undefined):undefined;
 if(!p)return {title:'Home not found | Gomzo',robots:{index:false,follow:false}};
 const city=cityOf(p),state=stateOf(p);
 const meta=pageMetadata(`${p.name} · ${p.type} in ${p.area}, ${city} | Gomzo`,`${p.type} in ${p.area}, ${city}, ${state} for up to ${countLabel(p.guests,'guest')}. See photos, amenities and nightly rates, then request your dates.`,propertyPath(p));
 // /rooms/<id> is the booking view; the indexable copy is the /stays/<city>/<slug> page it points to.
 return {...meta,robots:{index:false,follow:true}};
}
// The first gallery photo is the largest thing on this page: ask for it with the HTML, at the
// same address and size the gallery uses, so it is already loading while the app starts.
export default async function RoomPage({params}:Props){
 const {id}=await params;const p=/^[A-Za-z0-9_-]{1,120}$/.test(id)?await findProperty(id).catch(()=>undefined):undefined;
 const linked=p?withPhotoLinks(p):undefined,first=linked?(linked.photos?.length?linked.photos[0]:linked.image):'';
 return <>{first?<link rel="preload" as="image" href={photo(first,1400)} fetchPriority="high"/>:null}<StayApp/></>}
