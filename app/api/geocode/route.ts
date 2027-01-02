import {hostAccess,sameOrigin} from '@/lib/tenancy';
import {json} from '@/lib/server';
import {addressQueries} from '@/lib/geocode';
import {guarded} from '@/lib/circuit';
const recent=new Map<string,number>();
export async function POST(request:Request){
 if(!sameOrigin(request))return json({error:'Invalid request.'},403);
 const access=await hostAccess();if(access.role==='guest')return json({error:'Sign in to your host account to locate an address.'},401);
 let address:string;let lat:number|undefined,lng:number|undefined,limit=1,area='',city='';
 try{const body=await request.json();if(typeof body.address!=='string')throw Error();address=body.address.trim();lat=body.lat;lng=body.lng;limit=Math.min(10,Math.max(1,Number(body.limit)||1));area=typeof body.area==='string'?body.area.trim().slice(0,80):'';city=typeof body.city==='string'?body.city.trim().slice(0,60):'';if(address.length<3||address.length>240)throw Error()}catch{return json({error:'Enter a building, street and city to locate your home.'},400)}
 const now=Date.now();for(const [key,time] of recent)if(now-time>60000)recent.delete(key);
 if(now-(recent.get(access.email)||0)<500)return json({error:'Please wait a moment before searching again.'},429);
 recent.set(access.email,now);
 try{
  const UA={'User-Agent':'Gomzo/1.0 (https://www.gomzo.co; customer@gomzo.co)'};type Hit={lat:number;lng:number;label:string};
  // A Google Maps link (full or maps.app.goo.gl short link) carries the exact spot: use it directly.
  const pin=await mapsLinkPin(address);if(pin)return json({lat:pin.lat,lng:pin.lng,label:'Exact spot from your Google Maps link',results:[{...pin,label:'Exact spot from your Google Maps link'}]});
  const low=address.toLowerCase(),q=[address,...[area,city].filter(x=>x&&!low.includes(x.toLowerCase()))].join(', ');
  const okc=(la:number,ln:number)=>Number.isFinite(la)&&Number.isFinite(ln)&&Math.abs(la)<=90&&Math.abs(ln)<=180;
  async function photon(text:string,n:number,bias?:{lat:number;lng:number}):Promise<Hit[]>{try{const u=new URL('https://photon.komoot.io/api/');u.searchParams.set('q',text);u.searchParams.set('limit',String(n));u.searchParams.set('bbox','68,6,98,37');u.searchParams.set('lang','en');if(bias){u.searchParams.set('lat',String(bias.lat));u.searchParams.set('lon',String(bias.lng));u.searchParams.set('location_bias_scale','0.6')}const r=await guarded('photon',()=>fetch(u,{headers:UA,signal:AbortSignal.timeout(7000)}),null,{failed:x=>!x||x.status>=500||x.status===429});if(!r||!r.ok)return [];const j=await r.json() as {features?:{geometry?:{coordinates?:number[]};properties?:Record<string,string>}[]};return (j.features||[]).flatMap(f=>{const c=f.geometry?.coordinates,p=f.properties||{};if(!c||!okc(c[1],c[0]))return [];const label=[p.name,p.housenumber&&p.street?p.housenumber+' '+p.street:p.street,p.district||p.locality,p.city||p.town||p.village,p.state].filter((x,i,arr)=>x&&arr.indexOf(x)===i).join(', ');return label?[{lat:c[1],lng:c[0],label}]:[]})}catch{return []}}
  async function nominatim(text:string):Promise<Hit[]>{try{const u=new URL('https://nominatim.openstreetmap.org/search');u.searchParams.set('q',text);u.searchParams.set('format','jsonv2');u.searchParams.set('countrycodes','in');u.searchParams.set('limit','8');u.searchParams.set('accept-language','en');const r=await guarded('nominatim',()=>fetch(u,{headers:UA,signal:AbortSignal.timeout(7000)}),null,{failed:x=>!x||x.status>=500||x.status===429});if(!r||!r.ok)return [];const j=await r.json() as {lat:string;lon:string;display_name:string}[];return j.flatMap(x=>{const la=Number(x.lat),ln=Number(x.lon);return okc(la,ln)?[{lat:la,lng:ln,label:x.display_name.replace(/, India$/,'').split(', ').filter(t=>!/^\d{6}$/.test(t)).slice(0,5).join(', ')}]:[]})}catch{return []}}
  const centre=area?(await photon([area,city].filter(Boolean).join(', '),1))[0]:undefined;
  const lists=await Promise.all([photon(q,10,centre),photon(address,10,centre||(okc(lat!,lng!)?{lat:lat!,lng:lng!}:undefined)),nominatim(q),nominatim(address)]);
  // Only places in and around the home's city: a society name shouldn't match a water tank in Odisha.
  const town=(await photon(city||'Pune',1))[0]||{lat:18.5204,lng:73.8567,label:''};
  for(const l of lists)for(let i=l.length-1;i>=0;i--)if(Math.hypot(l[i].lat-town.lat,l[i].lng-town.lng)>0.45)l.splice(i,1);
  const near=(h:Hit)=>centre?Math.hypot(h.lat-centre.lat,h.lng-centre.lng):0,inArea=(h:Hit)=>!!area&&h.label.toLowerCase().includes(area.toLowerCase());
  const seen=new Set<string>(),all:Hit[]=[];for(const h of lists.flat()){const k=h.label.toLowerCase().slice(0,60);if(seen.has(k)||all.some(x=>Math.abs(x.lat-h.lat)<0.0004&&Math.abs(x.lng-h.lng)<0.0004&&x.label.split(',')[0]===h.label.split(',')[0]))continue;seen.add(k);all.push(h)}
  all.sort((x,y)=>Number(inArea(y))-Number(inArea(x))||near(x)-near(y));
  if(!all.some(h=>inArea(h)||(centre&&near(h)<0.055))){for(const piece of addressQueries(address).slice(1)){const extra=[...await photon([piece,area,city].filter(Boolean).join(', '),5,centre),...await nominatim([piece,area,city].filter(Boolean).join(', '))].filter(h=>!centre||near(h)<0.055);if(extra.length){all.unshift(...extra.sort((x,y)=>near(x)-near(y)));break}}}
  if(area&&centre&&!all.some(h=>inArea(h)||near(h)<0.055))all.unshift({...centre,label:area+(city?', '+city:'')+' (area centre, move the pin to your building)'});
  if(!all.length)return json({error:'No matching location found. Add a landmark and city, or place the pin on the map.',results:[]},404);
  const best=all[0];
  return json({lat:best.lat,lng:best.lng,label:best.label,results:all.slice(0,limit)});
 }catch{return json({error:'Address lookup is temporarily unavailable. Place the pin on the map or try again.'},503)}
}

const coords=(t:string)=>{for(const re of [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,/@(-?\d+\.\d+),(-?\d+\.\d+)/,/[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i,/^\s*(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})\s*$/]){const m=re.exec(t);if(m){const lat=Number(m[1]),lng=Number(m[2]);if(Math.abs(lat)<=90&&Math.abs(lng)<=180)return {lat,lng}}}return null};
async function mapsLinkPin(text:string){
 const direct=coords(text);if(direct)return direct;
 let url:URL;try{url=new URL(text.trim())}catch{return null}
 if(!/(^|\.)(google\.[a-z.]+|goo\.gl|maps\.app\.goo\.gl)$/.test(url.hostname))return null;
 // Short links redirect to the full map URL that holds the coordinates.
 for(let i=0;i<4;i++){try{const r=await fetch(url.toString(),{redirect:'manual',headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(6000)});const loc=r.headers.get('location');if(loc){const c=coords(decodeURIComponent(loc));if(c)return c;url=new URL(loc,url);continue}
  const body=await r.text().catch(()=>'');return coords(decodeURIComponent(url.toString()))||coords(body.slice(0,200000))}catch{return null}}
 return null;
}
