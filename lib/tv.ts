// Gomzo TV: a welcome screen for the TV in each home (guest name, stay dates, Wi-Fi QR, house rules, checkout steps, weather, host contact).
// Ported from the HostScreen app onto D1. Stays come from Gomzo bookings and synced Airbnb/other calendar reservations.
import {database} from './server';
import {findProperty} from './property-data';
import {photoUrl} from './photo-url';
import {cityOf} from './location';

import {COLOR_SETS,LAYOUTS,DEFAULT_SETTINGS,TZ,type TvSettings,type ScreenPayload,type Weather} from './tv-themes';
export {COLOR_SETS,LAYOUTS,DEFAULT_SETTINGS,TZ};export type {TvSettings,ScreenPayload,Weather};

let ready=false;
export async function ensureTv(){if(ready)return;const db=database();await db.batch([
 db.prepare('CREATE TABLE IF NOT EXISTS tv_settings(property_id TEXT PRIMARY KEY,settings_json TEXT NOT NULL,updated_at INTEGER NOT NULL,updated_by TEXT NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS tv_devices(id TEXT PRIMARY KEY,property_id TEXT NOT NULL,name TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,last_seen_at INTEGER,user_agent TEXT,created_at INTEGER NOT NULL,created_by TEXT NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS tv_pairings(id TEXT PRIMARY KEY,code TEXT NOT NULL UNIQUE,poll_hash TEXT NOT NULL UNIQUE,expires_at INTEGER NOT NULL,claimed_at INTEGER,device_token TEXT,device_id TEXT,created_at INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS tv_guest_names(property_id TEXT NOT NULL,check_in TEXT NOT NULL,name TEXT NOT NULL,updated_at INTEGER NOT NULL,PRIMARY KEY(property_id,check_in))'),
 // Guest first names read from the host's own Airbnb confirmation emails, keyed by Airbnb confirmation code.
 db.prepare('CREATE TABLE IF NOT EXISTS airbnb_guest_names(code TEXT PRIMARY KEY,name TEXT NOT NULL,email TEXT NOT NULL,check_in TEXT,updated_at INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS tv_sync_keys(email TEXT PRIMARY KEY,key_hash TEXT NOT NULL UNIQUE,created_at INTEGER NOT NULL,last_used_at INTEGER,last_count INTEGER NOT NULL DEFAULT 0)'),
]);ready=true}

