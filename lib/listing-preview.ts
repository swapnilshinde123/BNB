// Parses the public link-preview tags (title, Open Graph, meta description) of a listing page.
export type ListingPreview={name:string;description:string;image:string;city:string;state:string;type:string;beds:number|null;baths:number|null;guests:number|null;rating:string;platform:string};
const HOSTS:[RegExp,string][]=[[/(^|\.)airbnb\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/,'Airbnb'],[/(^|\.)abnb\.me$/,'Airbnb'],[/(^|\.)booking\.com$/,'Booking.com'],[/(^|\.)makemytrip\.com$/,'MakeMyTrip'],[/(^|\.)agoda\.com$/,'Agoda'],[/(^|\.)vrbo\.com$/,'Vrbo'],[/(^|\.)goibibo\.com$/,'Goibibo']];
export const listingPlatform=(host:string)=>HOSTS.find(([re])=>re.test(host.toLowerCase()))?.[1]||'';
export const listingHostAllowed=(host:string)=>!!listingPlatform(host);
const decode=(s:string)=>s.replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(Number(d))).replace(/&quot;/g,'"').replace(/&apos;|&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
function meta(html:string,key:string){
 for(const tag of html.match(/<meta\b[^>]*>/gi)||[]){const k=/(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];if(k?.toLowerCase()!==key)continue;const c=/content\s*=\s*"([^"]*)"/i.exec(tag)?.[1]??/content\s*=\s*'([^']*)'/i.exec(tag)?.[1];if(c)return decode(c)}
 return '';
}
const detailish=(s:string)=>/·/.test(s)&&/(bedroom|\bbeds?\b|\bbaths?\b|★|studio)/i.test(s);
export function parseListingPreview(html:string,url:string):ListingPreview{
 const title=decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]||''),ogTitle=meta(html,'og:title'),ogDesc=meta(html,'og:description'),desc=meta(html,'description')||meta(html,'twitter:description');
 let image=meta(html,'og:image')||meta(html,'twitter:image');try{image=image?new URL(image,url).toString():''}catch{image=''}
 const platform=listingPlatform(new URL(url).hostname);
 const details=[ogTitle,ogDesc,title,desc].find(detailish)||'';
 const num=(re:RegExp)=>{const m=re.exec(details);return m?Number(m[1]):null};
 const beds=/studio/i.test(details)?0:num(/(\d+)\s+bedrooms?/i),baths=num(/(\d+(?:\.\d)?)\s+(?:private\s+|shared\s+)?(?:half-)?baths?/i),guests=num(/(\d+)\s+guests?/i);
 const rating=/★\s*([0-5](?:\.\d{1,2})?)/.exec(details)?.[1]||'';
 const clean=(s:string)=>s.replace(/\s*[-|–]\s*(Airbnb|Booking\.com|MakeMyTrip|Agoda|Vrbo|Goibibo).*$/i,'').trim();
 const names=[ogTitle,ogDesc,title].filter(s=>s&&!detailish(s)).map(s=>clean(s).split(/\s+-\s+/)[0].replace(/,\s*[^,]*\s[–-]\s*Updated.*$/i,'').trim()).filter(s=>s.length>=3);
 const name=(names[0]||'').slice(0,90);
 const place=/\bin\s+([A-Z][A-Za-z .'-]+?)(?:,\s*([A-Z][A-Za-z .'-]+?))?(?:,\s*India)?(?:\s+-|\s*·|$)/.exec(title)||/\bin\s+([A-Z][A-Za-z .'-]+?)(?:\s*·|$)/.exec(details);
 const city=(place?.[1]||'').trim().replace(/\s+City$/i,''),state=(place?.[2]||'').trim();
 const strip=(s:string)=>{const t=s.replace(/^(?:[^·]{0,40}·\s*)+/,'').trim();return t.length>=20?t:s};
 const description=strip([desc,ogDesc].find(s=>s&&s.length>=20&&!detailish(s)&&clean(s)!==name)||'');
 const type=beds===0||/studio/i.test(details)?'Studio':beds&&beds<=4?beds+' BHK':beds&&beds>4?'Villa':'';
 return {name,description:description.slice(0,2000),image,city,state,type,beds:beds===0?1:beds,baths:baths===null?null:Math.max(1,Math.round(baths)),guests,rating,platform};
}

// Extra details from the same single page read: listing photos, amenities, guest capacity, full description, Pune area guess.
export type ListingExtras={photos:string[];amenities:string[];guests:number|null;description:string;area:string;reviews:number|null};
const AMENITY_MAP:[RegExp,string][]=[[/^wi-?fi/i,'Wi-Fi'],[/^(ac\b|air conditioning)/i,'Air conditioning'],[/^kitchen$/i,'Kitchen'],[/free .*parking/i,'Free parking'],[/workspace/i,'Workspace'],[/balcony/i,'Balcony'],[/^(hd)?tv\b/i,'TV'],[/^washing machine/i,'Washing machine'],[/security camera/i,'Security cameras (outside)'],[/pool/i,'Pool'],[/^(refrigerator|fridge)/i,'Fridge']];
export function parseListingExtras(html:string,url:string,areas:string[]=[]):ListingExtras{
 const id=/\/rooms\/(\d+)/.exec(url)?.[1]||'';
 // Airbnb listing photos come in several URL shapes: Hosting-<number>, Hosting-<base64 of "StaySupplyListing:<number>">,
 // prohost-api/Hosting-…, or a plain /im/pictures/<uuid>.jpg. Profile pictures and Airbnb's own icons are skipped.
 const page=html.replace(/\\u002F/gi,'/').replace(/\\\//g,'/');
 const ownHosting=(tag:string)=>{if(!id)return true;if(tag===id)return true;try{return atob(tag.replace(/[^A-Za-z0-9+/=]/g,'')).endsWith(':'+id)}catch{return false}};
 const photos=[...new Set([...page.matchAll(/https:\/\/a0\.muscache\.com\/im\/pictures\/[A-Za-z0-9_\-\/.=]+?\.(?:jpe?g|png|webp)/gi)].map(m=>m[0]).filter(u=>{
  if(/\/(user|airbnb-platform-assets|AirbnbPlatformAssets|mediaverse|search-bar-icons|pictures\/[a-z-]*icons?)\//i.test(u))return false;
  const h=/Hosting-([A-Za-z0-9=]+)\//.exec(u);return h?ownHosting(h[1]):true}).map(u=>u.split('?')[0]))].slice(0,40);
 const am:string[]=[];for(const m of html.matchAll(/"__typename":"AmenityItem","id":"[^"]*","available":(true|false),"title":"([^"]{1,60})"/g)){if(m[1]!=='true')continue;const raw=decodeJson(m[2]);const name=AMENITY_MAP.find(([re])=>re.test(raw))?.[1]||raw;if(!am.includes(name))am.push(name)}
 const cap=/"personCapacity":(\d{1,2})/.exec(html);
 const texts=[...html.matchAll(/"(?:localizedStringWithTranslationPreference|htmlText)":"((?:[^"\\]|\\.){40,6000})"/g)].map(m=>decodeJson(m[1])).filter(t=>!/^\d{1,2} \w{3} \d{4} ·/.test(t)&&!/cancel|refund|house rules|check-in after/i.test(t.slice(0,120)));
 const longest=texts.sort((a,b)=>b.length-a.length)[0]||'';
 const description=longest.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').replace(/\n{3,}/g,'\n\n').trim().slice(0,2000);
 const hay=description+' '+(/"subtitle":"([^"]+)"/.exec(html)?.[1]||'');
 const area=areas.find(a=>new RegExp('\\b'+a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i').test(hay))||'';
 const rc=/"reviewCount":(\d+)/.exec(html)||/"visibleReviewCount":"?(\d+)/.exec(html);
 return {photos,amenities:am.slice(0,30),guests:cap?Number(cap[1]):null,description,area,reviews:rc?Number(rc[1]):null};
}
function decodeJson(s:string){try{return JSON.parse('"'+s+'"') as string}catch{return s}}
