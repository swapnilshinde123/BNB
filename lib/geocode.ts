// Server-side address lookup (Photon, then Nominatim), limited to India and biased to the home's area.
type Hit={lat:number;lng:number;label:string};
import {guarded} from './circuit';
const UA={'User-Agent':'Gomzo/1.0 (https://www.gomzo.co; customer@gomzo.co)'};
async function photon(text:string,bias?:{lat:number;lng:number}):Promise<Hit[]>{try{const u=new URL('https://photon.komoot.io/api/');u.searchParams.set('q',text);u.searchParams.set('limit','5');u.searchParams.set('bbox','68,6,98,37');u.searchParams.set('lang','en');if(bias){u.searchParams.set('lat',String(bias.lat));u.searchParams.set('lon',String(bias.lng))}
 const r=await guarded('photon',()=>fetch(u,{headers:UA,signal:AbortSignal.timeout(6000)}),null,{failed:x=>!x||x.status>=500||x.status===429});if(!r||!r.ok)return [];const d:any=await r.json();return (d.features||[]).map((f:any)=>({lat:f.geometry.coordinates[1],lng:f.geometry.coordinates[0],label:[f.properties.name,f.properties.street,f.properties.district||f.properties.locality,f.properties.city].filter(Boolean).join(', ')}))}catch{return []}}
async function nominatim(text:string):Promise<Hit[]>{try{const u=new URL('https://nominatim.openstreetmap.org/search');u.searchParams.set('q',text);u.searchParams.set('format','jsonv2');u.searchParams.set('countrycodes','in');u.searchParams.set('limit','5');
 const r=await guarded('nominatim',()=>fetch(u,{headers:UA,signal:AbortSignal.timeout(6000)}),null,{failed:x=>!x||x.status>=500||x.status===429});if(!r||!r.ok)return [];const d:any=await r.json();return d.map((x:any)=>({lat:Number(x.lat),lng:Number(x.lon),label:String(x.display_name||'')}))}catch{return []}}
/** Searchable pieces of a typed Indian address: the whole thing, landmarks after "near/beside/opposite…", and
 * building or society names without flat numbers. "1307 VJ Indilife Wakad beside Hotel Tip top" → "Hotel Tip top", "VJ Indilife Wakad". */
export function addressQueries(address:string):string[]{
 const a=address.replace(/\s+/g,' ').trim(),out=[a];
 for(const m of a.matchAll(/\b(?:near|beside|besides|opposite|opp\.?|behind|next to|in front of|above|adjacent to)\s+([^,]+)/gi))out.push(m[1].trim());
 const noFlat=a.replace(/\b(?:flat|apt|apartment|unit|room|floor|wing|tower|no\.?)\s*[\w-]+/gi,' ').replace(/\b\d+(?:st|nd|rd|th)?\b/g,' ');
 for(const part of noFlat.split(/,|\b(?:near|beside|besides|opposite|opp\.?|behind|next to|in front of)\b/i))if(part.trim().length>=4)out.push(part.replace(/\s+/g,' ').trim());
 return [...new Set(out.map(x=>x.replace(/\bpume\b/i,'Pune')).filter(x=>x.length>=4&&!/^(floor|flat|wing|tower|building|society|pune|india|maharashtra)$/i.test(x)))].slice(0,5);
}
/** Best guess for a home's pin: the address near its area; the area centre when the building isn't on the map. */
export async function geocodeHome(address:string,area:string,city='Pune'):Promise<Hit|null>{
 const centre=area?(await photon([area,city].filter(Boolean).join(', ')))[0]:undefined;
 const hits:Hit[]=[];
 for(const piece of addressQueries(address)){const q=[piece,...[area,city].filter(x=>x&&!piece.toLowerCase().includes(x.toLowerCase()))].join(', ');hits.push(...await photon(q,centre),...await nominatim(q));if(hits.some(h=>!centre||Math.hypot(h.lat-centre.lat,h.lng-centre.lng)<0.055))break}
 for(let i=hits.length-1;i>=0;i--)if(!Number.isFinite(hits[i].lat)||!Number.isFinite(hits[i].lng))hits.splice(i,1);
 const near=(h:Hit)=>centre?Math.hypot(h.lat-centre.lat,h.lng-centre.lng):0;
 // Keep only hits within ~6 km of the area centre so a vague address can't jump across the city.
 const good=hits.filter(h=>!centre||near(h)<0.055).sort((a,b)=>Number(b.label.toLowerCase().includes(area.toLowerCase()))-Number(a.label.toLowerCase().includes(area.toLowerCase()))||near(a)-near(b));
 return good[0]||(centre?{...centre,label:area}:null);
}
/** The wizard's starting pin (Pune city centre), meaning the host never placed it. */
export const isDefaultPin=(lat:unknown,lng:unknown)=>Math.abs(Number(lat)-18.5204)<0.0002&&Math.abs(Number(lng)-73.8567)<0.0002;