export async function sha256(v:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('')}
export function randomToken(){const b=new Uint8Array(32);crypto.getRandomValues(b);return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')}
// No 0/O/1/I so codes are easy to read off a TV across the room.
export function pairingCode(){const a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',b=new Uint8Array(6);crypto.getRandomValues(b);return Array.from(b,x=>a[x%a.length]).join('')}

const clean=(v:unknown,max:number)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,max):'';
const list=(v:unknown,max:number)=>Array.isArray(v)?v.map(x=>clean(x,140)).filter(Boolean).slice(0,max):[];
const hhmm=(v:unknown,d:string)=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?v:d;
export function normalizeSettings(input:any):TvSettings{const s=input||{};return {
 tagline:clean(s.tagline,120),wifiSsid:clean(s.wifiSsid,64),wifiPassword:typeof s.wifiPassword==='string'?s.wifiPassword.slice(0,64):'',wifiSecurity:['WPA','WEP','nopass'].includes(s.wifiSecurity)?s.wifiSecurity:'WPA',
 hostName:clean(s.hostName,60),hostWhatsapp:clean(s.hostWhatsapp,20),quietHours:clean(s.quietHours,40),houseRules:list(s.houseRules,8),checkoutSteps:list(s.checkoutSteps,8),
 checkInTime:hhmm(s.checkInTime,DEFAULT_SETTINGS.checkInTime),checkOutTime:hhmm(s.checkOutTime,DEFAULT_SETTINGS.checkOutTime),
 colorSet:COLOR_SETS.some(c=>c.id===s.colorSet)?s.colorSet:'navy',layout:LAYOUTS.some(l=>l.id===s.layout)?s.layout:'showcase',showWeather:s.showWeather!==false}}
export async function tvSettings(propertyId:string):Promise<TvSettings>{await ensureTv();const r=await database().prepare('SELECT settings_json FROM tv_settings WHERE property_id=?').bind(propertyId).first<{settings_json:string}>();if(!r)return {...DEFAULT_SETTINGS};try{return normalizeSettings(JSON.parse(r.settings_json))}catch{return {...DEFAULT_SETTINGS}}}

function esc(v:string){return v.replace(/([\\;,:"])/g,'\\$1')}
export const wifiQrPayload=(ssid:string,password:string,sec:string)=>`WIFI:T:${sec==='nopass'?'nopass':sec};S:${esc(ssid)};${sec==='nopass'?'':`P:${esc(password)};`};`;
export const localDate=(at=new Date())=>new Intl.DateTimeFormat('en-CA',{timeZone:TZ,year:'numeric',month:'2-digit',day:'2-digit'}).format(at);
const localTime=(at=new Date())=>new Intl.DateTimeFormat('en-GB',{timeZone:TZ,hour:'2-digit',minute:'2-digit',hour12:false}).format(at);

export type Stay={checkIn:string;checkOut:string;guestName:string|null;source:string;blocked?:boolean;reference?:string};
const AIRBNB_CODE=/^HM[A-Z0-9]{8}$/;
// Every stay the host can see: Gomzo bookings, calendar reservations, and dates the other platform marks
// "Not available" (often a booking made elsewhere). A blocked range only counts as a guest stay once it has a name.
async function stays(propertyId:string,from:string):Promise<Stay[]>{
 const db=database();const out:Stay[]=[];
 const own=await db.prepare("SELECT name,check_in,check_out,source FROM bookings WHERE property_id=? AND status='confirmed' AND check_out>=? ORDER BY check_in").bind(propertyId,from).all<{name:string;check_in:string;check_out:string;source:string}>();
 for(const b of own.results)out.push({checkIn:b.check_in,checkOut:b.check_out,guestName:b.name||null,source:b.source==='admin'?'Direct':'Gomzo'});
 try{const ext=await db.prepare("SELECT e.platform,e.start_date,e.end_date,e.kind,e.reference,n.name,n.check_in FROM channel_events e LEFT JOIN airbnb_guest_names n ON e.reference<>'' AND n.code=e.reference WHERE e.property_id=? AND e.kind IN ('reservation','blocked') AND e.end_date>=? ORDER BY e.start_date").bind(propertyId,from).all<{platform:string;start_date:string;end_date:string;kind:string;reference:string;name:string|null;check_in:string|null}>();
  for(const e of ext.results)out.push({checkIn:e.start_date,checkOut:e.end_date,guestName:e.name&&(!e.check_in||e.check_in===e.start_date)?e.name:null,source:e.platform,blocked:e.kind==='blocked',reference:e.reference||undefined})}catch{}
 const names=await db.prepare('SELECT check_in,name FROM tv_guest_names WHERE property_id=?').bind(propertyId).all<{check_in:string;name:string}>();
 const named=new Map(names.results.map(n=>[n.check_in,n.name]));
 // A name the host typed always wins over one read from email.
 const list=out.map(s=>({...s,guestName:named.get(s.checkIn)||s.guestName})).sort((a,b)=>a.checkIn.localeCompare(b.checkIn));
 // Drop a blocked range that just mirrors a real stay on the same dates.
 return list.filter(s=>!s.blocked||!list.some(o=>!o.blocked&&o.checkIn<s.checkOut&&o.checkOut>s.checkIn));
}
const guestStays=(list:Stay[])=>list.filter(s=>!s.blocked||!!s.guestName);
// Saves first names that a host's sync script read from their Airbnb confirmation emails.
export async function saveAirbnbNames(email:string,guests:unknown,canManage:(propertyId:string)=>Promise<boolean>){
 await ensureTv();const db=database();let saved=0,matched=0;
 const list=Array.isArray(guests)?guests.slice(0,200):[];
 for(const g of list){
  const code=typeof g?.code==='string'?g.code.trim().toUpperCase():'';
  const name=typeof g?.name==='string'?g.name.normalize('NFC').trim().split(/\s+/)[0].replace(/[^\p{L}'.-]/gu,'').slice(0,30):'';
  const checkIn=typeof g?.checkIn==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(g.checkIn)?g.checkIn:null;
  if(!AIRBNB_CODE.test(code)||name.length<2)continue;
  const ev=await db.prepare("SELECT property_id FROM channel_events WHERE reference=? LIMIT 1").bind(code).first<{property_id:string}>();
  if(ev){if(!await canManage(ev.property_id))continue;matched++}
  const r=await db.prepare('INSERT INTO airbnb_guest_names(code,name,email,check_in,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(code) DO UPDATE SET name=excluded.name,check_in=excluded.check_in,updated_at=excluded.updated_at WHERE airbnb_guest_names.email=excluded.email').bind(code,name.charAt(0).toUpperCase()+name.slice(1),email,checkIn,Date.now()).run();
  if(r.meta.changes)saved++;
 }
 return {received:list.length,saved,matched};
}
// A checkout day still belongs to the departing guest until checkout time; the arriving guest takes over after.
export function pickStay(list:Stay[],today:string,now:string,checkOutTime:string){
 const c=list.filter(s=>s.checkIn<=today&&s.checkOut>=today);
 const arriving=c.find(s=>s.checkIn===today),staying=c.find(s=>s.checkIn<today&&s.checkOut>today),departing=c.find(s=>s.checkOut===today);
 return staying??(departing&&now<checkOutTime?departing:arriving)??null;
}

const weatherCache=new Map<string,{at:number;data:Weather|null}>();
async function weather(lat:number,lon:number):Promise<Weather|null>{
 const key=lat.toFixed(2)+','+lon.toFixed(2),hit=weatherCache.get(key);if(hit&&Date.now()-hit.at<(hit.data?30:5)*60000)return hit.data;
 try{const r=await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat.toFixed(4)}&lon=${lon.toFixed(4)}`,{headers:{'User-Agent':'Gomzo/1.0 (https://www.gomzo.co; customer@gomzo.co)'},signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error();
  const ts=((await r.json()) as any).properties.timeseries as any[];const byDay=new Map<string,{t:number[];s:string[]}>();
  for(const t of ts){const d=localDate(new Date(t.time)),e=byDay.get(d)||{t:[],s:[]};e.t.push(t.data.instant.details.air_temperature);const s=t.data.next_6_hours?.summary.symbol_code||t.data.next_1_hours?.summary.symbol_code;if(s)e.s.push(s);byDay.set(d,e)}
  const days=[...byDay.entries()].slice(0,3).map(([date,e])=>({date,min:Math.round(Math.min(...e.t)),max:Math.round(Math.max(...e.t)),symbol:e.s[Math.floor(e.s.length/2)]||'cloudy'}));
  const data={now:{temp:Math.round(ts[0].data.instant.details.air_temperature),symbol:ts[0].data.next_1_hours?.summary.symbol_code||days[0]?.symbol||'cloudy'},days};weatherCache.set(key,{at:Date.now(),data});return data}
 catch{weatherCache.set(key,{at:Date.now(),data:hit?.data||null});return hit?.data||null}
}

export async function buildScreen(propertyId:string,override?:TvSettings):Promise<ScreenPayload|null>{
 const p=await findProperty(propertyId,true,true);if(!p)return null;await ensureTv();
 const s=override||await tvSettings(propertyId);const today=localDate();
 let whatsapp=s.hostWhatsapp;if(!whatsapp){try{const c=await database().prepare('SELECT whatsapp FROM property_contacts WHERE property_id=?').bind(propertyId).first<{whatsapp:string}>();whatsapp=c?.whatsapp||''}catch{}}
 const all=guestStays(await stays(propertyId,today)),cur=pickStay(all,today,localTime(),s.checkOutTime),next=all.find(x=>x.checkIn>today)||null;
 const photos=(p.photos?.length?p.photos:[p.image]).slice(0,4).map((_,i)=>{const u=photoUrl(p,i,1920);return u.startsWith('/photos/')?u+(u.includes('?')?'&':'?')+'hd=1':u});// Full HD for TVs
 const lat=Number(p.lat),lng=Number(p.lng);
 return {
  property:{id:p.id,name:p.name,type:p.type,tag:p.tag,tagline:s.tagline,address:[p.area,cityOf(p)].filter(Boolean).join(', '),checkInTime:s.checkInTime,checkOutTime:s.checkOutTime,timezone:TZ,hostName:s.hostName,hostWhatsapp:whatsapp,maxGuests:p.guests||null,quietHours:s.quietHours,houseRules:s.houseRules,amenities:(p.amenities||[]).slice(0,8),checkoutSteps:s.checkoutSteps,colorSet:s.colorSet,layout:s.layout,photoUrls:photos},
  wifi:s.wifiSsid?{ssid:s.wifiSsid,password:s.wifiSecurity==='nopass'?'':s.wifiPassword,qr:wifiQrPayload(s.wifiSsid,s.wifiPassword,s.wifiSecurity)}:null,
  stay:cur?{guestName:cur.guestName,checkIn:cur.checkIn,checkOut:cur.checkOut,isCheckoutDay:cur.checkOut===today,source:cur.source}:null,
  nextStay:next?{checkIn:next.checkIn}:null,
  weather:s.showWeather&&Number.isFinite(lat)&&Number.isFinite(lng)&&(lat||lng)?await weather(lat,lng):null,
  serverTime:new Date().toISOString(),
  // Exact colours for the native Android TV app, which can't read CSS.
  theme:(({bg,panel,text,muted,accent})=>({bg,panel,text,muted,accent}))(COLOR_SETS.find(c=>c.id===s.colorSet)||COLOR_SETS[0]),
 };
}
export async function upcomingStays(propertyId:string){await ensureTv();return (await stays(propertyId,localDate())).slice(0,12)}

export async function deviceFromRequest(req:Request){const h=req.headers.get('authorization');return deviceFromToken(h?.startsWith('Bearer ')?h.slice(7).trim():'',req)}
export async function deviceFromToken(token:string,req:Request){
 if(!/^[a-f0-9]{64}$/.test(token))return null;await ensureTv();
 const db=database(),d=await db.prepare('SELECT id,property_id,name,last_seen_at FROM tv_devices WHERE token_hash=?').bind(await sha256(token)).first<{id:string;property_id:string;name:string;last_seen_at:number|null}>();if(!d)return null;
 if(!d.last_seen_at||Date.now()-d.last_seen_at>60000)await db.prepare('UPDATE tv_devices SET last_seen_at=?,user_agent=? WHERE id=?').bind(Date.now(),(req.headers.get('user-agent')||'').slice(0,200),d.id).run();
 return d;
}
