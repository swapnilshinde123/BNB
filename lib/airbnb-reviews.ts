import {database} from './server';

// Reviews a home has on Airbnb, read from its public Airbnb listing page every few days.
// The listing page carries its data as JSON inside <script> tags; this walks that JSON for review-shaped
// objects (a comment, a reviewer, a rating) and for the listing's overall rating and review count, so small
// changes in Airbnb's page layout don't break it. New reviews are added; ones already saved are kept.

export const SYNC_EVERY_MS=2*86400_000;// every alternate day
export type AirbnbReview={extId:string;name:string;rating:number;text:string;month:string;createdAt:string};
export type AirbnbPage={rating:number|null;count:number|null;reviews:AirbnbReview[]};

/** The Airbnb room id from a listing link or an Airbnb calendar (iCal) link. */
export function airbnbRoomId(url:string){
 const m=String(url||'').match(/airbnb\.[a-z.]+\/(?:rooms(?:\/plus)?|calendar\/ical|h)\/(\d{5,25})/i);
 return m?m[1]:'';
}
export const roomUrl=(id:string)=>`https://www.airbnb.co.in/rooms/${id}`;

const clean=(s:string)=>s.replace(/<br\s*\/?>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
const monthOf=(iso:string)=>{const t=Date.parse(iso);return Number.isFinite(t)?new Date(t).toLocaleDateString('en-IN',{month:'long',year:'numeric',timeZone:'Asia/Kolkata'}):''};

function asReview(o:any):AirbnbReview|null{
 if(!o||typeof o!=='object')return null;
 const text=typeof o.comments==='string'?o.comments:typeof o.comment==='string'?o.comment:null;
 const who=o.reviewer||o.author;
 if(!text||!who||typeof who!=='object')return null;
 const rating=Number(o.rating??o.reviewRating??o.starRating);
 const name=String(who.firstName||who.smartName||who.name||'').trim();
 if(!name||!(rating>=1&&rating<=5))return null;
 const createdAt=String(o.createdAt||o.created_at||'');
 const extId=String(o.id||o.reviewId||'')||`${name}|${createdAt}|${text.slice(0,40)}`;
 const month=typeof o.localizedDate==='string'&&/\d{4}/.test(o.localizedDate)?o.localizedDate:monthOf(createdAt)||String(o.localizedDate||'');
 const body=clean(text);if(body.length<2)return null;
 return {extId:extId.slice(0,120),name:name.slice(0,60),rating:Math.round(rating),text:body.slice(0,2000),month:month.slice(0,40),createdAt};
}

/** Every review, plus the overall rating and count, found in an Airbnb listing page. */
export function parseAirbnbPage(html:string):AirbnbPage{
 const reviews=new Map<string,AirbnbReview>();let rating:number|null=null,count:number|null=null;
 const blocks=[...html.matchAll(/<script\b[^>]*type="application\/(?:json|ld\+json)"[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
 const seen=new Set<any>();
 const walk=(v:any,depth:number)=>{
  if(!v||typeof v!=='object'||depth>60||seen.has(v))return;seen.add(v);
  if(Array.isArray(v)){for(const x of v)walk(x,depth+1);return}
  const r=asReview(v);if(r&&!reviews.has(r.extId))reviews.set(r.extId,r);
  for(const k of ['overallRating','guestSatisfactionOverall','ratingValue','avgRating'])if(rating===null&&typeof v[k]==='number'&&v[k]>0&&v[k]<=5)rating=v[k];
  for(const k of ['overallCount','reviewsCount','visibleReviewCount','reviewCount','ratingCount'])if(count===null&&Number.isInteger(Number(v[k]))&&Number(v[k])>0)count=Number(v[k]);
  for(const key of Object.keys(v))walk(v[key],depth+1);
 };
 for(const b of blocks){try{walk(JSON.parse(b.trim()),0)}catch{}}
 // Airbnb sometimes formats the rating as text ("4.95").
 if(rating===null){const m=html.match(/"(?:overallRating|guestSatisfactionOverall)"\s*:\s*"?(\d(?:\.\d+)?)"?/);if(m)rating=Number(m[1])}
 return {rating,count,reviews:[...reviews.values()]};
}

let ready=false;
export async function ensureTables(){
 if(ready)return;const db=database();
 await db.prepare('CREATE TABLE IF NOT EXISTS external_reviews(id INTEGER PRIMARY KEY AUTOINCREMENT,property_id TEXT NOT NULL,source TEXT NOT NULL,name TEXT NOT NULL,rating INTEGER NOT NULL,text TEXT NOT NULL,month TEXT NOT NULL,sort INTEGER NOT NULL DEFAULT 0,imported_at INTEGER NOT NULL)').run();
 for(const sql of ['ALTER TABLE external_reviews ADD COLUMN ext_id TEXT','ALTER TABLE external_reviews ADD COLUMN created TEXT']){try{await db.prepare(sql).run()}catch{}}
 await db.batch([
  db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS external_reviews_ext ON external_reviews(property_id,source,ext_id)'),
  db.prepare('CREATE TABLE IF NOT EXISTS airbnb_review_sync(property_id TEXT PRIMARY KEY,room_id TEXT NOT NULL,rating REAL,count INTEGER,checked_at INTEGER NOT NULL,ok_at INTEGER,status INTEGER,found INTEGER NOT NULL DEFAULT 0,added INTEGER NOT NULL DEFAULT 0,error TEXT)'),
 ]);
 ready=true;
}

/** Homes with an Airbnb listing: from the host's Airbnb link, else from their Airbnb calendar link. */
async function listedHomes(){
 const db=database();
 const links=(await db.prepare("SELECT property_id,airbnb_url FROM property_links WHERE airbnb_url<>''").all<{property_id:string;airbnb_url:string}>().catch(()=>({results:[]}))).results;
 const cals=(await db.prepare("SELECT property_id,import_url FROM channel_calendars WHERE platform='airbnb'").all<{property_id:string;import_url:string}>().catch(()=>({results:[]}))).results;
 const out=new Map<string,string>();
 for(const c of cals){const id=airbnbRoomId(c.import_url);if(id)out.set(c.property_id,id)}
 for(const l of links){const id=airbnbRoomId(l.airbnb_url);if(id)out.set(l.property_id,id)}
 return out;
}

type Fetcher=typeof fetch;
export async function syncAirbnbReviews(propertyId:string,roomId:string,f:Fetcher=fetch,now=Date.now()){
 await ensureTables();const db=database();
 const before=await db.prepare('SELECT count FROM airbnb_review_sync WHERE property_id=? AND room_id=?').bind(propertyId,roomId).first<{count:number|null}>().catch(()=>null);
 let status=0,page:AirbnbPage|null=null,error='';
 try{
  const r=await f(roomUrl(roomId),{headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36','Accept':'text/html,application/xhtml+xml','Accept-Language':'en-IN,en;q=0.9'},redirect:'follow',signal:AbortSignal.timeout(20000)});
  status=r.status;
  if(!r.ok)error=`Airbnb answered ${r.status}`;else page=parseAirbnbPage(await r.text());
  if(page&&!page.reviews.length&&page.count===null)error='No reviews found on the Airbnb page (blocked, or the listing has none yet).';
 }catch(e){error=e instanceof Error?e.message.slice(0,200):'Could not reach Airbnb.'}
 let added=0;
 if(page&&page.reviews.length){
  // The first successful sync replaces reviews that were typed in by hand, so nothing shows twice.
  const had=await db.prepare("SELECT COUNT(*) AS n FROM external_reviews WHERE property_id=? AND source='airbnb' AND ext_id IS NOT NULL").bind(propertyId).first<{n:number}>();
  const stmts=[...(had?.n?[]:[db.prepare("DELETE FROM external_reviews WHERE property_id=? AND source='airbnb' AND ext_id IS NULL").bind(propertyId)])];
  for(const r of page.reviews)stmts.push(db.prepare("INSERT INTO external_reviews(property_id,source,name,rating,text,month,sort,imported_at,ext_id,created) VALUES(?,?,?,?,?,?,0,?,?,?) ON CONFLICT(property_id,source,ext_id) DO UPDATE SET name=excluded.name,rating=excluded.rating,text=excluded.text,month=excluded.month").bind(propertyId,'airbnb',r.name,r.rating,r.text,r.month,now,r.extId,r.createdAt||null));
  const before=(await db.prepare("SELECT COUNT(*) AS n FROM external_reviews WHERE property_id=? AND source='airbnb' AND ext_id IS NOT NULL").bind(propertyId).first<{n:number}>())?.n||0;
  await db.batch(stmts);
  const after=(await db.prepare("SELECT COUNT(*) AS n FROM external_reviews WHERE property_id=? AND source='airbnb' AND ext_id IS NOT NULL").bind(propertyId).first<{n:number}>())?.n||0;
  added=after-before;
 }
 const ok=!!page&&(page.reviews.length>0||page.count!==null);
 await db.prepare('INSERT INTO airbnb_review_sync(property_id,room_id,rating,count,checked_at,ok_at,status,found,added,error) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(property_id) DO UPDATE SET room_id=excluded.room_id,rating=COALESCE(excluded.rating,airbnb_review_sync.rating),count=COALESCE(excluded.count,airbnb_review_sync.count),checked_at=excluded.checked_at,ok_at=COALESCE(excluded.ok_at,airbnb_review_sync.ok_at),status=excluded.status,found=excluded.found,added=excluded.added,error=excluded.error')
  .bind(propertyId,roomId,page?.rating??null,page?.count??null,now,ok?now:null,status,page?.reviews.length||0,added,ok?null:(error||'No reviews found.')).run();
 // Airbnb shows more reviews than last time: tell the host and Gomzo.
 const newOnes=before?.count!=null&&page?.count!=null?page.count-before.count:0;
 if(newOnes>0)await tellNewReviews(propertyId,roomId,newOnes,page!.count!,page!.rating).catch(e=>console.error('New review alert failed',e));
 return {ok,status,found:page?.reviews.length||0,added,rating:page?.rating??null,count:page?.count??null,error,newOnes};
}

async function tellNewReviews(propertyId:string,roomId:string,n:number,count:number,rating:number|null){
 const [{findProperty},{propertyRecipients,platformJob,platformMessage,isGomzoHome},{pushTo,bookingAlertRecipients},{config}]=await Promise.all([import('./property-data'),import('./email/platform'),import('./push'),import('./server')]);
 const home=await findProperty(propertyId,true);if(!home)return;
 const title=`${n} new Airbnb review${n>1?'s':''} · ${home.name}`;
 const text=`Airbnb now shows ${count} review${count>1?'s':''}${rating?` (${rating.toFixed(2).replace(/0$/,'')}★)`:''} for this home. The rating on Gomzo is updated. Open the Airbnb reviews to read the new one${n>1?'s':''}.`;
 const details={Home:home.name,'Airbnb reviews':`https://www.airbnb.co.in/rooms/${roomId}/reviews`,'Total on Airbnb':String(count)};
 const admin=isGomzoHome(home.companyId)?(config().CONTACT_EMAIL||config().ADMIN_EMAIL||'').trim():'';
 const to=[...new Set([...(await propertyRecipients(home.id,home.companyId)),...(admin?[admin]:[])])];
 if(to.length)await database().batch(to.map(email=>platformJob(email,platformMessage(title,text,details,'/host?section=properties'),`airbnb-reviews-${propertyId}-${count}-${email}`)));
 try{await pushTo(await bookingAlertRecipients(home.id),{title:'⭐ '+title,body:text,url:`https://www.airbnb.co.in/rooms/${roomId}/reviews`,tag:'airbnb-reviews-'+propertyId})}catch{}
}

/** After a host saves an Airbnb link: fetch the home's Airbnb rating right away (unless it was checked in the last hour). */
export async function syncAirbnbNow(propertyId:string,link:string){
 const room=airbnbRoomId(link);if(!room)return null;await ensureTables();
 const last=await database().prepare('SELECT room_id,checked_at FROM airbnb_review_sync WHERE property_id=?').bind(propertyId).first<{room_id:string;checked_at:number}>();
 if(last&&last.room_id===room&&Date.now()-last.checked_at<3600_000)return null;
 return syncAirbnbReviews(propertyId,room);
}

/** Cron: refresh each Airbnb-listed home's reviews every 2½ days (a few homes per run, so Airbnb sees little traffic). */
export async function syncDueAirbnbReviews(now=Date.now(),limit=2){
 await ensureTables();const homes=await listedHomes();if(!homes.size)return 0;
 const last=new Map((await database().prepare('SELECT property_id,room_id,checked_at FROM airbnb_review_sync').all<{property_id:string;room_id:string;checked_at:number}>()).results.map(r=>[r.property_id,r]));
 const due=[...homes].filter(([pid,room])=>{const l=last.get(pid);return !l||l.room_id!==room||now-l.checked_at>=SYNC_EVERY_MS}).slice(0,limit);
 for(const [pid,room] of due)await syncAirbnbReviews(pid,room,fetch,now).catch(e=>console.error('Airbnb review sync failed',pid,e));
 return due.length;
}

/** Airbnb's own rating and review count for a home, when the last sync found them. */
export async function airbnbSummary(propertyId:string){
 try{await ensureTables();return await database().prepare('SELECT rating,count,ok_at FROM airbnb_review_sync WHERE property_id=?').bind(propertyId).first<{rating:number|null;count:number|null;ok_at:number|null}>()}catch{return null}
}
export async function airbnbSummaries(){
 try{await ensureTables();const r=await database().prepare('SELECT property_id,rating,count FROM airbnb_review_sync WHERE rating IS NOT NULL AND count IS NOT NULL').all<{property_id:string;rating:number;count:number}>();return Object.fromEntries(r.results.map(x=>[x.property_id,x]))}catch{return {} as Record<string,{property_id:string;rating:number;count:number}>}
}
