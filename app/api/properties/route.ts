import {couponsOf,liveOffers,offerText as couponText} from '@/lib/coupons';
import {indiaToday} from '@/lib/date-pricing';
import {airbnbSummaries,syncAirbnbNow} from '@/lib/airbnb-reviews';
import {hostAccess,ensureTenancy,canManageProperty,hostsProperty,sameOrigin,publicHosts,waNumber,airbnbUrl,airbnbLinks,type PublicHost} from '@/lib/tenancy';
import {geocodeHome,isDefaultPin} from '@/lib/geocode';
import {platformJob,platformMessage,companyRecipients,propertyRecipients} from '@/lib/email/platform';
import {config} from '@/lib/server';
import {identity,isAdmin,database,json} from '@/lib/server';
import {Property} from '@/lib/properties';
import {allProperties,fromPropertyRow,forgetProperties} from '@/lib/property-data';
import {withPhotoLinks} from '@/lib/photo-url';
import {reviewSummaries} from '@/lib/reviews';

type PropertyInput={airbnb?:unknown;id?:unknown;name?:unknown;area?:unknown;city?:unknown;state?:unknown;address?:unknown;type?:unknown;guests?:unknown;beds?:unknown;baths?:unknown;price?:unknown;tag?:unknown;category?:unknown;description?:unknown;lat?:unknown;lng?:unknown;amenities?:unknown;photos?:unknown;active?:unknown;cleaningFee?:unknown;whatsapp?:unknown};
type Row={id:string;name:string;area:string;address:string;type:string;guests:number;beds:number;baths:number;price:number;rating:string;reviews:number;tag:string;category:string;image:string;lat:string;lng:string;description:string;amenities_json:string;photos_json:string;cleaning_fee:number;active:number};
const categories=['Design-led','Work-friendly','Family friendly','City views'];

function validate(input:PropertyInput){
 if(airbnbUrl(input.airbnb)===null)return 'That Airbnb link doesn’t look right. Paste your listing link, like https://www.airbnb.co.in/rooms/12345678.';
 if(typeof input.whatsapp!=='string'||!waNumber(input.whatsapp))return 'Add your WhatsApp number so guests can message you, for example +91 98765 43210.';
 const {name,area,address,type,guests,beds,baths,price,tag,category,description,lat,lng}=input;
 if(typeof name!=='string'||name.trim().length<3||name.length>90||typeof area!=='string'||area.trim().length<2||area.length>80||typeof address!=='string'||address.trim().length<5||address.length>240)return 'Add the home name, area / neighbourhood and full address.';
 if(typeof input.city!=='string'||input.city.trim().length<2||input.city.length>60||typeof input.state!=='string'||input.state.trim().length<2||input.state.length>60)return 'Add the city and state of the home.';
 if(typeof type!=='string'||type.trim().length<2||type.length>30||!Number.isInteger(guests)||Number(guests)<1||Number(guests)>20||!Number.isInteger(beds)||Number(beds)<0||Number(beds)>20||!Number.isInteger(baths)||Number(baths)<1||Number(baths)>20)return 'Check the home type, guest capacity, bedrooms and bathrooms.';
 if(!Number.isInteger(price)||Number(price)<500||Number(price)>300000||!Number.isInteger(input.cleaningFee??500)||Number(input.cleaningFee??500)<0||Number(input.cleaningFee??500)>50000)return 'Enter valid nightly and cleaning rates.';
 if(typeof tag!=='string'||tag.trim().length<2||tag.length>45||typeof category!=='string'||!categories.includes(category)||typeof description!=='string'||description.trim().length<20||description.length>2000)return 'Add a category, short highlight and a description of at least 20 characters.';
 if(typeof lat!=='number'||!Number.isFinite(lat)||lat< -90||lat>90||typeof lng!=='number'||!Number.isFinite(lng)||lng< -180||lng>180)return 'Set a valid map location.';
 if(Array.isArray(input.amenities))input.amenities=[...new Set(input.amenities.filter(x=>typeof x==='string').map(x=>(x as string).trim().slice(0,60)).filter(x=>x.length>=2))].slice(0,40);
 if(!Array.isArray(input.amenities)||!input.amenities.length)return 'Add at least one amenity, like Wi-Fi.';
 if(!Array.isArray(input.photos)||input.photos.length<1||input.photos.length>10||input.photos.reduce((n:number,x:unknown)=>n+(typeof x==='string'?x.length:0),0)>1800000||input.photos.some(x=>typeof x!=='string'||x.length>210000||!(x.startsWith('https://')||/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(x))))return 'Add 1 to 10 photos. Uploaded photos are compressed before saving.';
 if(input.active!==undefined&&typeof input.active!=='boolean')return 'Invalid listing visibility.';
 return null;
}

