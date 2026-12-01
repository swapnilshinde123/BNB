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
