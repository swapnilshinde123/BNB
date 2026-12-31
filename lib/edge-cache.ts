// Short Cloudflare edge cache for public marketing and stay pages seen by signed-out visitors on www.gomzo.co.
// Never used for admin, API, checkout, signed-in visitors or any URL with a query string.
declare const __GOMZO_BUILD__:string|undefined;
export const EDGE_CACHE_SECONDS=180;
const PUBLIC_PAGE=/^\/(?:host-plan|about|faq|how-it-works|list-your-property|contact|privacy|guides\/[a-z0-9-]+|stays\/pune(?:\/[a-z0-9-]+)?|rooms\/[A-Za-z0-9_-]{1,120})?\/?$/;
const SESSION=/(?:^|;\s*)(?:gomzo_session|aangan_google_session)=/;
// The key carries the build id, so a new deploy never serves old HTML that points at removed script files.
/** `data` is the public data version, so editing a home also retires its cached page. */
export function edgeCacheKey(request:Request,url:URL,data='0'):Request|null{
 if(request.method!=='GET'||url.hostname!=='www.gomzo.co'||url.search||!PUBLIC_PAGE.test(url.pathname))return null;
 if(SESSION.test(request.headers.get('cookie')||'')||request.headers.has('authorization'))return null;
 const build=typeof __GOMZO_BUILD__==='string'?__GOMZO_BUILD__:'dev';
 return new Request(url.origin+url.pathname.replace(/\/$/,'')+'/?__edge='+build+'-'+data,{method:'GET'});
}
export function cacheableResponse(res:Response){
 return res.status===200&&!res.headers.has('Set-Cookie')&&(res.headers.get('content-type')||'').includes('text/html')&&!/private/i.test(res.headers.get('cache-control')||'');// the app sends no-store by default; the worker marks signed-in and private responses as "private"
}