// A pin left on the default city centre is placed from the address instead.
async function autoPin(input:PropertyInput){if(!isDefaultPin(input.lat,input.lng)||typeof input.address!=='string'||!input.address.trim())return;const hit=await geocodeHome(input.address.trim(),typeof input.area==='string'?input.area.trim():'',typeof input.city==='string'&&input.city.trim()?input.city.trim():'Pune').catch(()=>null);if(hit){input.lat=Number(hit.lat.toFixed(6));input.lng=Number(hit.lng.toFixed(6))}}
function normalize(input:PropertyInput,id:string,previous?:Property){
 const photos=input.photos as string[],amenities=(input.amenities as string[]).map(x=>x.trim()).filter(Boolean);
 const image=photos[0];
 const extraPhotos=photos.slice(1);
 return {id,name:(input.name as string).trim(),area:(input.area as string).trim(),address:(input.address as string).trim(),type:(input.type as string).trim(),guests:Number(input.guests),beds:Number(input.beds),baths:Number(input.baths),price:Number(input.price),rating:previous?.managed?previous.rating:'New',reviews:previous?.managed?previous.reviews:0,tag:(input.tag as string).trim(),category:input.category as string,image,lat:String(input.lat),lng:String(input.lng),description:(input.description as string).trim(),amenities_json:JSON.stringify(amenities),photos_json:JSON.stringify(extraPhotos),cleaning_fee:Number(input.cleaningFee??previous?.cleaningFee??500),active:input.active===undefined?(previous?.active===false?0:1):input.active?1:0};
}

function linkStatement(id:string,input:PropertyInput){return database().prepare('INSERT INTO property_links(property_id,airbnb_url,updated_at) VALUES(?,?,?) ON CONFLICT(property_id) DO UPDATE SET airbnb_url=excluded.airbnb_url,updated_at=excluded.updated_at').bind(id,airbnbUrl(input.airbnb)||'',Date.now())}
function contactStatement(id:string,input:PropertyInput){return database().prepare('INSERT INTO property_contacts(property_id,whatsapp,updated_at) VALUES(?,?,?) ON CONFLICT(property_id) DO UPDATE SET whatsapp=excluded.whatsapp,updated_at=excluded.updated_at').bind(id,String(input.whatsapp).trim(),Date.now())}
function locationStatement(id:string,input:PropertyInput){const clean=(v:unknown)=>String(v).trim().replace(/\s+/g,' ');return database().prepare('INSERT INTO property_locations(property_id,city,state,updated_at) VALUES(?,?,?,?) ON CONFLICT(property_id) DO UPDATE SET city=excluded.city,state=excluded.state,updated_at=excluded.updated_at').bind(id,clean(input.city),clean(input.state),Date.now())}

