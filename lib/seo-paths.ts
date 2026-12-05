import {cityOf,stateOf} from './location';
import type {Property} from './properties';
const slug=(value:string)=>value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
type Home=Pick<Property,'name'|'id'|'area'|'city'|'state'>;
export const seoCitySlug=(p:Pick<Property,'area'|'city'|'state'>)=>cityOf(p).toLowerCase()==='pune'&&stateOf(p).toLowerCase()==='maharashtra'?'pune':slug(cityOf(p)+' '+stateOf(p));
export const cityPath=(p:Pick<Property,'area'|'city'|'state'>)=>'/stays/'+seoCitySlug(p);
export const homeSlug=(p:Pick<Property,'name'|'id'>)=>slug(p.name)+'-'+p.id;
export const propertyPath=(p:Home)=>cityPath(p)+'/'+homeSlug(p);
export function cityCollections(homes:Property[]){
 const groups=new Map<string,{slug:string;path:string;city:string;state:string;homes:Property[]}>();
 for(const p of homes){const slug=seoCitySlug(p);if(!groups.has(slug))groups.set(slug,{slug,path:cityPath(p),city:cityOf(p),state:stateOf(p),homes:[]});groups.get(slug)!.homes.push(p)}
 return [...groups.values()].sort((a,b)=>a.city.localeCompare(b.city));
}
