import {hostAccess,sameOrigin} from '@/lib/tenancy';
import {json} from '@/lib/server';
import {parseListingPreview,listingHostAllowed} from '@/lib/listing-preview';

// Reads only the public link-preview tags of a host's own listing (the same data WhatsApp/Google show), once per click.
const recent=new Map<string,number>();
const UA='Mozilla/5.0 (compatible; GomzoLinkPreview/1.0; +https://www.gomzo.co)';
async function readText(r:Response,limit:number){const reader=r.body?.getReader();if(!reader)return '';const dec=new TextDecoder();let out='';while(out.length<limit){const {done,value}=await reader.read();if(done)break;out+=dec.decode(value,{stream:true});if(/<\/head>/i.test(out))break}reader.cancel().catch(()=>{});return out}
async function image(url:string){
 const tries=[url];try{const u=new URL(url);if(u.hostname.endsWith('muscache.com')){u.searchParams.set('im_w','960');tries.unshift(u.toString())}}catch{}
 for(const src of tries){try{const r=await fetch(src,{headers:{'User-Agent':UA},signal:AbortSignal.timeout(8000)});const type=r.headers.get('content-type')||'';if(!r.ok||!/^image\/(jpeg|png|webp)/.test(type))continue;const buf=await r.arrayBuffer();if(buf.byteLength>1024*1024)continue;let bin='';const bytes=new Uint8Array(buf);for(let i=0;i<bytes.length;i+=0x8000)bin+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return 'data:'+type.split(';')[0]+';base64,'+btoa(bin)}catch{}}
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
  const data=parseListingPreview(await readText(r,600000),r.url||link.toString());
  if(!data.name&&!data.description&&!data.image)return json({error:'We couldn’t read this link. Continue and add the details yourself.'},422);
  const photo=data.image?await image(data.image):'';
  return json({...data,image:undefined,photo,link:link.toString()});
 }catch{return json({error:'We couldn’t reach this link right now. Continue and add the details yourself.'},503)}
}