async function saveProperty(data:ReturnType<typeof normalize>,extra:D1PreparedStatement[]=[]){
 const db=database(),now=new Date().toISOString();
 await db.batch([db.prepare(`INSERT INTO properties(id,name,area,address,type,guests,beds,baths,price,rating,reviews,tag,category,image,lat,lng,description,amenities_json,photos_json,cleaning_fee,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,area=excluded.area,address=excluded.address,type=excluded.type,guests=excluded.guests,beds=excluded.beds,baths=excluded.baths,price=excluded.price,tag=excluded.tag,category=excluded.category,image=excluded.image,lat=excluded.lat,lng=excluded.lng,description=excluded.description,amenities_json=excluded.amenities_json,photos_json=excluded.photos_json,cleaning_fee=excluded.cleaning_fee,active=excluded.active,updated_at=excluded.updated_at`).bind(data.id,data.name,data.area,data.address,data.type,data.guests,data.beds,data.baths,data.price,data.rating,data.reviews,data.tag,data.category,data.image,data.lat,data.lng,data.description,data.amenities_json,data.photos_json,data.cleaning_fee,data.active,now,now),...extra]);
 forgetProperties();
 const row=await db.prepare('SELECT * FROM properties WHERE id=?').bind(data.id).first<Row>();
 return row?fromPropertyRow(row):null;
}

export async function GET(req:Request){
 const wantAdmin=new URL(req.url).searchParams.get('admin')==='1';
 const onlyId=new URL(req.url).searchParams.get('id');
 const user=await identity(),access=await hostAccess(),admin=wantAdmin&&access.role!=='guest';
 if(wantAdmin&&!admin)return json({error:'Host access required.'},403);
 // Independent database reads run together instead of one after another.
 const [all,pastHomes,hosts,summaries,contacts,links,offerData,ext]=await Promise.all([
  allProperties(true,false,admin&&!!onlyId),
  user&&!admin?database().prepare('SELECT DISTINCT property_id FROM bookings WHERE user_id=? OR lower(email)=lower(?)').bind(user.userId,user.email).all<{property_id:string}>():null,
  admin?({} as Record<string,PublicHost>):publicHosts().catch(()=>({} as Record<string,PublicHost>)),
  admin?({} as Record<string,{count:number;average:number}>):reviewSummaries().catch(()=>({} as Record<string,{count:number;average:number}>)),
  (async()=>{const contacts:Record<string,string>={};if(admin){const rows=await database().prepare('SELECT property_id,whatsapp FROM property_contacts').all<{property_id:string;whatsapp:string}>().catch(()=>({results:[]as {property_id:string;whatsapp:string}[]}));for(const r of rows.results)contacts[r.property_id]=r.whatsapp} return contacts})(),
  airbnbLinks().catch(()=>({} as Record<string,string>)),
  (async()=>{const offers:Record<string,number>={},offerText:Record<string,{title?:string;message?:string}>={},homeOffers:Record<string,unknown[]>={};try{const r=await database().prepare('SELECT property_id,plan_json FROM property_rate_plans').all<{property_id:string;plan_json:string}>();const today=indiaToday();for(const row of r.results){try{const live=liveOffers(couponsOf(JSON.parse(row.plan_json),today),today);homeOffers[row.property_id]=live.map(c=>({id:c.id,kind:c.kind,name:c.name,percent:c.percent,start:c.start,end:c.end,...couponText(c)}));const first=live.find(c=>c.kind==='first'&&c.start<=today);offers[row.property_id]=first?.percent||0;if(first)offerText[row.property_id]=couponText(first)}catch{}}}catch{} return {offers,offerText,homeOffers}})(),
  (async()=>{const ext:Record<string,{count:number;sum:number}>={};if(!admin){try{const r=await database().prepare('SELECT property_id,COUNT(*) c,SUM(rating) s FROM external_reviews WHERE rating BETWEEN 1 AND 5 GROUP BY property_id').all<{property_id:string;c:number;s:number}>();for(const row of r.results)ext[row.property_id]={count:row.c,sum:row.s}}catch{}try{for(const [pid,v] of Object.entries(await airbnbSummaries()))ext[pid]={count:v.count,sum:v.rating*v.count}}catch{}} return ext})()
 ]);
 const {offers,offerText,homeOffers}=offerData;
 const bookedIds=new Set(pastHomes?.results.map(row=>row.property_id)||[]);
 if(!admin&&bookedIds.size){const allWithArchived=await allProperties(true,true);const known=new Set(all.map(p=>p.id));for(const p of allWithArchived)if(bookedIds.has(p.id)&&!known.has(p.id))all.push(p)}
 const visible=admin?(access.role==='super_admin'?all:all.filter(p=>hostsProperty(access,p))).filter(p=>!onlyId||p.id===onlyId):all.filter(p=>p.active!==false||bookedIds.has(p.id));
 const payload=visible.map(p=>{if(admin)return {...(onlyId?p:withPhotoLinks(p)),whatsapp:contacts[p.id]||'',airbnb:links[p.id]||''};const {address,companyId,companyName,reviewStatus,reviewReason,reviewVersion,requestedActive,...publicProperty}=withPhotoLinks(p);const g=(summaries as any)[p.id],x=ext[p.id],n=(g?.count||0)+(x?.count||0),avg=n?((g?g.average*g.count:0)+(x?x.sum:0))/n:0;return {...publicProperty,...(n?{rating:avg.toFixed(2).replace(/0$/,''),reviews:n}:{}),host:hosts[companyId||'']||null,offerPercent:offers[p.id]??0,offers:homeOffers[p.id]||[],...(offerText[p.id]?{offerTitle:offerText[p.id].title,offerMessage:offerText[p.id].message}:{}),...(links[p.id]?{airbnb:links[p.id]}:{})}});
 // Optional cursor pages: ?limit=n&cursor=<last id seen>. Without limit the full list keeps its old shape.
 const q=new URL(req.url).searchParams,limit=Math.min(50,Math.max(1,Number(q.get('limit'))||0));
 if(!admin&&q.has('limit')){const cursor=q.get('cursor');const from=cursor?payload.findIndex((x:any)=>x.id===cursor)+1:0;const items=payload.slice(from,from+limit);return json({items,nextCursor:from+limit<payload.length?items[items.length-1]?.id??null:null})}
 return json(payload);
}

