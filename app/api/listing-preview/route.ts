import {hostAccess,sameOrigin} from '@/lib/tenancy';
import {json} from '@/lib/server';
import {parseListingPreview,parseListingExtras,listingHostAllowed,listingPlatform} from '@/lib/listing-preview';
import {PUNE_AREAS} from '@/lib/india-places';

// Reads only the public link-preview tags of a host's own listing (the same data WhatsApp/Google show), once per click.
const recent=new Map<string,number>();
const UA='Mozilla/5.0 (compatible; GomzoLinkPreview/1.0; +https://www.gomzo.co)';
async function readText(r:Response,limit:number){const reader=r.body?.getReader();if(!reader)return '';const dec=new TextDecoder();let out='';while(out.length<limit){const {done,value}=await reader.read();if(done)break;out+=dec.decode(value,{stream:true});}reader.cancel().catch(()=>{});return out}
async function image(url:string){
 const tries=[url];try{const u=new URL(url);if(u.hostname.endsWith('muscache.com')){u.searchParams.set('im_w','1440');tries.unshift(u.toString())}}catch{}
 for(const src of tries){try{const r=await fetch(src,{headers:{'User-Agent':UA},signal:AbortSignal.timeout(8000)});const type=r.headers.get('content-type')||'';if(!r.ok||!/^image\/(jpeg|png|webp)/.test(type))continue;const buf=await r.arrayBuffer();if(buf.byteLength>4*1024*1024)continue;let bin='';const bytes=new Uint8Array(buf);for(let i=0;i<bytes.length;i+=0x8000)bin+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return 'data:'+type.split(';')[0]+';base64,'+btoa(bin)}catch{}}
 return '';
}
export async function POST(request:Request){
 if(!sameOrigin(request))return json({error:'Invalid request.'},403);
 const access=await hostAccess();if(access.role==='guest')return json({error:'Sign in to your host account first.'},401);
 let link:URL;try{const body=await request.json() as {url?:unknown};link=new URL(String(body.url||'').trim());if(link.protocol!=='https:'&&link.protocol!=='http:')throw Error();link.protocol='https:'}catch{return json({error:'Paste the full listing link, starting with https://'},400)}
 if(!listingHostAllowed(link.hostname))return json({error:'Paste a link from Airbnb, Booking.com, MakeMyTrip, Agoda or Vrbo.'},400);
 const now=Date.now();for(const [k,t] of recent)if(now-t>60000)recent.delete(k);
 if(now-(recent.get(access.email)||0)<5000)return json({error:'Please wait a few seconds before trying again.'},429);
 recent.set(access.email,now);
 try{
  const r=await fetch(link.toString(),{headers:{'User-Agent':UA,'Accept':'text/html','Accept-Language':'en-IN,en;q=0.8'},redirect:'follow',signal:AbortSignal.timeout(9000)});
  if(!listingHostAllowed(new URL(r.url||link.toString()).hostname))throw Error();
  if(!r.ok)return json({error:'We couldn’t read this link. Continue and add the details yourself.'},422);
  let html=await readText(r,2500000),final=r.url||link.toString();
  // Share links from the Airbnb app (abnb.me, /l/…, /rooms/…?share params) can land on a redirect page or a trimmed page.
  // Find the listing id and read the plain listing page instead.
  if(listingPlatform(new URL(final).hostname)==='Airbnb'){
   const id=/\/rooms\/(?:plus\/)?(\d{5,})/.exec(final)?.[1]||/airbnb\.[a-z.]+\/rooms\/(?:plus\/)?(\d{5,})/.exec(html.replace(/\\u002F/gi,'/').replace(/\\\//g,'/'))?.[1];
   const clean=id?'https://www.airbnb.co.in/rooms/'+id:'';
   if(clean&&(!/\/rooms\/\d/.test(final)||new URL(final).search||!/muscache\.com\/im\/pictures\//.test(html))&&clean!==final){
    try{const again=await fetch(clean,{headers:{'User-Agent':UA,'Accept':'text/html','Accept-Language':'en-IN,en;q=0.8'},redirect:'follow',signal:AbortSignal.timeout(9000)});
     if(again.ok&&listingHostAllowed(new URL(again.url||clean).hostname)){const h=await readText(again,2500000);if(h.length>html.length/2){html=h;final=again.url||clean}}}catch{}
   }
  }
  const data=parseListingPreview(html,final),extra=parseListingExtras(html,final,PUNE_AREAS);
  if(!data.name&&!data.description&&!data.image)return json({error:'We couldn’t read this link. Continue and add the details yourself.'},422);
  const sources=(extra.photos.length?extra.photos:data.image?[data.image]:[]).slice(0,10);
  const photos=(await Promise.all(sources.map(image))).filter(Boolean);
  // Airbnb's place text is often a suburb ("Wakad", "Pimpri-Chinchwad"). A known Pune neighbourhood means city Pune, Maharashtra.
  const puneArea=!!extra.area||/\b(pune|pimpri|chinchwad|hinjewadi|wakad|baner|kharadi|viman nagar|hadapsar|magarpatta)\b/i.test([data.city,data.name].join(' '));
  if(puneArea){data.city='Pune';data.state='Maharashtra'}else if(/^(mumbai|thane|navi mumbai|nashik|nagpur|lonavala)$/i.test(data.city))data.state=data.state||'Maharashtra';
  return json({...data,image:undefined,description:extra.description.length>data.description.length?extra.description:data.description,guests:extra.guests??data.guests,area:extra.area,amenities:extra.amenities,reviews:extra.reviews,photos,link:/\/rooms\/\d/.test(final)?final.split('?')[0]:link.toString()});
 }catch{return json({error:'We couldn’t reach this link right now. Continue and add the details yourself.'},503)}
}
