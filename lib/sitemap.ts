import {cityCollections,propertyPath} from '@/lib/seo-paths';
import {origin,publicPages} from '@/lib/seo';
import {seoHomes,areaPages,matchingHomes,indexableCollection} from '@/lib/seo-inventory';
import {homepageReviewedDate} from '@/lib/homepage-content';
import {photoList,absolutePhotoUrl} from '@/lib/photo-url';
import type {Property} from '@/lib/properties';
// Date the static guide pages were last reviewed. Update it when their content changes.
const PAGES_REVIEWED='2026-12-05';
// Home and area page templates last changed (FAQ, getting-around and who-it-suits sections).
const TEMPLATE_REVIEWED='2026-12-05';
const day=(v?:string)=>v&&/^\d{4}-\d{2}-\d{2}/.test(v)?v.slice(0,10):'';
const latest=(...dates:string[])=>dates.filter(Boolean).sort().pop()||PAGES_REVIEWED;
export type Entry={path:string;lastmod:string;images?:string[]};
// Every public URL with its last-change date. Used by the sitemap and the daily IndexNow ping.
export async function sitemapEntries():Promise<Entry[]>{
 const homes=await seoHomes(),homeDate=(p:Property)=>latest(day(p.version),TEMPLATE_REVIEWED),newest=(list:Property[])=>latest(...list.map(homeDate));
 const entries:Entry[]=[
  {path:'/',lastmod:latest(homepageReviewedDate,PAGES_REVIEWED,newest(homes))},
  ...cityCollections(homes).map(group=>({path:group.path,lastmod:latest(PAGES_REVIEWED,newest(group.homes))})),
  ...publicPages.filter(p=>p!=='/'&&p!=='/stays/pune').map(path=>({path,lastmod:PAGES_REVIEWED})),
  ...Object.keys(areaPages).map(slug=>({slug,list:matchingHomes(homes,slug)})).filter(x=>indexableCollection(x.list)).map(({slug,list})=>({path:'/stays/pune/'+slug,lastmod:latest(PAGES_REVIEWED,newest(list))})),
  ...homes.map(p=>({path:propertyPath(p),lastmod:homeDate(p),images:photoList(p).map((_,i)=>absolutePhotoUrl(p,i,1200,origin))})),
 ];
 const seen=new Set<string>();
 return entries.filter(e=>!seen.has(e.path)&&seen.add(e.path));
}