export async function POST(req:Request){
 const user=await identity();if(!user)return json({error:'Sign in required.'},401);const access=await hostAccess();if(access.role==='guest')return json({error:'Host access required.'},403);if(!sameOrigin(req))return json({error:'Open the host dashboard.'},403);await ensureTenancy();
 if(access.role!=='super_admin'&&!access.companyId)return json({error:'You co-host specific homes. Ask the home’s owner or Gomzo to add a new home.'},403);
 let input:PropertyInput;try{input=await req.json() as PropertyInput}catch{return json({error:'Invalid property details.'},400)}
 const issue=validate(input);if(issue)return json({error:issue},400);
 await autoPin(input);
 const id='home-'+crypto.randomUUID().slice(0,12),data=normalize(input,id);
 const extra=[...await submission(data,access),locationStatement(id,input),contactStatement(id,input),linkStatement(id,input)];try{const saved=await saveProperty(data,extra);await syncAirbnbNow(id,airbnbUrl(input.airbnb)||'').catch(()=>null);return json({property:saved},201)}catch{return json({error:'Could not save this home. Try fewer or smaller photos.'},413)}
}

export async function PATCH(req:Request){
 const user=await identity();if(!user)return json({error:'Sign in required.'},401);const access=await hostAccess();if(access.role==='guest')return json({error:'Host access required.'},403);if(!sameOrigin(req))return json({error:'Open the host dashboard.'},403);await ensureTenancy();
 let input:PropertyInput;try{input=await req.json() as PropertyInput}catch{return json({error:'Invalid property details.'},400)}
 if(typeof input.id!=='string')return json({error:'Choose a home to update.'},400);
 if(!await canManageProperty(input.id,access))return json({error:'Home not found.'},404);
 const previous=(await allProperties(true,false,true)).find(p=>p.id===input.id);if(!previous)return json({error:'Home not found.'},404);
 const issue=validate(input);if(issue)return json({error:issue},400);
 await autoPin(input);
 const data=normalize(input,input.id,previous),extra=[...await submission(data,access),locationStatement(input.id,input),contactStatement(input.id,input),linkStatement(input.id,input)];try{const saved=await saveProperty(data,extra);await syncAirbnbNow(input.id,airbnbUrl(input.airbnb)||'').catch(()=>null);return json({property:saved})}catch{return json({error:'Could not save this home. Try fewer or smaller photos.'},413)}
}

