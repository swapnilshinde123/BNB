import {hostAccess,sameOrigin} from '@/lib/tenancy';
import {json} from '@/lib/server';
const recent=new Map<string,number>();
export async function POST(request:Request){
 if(!sameOrigin(request))return json({error:'Invalid request.'},403);
 const access=await hostAccess();if(access.role==='guest')return json({error:'Sign in to your host account to locate an address.'},401);
 let address:string;let lat:number|undefined,lng:number|undefined,limit=1,area='',city='';
 try{const body=await request.json();if(typeof body.address!=='string')throw Error();address=body.address.trim();lat=body.lat;lng=body.lng;limit=Math.min(6,Math.max(1,Number(body.limit)||1));area=typeof body.area==='string'?body.area.trim().slice(0,80):'';city=typeof body.city==='string'?body.city.trim().slice(0,60):'';if(address.length<3||address.length>240)throw Error()}catch{return json({error:'Enter a building, street and city to locate your home.'},400)}
 const now=Date.now();for(const [key,time] of recent)if(now-time>60000)recent.delete(key);
 if(now-(recent.get(access.email)||0)<500)return json({error:'Please wait a moment before searching again.'},429);
 recent.set(access.email,now);
 try{
  const url=new URL('https://photon.komoot.io/api/');const low=address.toLowerCase();const q=[address,...[area,city].filter(x=>x&&!low.includes(x.toLowerCase()))].join(', ');url.searchParams.set('q',q);url.searchParams.set('limit',String(Math.max(limit,5)));url.searchParams.set('bbox','68,6,98,37');if(Number.isFinite(lat)&&Number.isFinite(lng)&&Math.abs(lat!)<=90&&Math.abs(lng!)<=180){url.searchParams.set('lat',String(lat));url.searchParams.set('lon',String(lng))}url.searchParams.set('lang','en');
  const response=await fetch(url,{headers:{'User-Agent':'Gomzo/1.0 (https://www.gomzo.co; customer@gomzo.co)'},signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error();const result=await response.json() as {features?:{geometry?:{coordinates?:number[]};properties?:Record<string,string>}[]};
  const items=(result.features||[]).map(f=>{const c=f.geometry?.coordinates,p=f.properties||{};if(!c||!Number.isFinite(c[0])||!Number.isFinite(c[1])||Math.abs(c[0])>180||Math.abs(c[1])>90)return null;const label=[p.name,p.housenumber&&p.street?p.housenumber+' '+p.street:p.street,p.district||p.locality,p.city||p.town||p.village,p.state].filter((x,i,arr)=>x&&arr.indexOf(x)===i).join(', ');return {lat:c[1],lng:c[0],label:label||'Matching place'}}).filter(Boolean) as {lat:number;lng:number;label:string}[];
  const unique=items.filter((x,i)=>items.findIndex(y=>y.label===x.label)===i);
  // Prefer a match inside the host's area (e.g. Wakad) over a same-named place elsewhere.
  let best=(area&&unique.find(x=>x.label.toLowerCase().includes(area.toLowerCase())))||unique[0];
  // Nothing found inside the chosen area: fall back to the area itself so the pin lands in the right neighbourhood.
  if(area&&best&&!best.label.toLowerCase().includes(area.toLowerCase())){try{const u=new URL('https://photon.komoot.io/api/');u.searchParams.set('q',[area,city].filter(Boolean).join(', '));u.searchParams.set('limit','1');u.searchParams.set('bbox','68,6,98,37');u.searchParams.set('lang','en');const r=await fetch(u,{headers:{'User-Agent':'Gomzo/1.0 (https://www.gomzo.co; customer@gomzo.co)'},signal:AbortSignal.timeout(6000)});const j=await r.json() as typeof result;const c=j.features?.[0]?.geometry?.coordinates;if(c&&Number.isFinite(c[0])&&Number.isFinite(c[1])){const centre={lat:c[1],lng:c[0],label:area+(city?', '+city:'')+' (area centre, move the pin to your building)'};unique.unshift(centre);best=centre}}catch{}}
  if(!best)return json({error:'No matching location found. Add a landmark and city, or place the pin on the map.',results:[]},404);
  const results=[best,...unique.filter(x=>x!==best)].slice(0,limit);
  return json({lat:best.lat,lng:best.lng,label:best.label,results});
 }catch{return json({error:'Address lookup is temporarily unavailable. Place the pin on the map or try again.'},503)}
}
