export function rejectCrossSiteWrite(request:Request){
 const url=new URL(request.url);
 if(!url.pathname.startsWith('/api/')||['GET','HEAD','OPTIONS'].includes(request.method))return false;
 if(url.pathname==='/api/auth/google'||url.pathname==='/api/whatsapp')return false;
 const origin=request.headers.get('origin');
 return request.headers.get('sec-fetch-site')==='cross-site'||!!origin&&origin!==url.origin;
}
export function protectResponse(response:Response,privateData:boolean,https:boolean){
 const headers=new Headers(response.headers);
 headers.set('X-Content-Type-Options','nosniff');headers.set('Referrer-Policy','strict-origin-when-cross-origin');
 headers.set('X-Frame-Options','DENY');
 headers.set('Permissions-Policy','camera=(self), geolocation=(self), payment=(self), microphone=(), usb=(), browsing-topics=()');
 headers.set('Cross-Origin-Opener-Policy','same-origin-allow-popups');
 // Pages that set their own policy (ID files, email actions) keep it; this one only stops framing, plugins and base-tag tricks.
 if(!headers.has('Content-Security-Policy'))headers.set('Content-Security-Policy',"frame-ancestors 'none'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests");
 if(https)headers.set('Strict-Transport-Security','max-age=31536000; includeSubDomains');
 if(privateData){headers.set('Cache-Control','private, no-store, max-age=0');headers.set('Pragma','no-cache');headers.set('Vary',headers.get('Vary')?headers.get('Vary')+', Cookie':'Cookie');}
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}

// Cloudflare rate limits (wrangler "ratelimits" bindings), counted per visitor IP at each Cloudflare location.
// "auth": sign-in, TV pairing and public forms, 20 a minute. "write": every other change through the API, 60 a minute.
// Payment and WhatsApp webhooks come from the providers' servers and are not limited here.
export type LimitGroup='auth'|'write';
const WEBHOOKS=['/api/whatsapp','/api/payments/cashfree'];
export function limitGroup(method:string,pathname:string):LimitGroup|null{
 if(!pathname.startsWith('/api/')||WEBHOOKS.some(w=>pathname===w||pathname.startsWith(w+'/')))return null;
 if(/^\/api\/auth(\/|$)/.test(pathname))return 'auth';
 if(['GET','HEAD','OPTIONS'].includes(method))return null;
 return ['/api/tv/pair','/api/contact','/api/host-requests','/api/unsubscribe'].includes(pathname)?'auth':'write';
}
type Limiter={limit(o:{key:string}):Promise<{success:boolean}>};
export async function overLimit(request:Request,env:{AUTH_LIMIT?:Limiter;WRITE_LIMIT?:Limiter}){
 const url=new URL(request.url),group=limitGroup(request.method,url.pathname);if(!group)return false;
 const limiter=group==='auth'?env.AUTH_LIMIT:env.WRITE_LIMIT,ip=request.headers.get('cf-connecting-ip');
 if(!limiter||!ip)return false;
 try{return !(await limiter.limit({key:group+':'+ip})).success}catch{return false}// never lock people out if the limiter is down
}
export function tooManyRequests(https:boolean){
 return protectResponse(Response.json({error:'Too many requests. Please wait a minute and try again.'},{status:429,headers:{'Retry-After':'60'}}),true,https);
}
// The workers.dev addresses skip the gomzo.co firewall settings, so people and crawlers are sent to the real domain.
// API calls still work there, so old webhooks and email links keep working.
export function workersDevRedirect(url:URL,method:string){
 if(!url.hostname.endsWith('.workers.dev')||!['GET','HEAD'].includes(method)||url.pathname.startsWith('/api/'))return null;
 const host=url.hostname.includes('stays-admin.')?'admin.gomzo.co':'www.gomzo.co';
 return 'https://'+host+url.pathname+url.search;
}