export async function DELETE(req:Request){
 const user=await identity();if(!user)return json({error:'Sign in required.'},401);const access=await hostAccess();if(access.role==='guest')return json({error:'Host access required.'},403);if(!sameOrigin(req))return json({error:'Open the host dashboard.'},403);await ensureTenancy();
 let input:{id?:unknown};try{input=await req.json() as {id?:unknown}}catch{return json({error:'Choose a property to remove.'},400)}
 if(typeof input.id!=='string'||input.id.length>100)return json({error:'Choose a valid property.'},400);
 if(!await canManageProperty(input.id,access))return json({error:'Property not found or already removed.'},404);
 if(access.role!=='super_admin'&&!(await database().prepare('SELECT 1 FROM property_governance WHERE property_id=? AND company_id=?').bind(input.id,access.companyId).first()))return json({error:'Only the home’s owner can remove it. Co-hosts can edit it.'},403);
 const db=database(),hasBookings=!!await db.prepare('SELECT 1 FROM bookings WHERE property_id=? LIMIT 1').bind(input.id).first();
 await db.batch([
  db.prepare('INSERT OR IGNORE INTO property_deletions(property_id,deleted_by,deleted_at) VALUES(?,?,?)').bind(input.id,access.email,Date.now()),
  db.prepare('UPDATE properties SET active=0,updated_at=? WHERE id=?').bind(new Date().toISOString(),input.id),
  db.prepare('DELETE FROM blocked_dates WHERE property_id=?').bind(input.id),
  db.prepare('DELETE FROM property_rate_plans WHERE property_id=?').bind(input.id),
 ]);
 forgetProperties();
 return json({ok:true,hasBookingHistory:hasBookings});
}

async function submission(data:ReturnType<typeof normalize>,access:Awaited<ReturnType<typeof hostAccess>>){if(access.role==='super_admin')return [];const requested=data.active;data.active=0;const db=database();const row=await db.prepare('SELECT version,company_id FROM property_governance WHERE property_id=?').bind(data.id).first<{version:number;company_id:string}>();const company=row?.company_id||access.companyId;if(!company)throw new Error('no-company');const version=(row?.version||0)+1;const detail={Home:data.name,Company:access.companyName||'',Area:data.area};const recipients=await propertyRecipients(data.id,company);return [db.prepare("INSERT INTO property_governance(property_id,company_id,status,requested_active,reason,version,submitted_at) VALUES(?,?,'pending',?,'',?,?) ON CONFLICT(property_id) DO UPDATE SET status='pending',requested_active=excluded.requested_active,reason='',version=property_governance.version+1,submitted_at=excluded.submitted_at,reviewed_at=NULL,reviewed_by=NULL").bind(data.id,company,requested,version,Date.now()),platformJob((config().CONTACT_EMAIL||config().ADMIN_EMAIL),platformMessage('Property approval requested','A partner submitted a home for your review. It remains hidden until approved.',detail,'/host?section=requests')),...recipients.map(email=>platformJob(email,platformMessage('Property submitted for review','Your property is waiting for super-admin approval. We’ll email you when it is reviewed.',detail,'/host?section=properties')))]}
