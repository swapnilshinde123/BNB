// Server-side address lookup (Photon, then Nominatim), limited to India and biased to the home's area.
type Hit={lat:number;lng:number;label:string};
const UA={'User-Agent':'Gomzo/1.0 (https://www.gomzo.co; customer@gomzo.co)'};
async function photon(text:string,bias?:{lat:number;lng:number}):Promise<Hit[]>{try{const u=new URL('https://photon.komoot.io/api/');u.searchParams.set('q',text);u.searchParams.set('limit','5');u.searchParams.set('bbox','68,6,98,37');u.searchParams.set('lang','en');if(bias){u.searchParams.set('lat',String(bias.lat));u.searchParams.set('lon',String(bias.lng))}
 const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(6000)});if(!r.ok)return [];const d:any=await r.json();return (d.features||[]).map((f:any)=>({lat:f.geometry.coordinates[1],lng:f.geometry.coordinates[0],label:[f.properties.name,f.properties.street,f.properties.district||f.properties.locality,f.properties.city].filter(Boolean).join(', ')}))}catch{return []}}
async function nominatim(text:string):Promise<Hit[]>{try{const u=new URL('https://nominatim.openstreetmap.org/search');u.searchParams.set('q',text);u.searchParams.set('format','jsonv2');u.searchParams.set('countrycodes','in');u.searchParams.set('limit','5');
 const r=await fetch(u,{headers:UA,signal:AbortSignal.timeout(6000)});if(!r.ok)return [];const d:any=await r.json();return d.map((x:any)=>({lat:Number(x.lat),lng:Number(x.lon),label:String(x.display_name||'')}))}catch{return []}}
/** Best guess for a home's pin: the address near its area; the area centre when the building isn't on the map. */
export async function geocodeHome(address:string,area:string,city='Pune'):Promise<Hit|null>{
 const centre=area?(await photon([area,city].filter(Boolean).join(', ')))[0]:undefined;
 const q=[address,area,city].filter(Boolean).join(', ');
 const hits=[...await photon(q,centre),...await nominatim(q)].filter(h=>Number.isFinite(h.lat)&&Number.isFinite(h.lng));
 const near=(h:Hit)=>centre?Math.hypot(h.lat-centre.lat,h.lng-centre.lng):0;
 // Keep only hits within ~6 km of the area centre so a vague address can't jump across the city.
 const good=hits.filter(h=>!centre||near(h)<0.055).sort((a,b)=>Number(b.label.toLowerCase().includes(area.toLowerCase()))-Number(a.label.toLowerCase().includes(area.toLowerCase()))||near(a)-near(b));
 return good[0]||(centre?{...centre,label:area}:null);
}
/** The wizard's starting pin (Pune city centre), meaning the host never placed it. */
export const isDefaultPin=(lat:unknown,lng:unknown)=>Math.abs(Number(lat)-18.5204)<0.0002&&Math.abs(Number(lng)-73.8567)<0.0002;
