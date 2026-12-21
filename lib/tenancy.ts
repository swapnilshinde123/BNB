import {config,database,identity} from './server';
export type HostAccess={role:'super_admin'|'company_admin'|'guest';email:string;companyId:string|null;companyName:string|null;propertyIds?:string[]};
let ready=false;
export async function ensureTenancy(){if(ready)return;const db=database();await db.batch([
 db.prepare('CREATE TABLE IF NOT EXISTS host_profiles(email TEXT PRIMARY KEY,name TEXT NOT NULL,updated_at INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS booking_resolutions(booking_id TEXT PRIMARY KEY,status TEXT NOT NULL,reason TEXT NOT NULL,actor_email TEXT NOT NULL,actor_role TEXT NOT NULL,created_at INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS host_companies(id TEXT PRIMARY KEY,name TEXT NOT NULL,name_key TEXT NOT NULL UNIQUE,created_at INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS host_members(email TEXT PRIMARY KEY,company_id TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,joined_at INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS host_invitations(id TEXT PRIMARY KEY,email TEXT NOT NULL,company_id TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,status TEXT NOT NULL,expires_at INTEGER NOT NULL,created_at INTEGER NOT NULL,accepted_at INTEGER)'),
 db.prepare('CREATE TABLE IF NOT EXISTS property_governance(property_id TEXT PRIMARY KEY,company_id TEXT NOT NULL,status TEXT NOT NULL,requested_active INTEGER NOT NULL,reason TEXT NOT NULL DEFAULT \'\',version INTEGER NOT NULL DEFAULT 1,submitted_at INTEGER NOT NULL,reviewed_at INTEGER,reviewed_by TEXT)'),
 db.prepare('CREATE TABLE IF NOT EXISTS payment_settings(company_id TEXT PRIMARY KEY,upi_id TEXT NOT NULL,payee_name TEXT NOT NULL,updated_at INTEGER NOT NULL,updated_by TEXT NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS property_contacts(property_id TEXT PRIMARY KEY,whatsapp TEXT NOT NULL,updated_at INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS property_links(property_id TEXT PRIMARY KEY,airbnb_url TEXT NOT NULL DEFAULT \'\',updated_at INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS host_contacts(company_id TEXT PRIMARY KEY,whatsapp TEXT NOT NULL,updated_at INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS booking_payments(booking_id TEXT PRIMARY KEY,utr TEXT NOT NULL,submitted_at INTEGER NOT NULL,submitted_by TEXT NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS booking_quotes(booking_id TEXT PRIMARY KEY,quote TEXT NOT NULL,created_at INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS booking_holds(booking_id TEXT PRIMARY KEY,expires_at INTEGER NOT NULL,created_at INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS property_locations(property_id TEXT PRIMARY KEY,city TEXT NOT NULL,state TEXT NOT NULL,updated_at INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS property_deletions(property_id TEXT PRIMARY KEY,deleted_by TEXT NOT NULL,deleted_at INTEGER NOT NULL)'),
 db.prepare('CREATE TABLE IF NOT EXISTS property_hosts(property_id TEXT NOT NULL,email TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,added_at INTEGER NOT NULL,added_by TEXT NOT NULL,PRIMARY KEY(property_id,email))'),
 db.prepare('CREATE TABLE IF NOT EXISTS platform_emails(id TEXT PRIMARY KEY,recipient TEXT NOT NULL,subject TEXT NOT NULL,payload TEXT NOT NULL,created_at INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,next_attempt_at INTEGER NOT NULL DEFAULT 0,lease_until INTEGER NOT NULL DEFAULT 0,lease TEXT,sent_at INTEGER,last_error TEXT)'),
 ]);for(const sql of ['ALTER TABLE host_profiles ADD COLUMN picture TEXT','ALTER TABLE host_profiles ADD COLUMN created_at INTEGER','ALTER TABLE host_invitations ADD COLUMN property_id TEXT','ALTER TABLE host_profiles ADD COLUMN name_locked INTEGER']){try{await db.prepare(sql).run()}catch{}}ready=true}
export async function hostAccess():Promise<HostAccess>{const u=await identity(),email=u?.email.toLowerCase()||'';if(email&&email===(config().ADMIN_EMAIL||'').toLowerCase()){await ensureTenancy();await saveHostProfile(email,u);return {role:'super_admin',email,companyId:null,companyName:null}}if(!email)return {role:'guest',email,companyId:null,companyName:null};const a=await accessForEmail(email);if(a.role!=='guest')await saveHostProfile(email,u);return a}
// Host rights for an email without a signed-in session (used by sync keys a signed-in host created).
export async function accessForEmail(email:string):Promise<HostAccess>{await ensureTenancy();if(email===(config().ADMIN_EMAIL||'').toLowerCase())return {role:'super_admin',email,companyId:null,companyName:null};const [row,extra]=await Promise.all([database().prepare('SELECT m.company_id,c.name FROM host_members m JOIN host_companies c ON c.id=m.company_id WHERE m.email=? AND m.active=1').bind(email).first<{company_id:string;name:string}>(),database().prepare('SELECT h.property_id FROM property_hosts h WHERE h.email=? AND h.active=1 AND NOT EXISTS(SELECT 1 FROM property_deletions d WHERE d.property_id=h.property_id)').bind(email).all<{property_id:string}>()]);const propertyIds=extra.results.map(r=>r.property_id);const host=!!row||propertyIds.length>0;return {role:host?'company_admin':'guest',email,companyId:row?.company_id||null,companyName:row?.name||null,propertyIds}}
// A property is visible to a host through their company, or through a co-host invitation for that one property.
export const hostsProperty=(a:HostAccess,p:{id:string;companyId?:string|null})=>a.role==='super_admin'||(!!a.companyId&&p.companyId===a.companyId)||!!a.propertyIds?.includes(p.id);
export async function canManageProperty(id:string,access?:HostAccess){const a=access||await hostAccess();if(a.role==='guest')return false;await ensureTenancy();if(await database().prepare('SELECT 1 FROM property_deletions WHERE property_id=?').bind(id).first())return false;if(a.role==='super_admin')return true;if(a.propertyIds?.includes(id))return true;return !!a.companyId&&!!await database().prepare('SELECT 1 FROM property_governance WHERE property_id=? AND company_id=?').bind(id,a.companyId).first()}
export async function canManageBooking(id:string){const a=await hostAccess();if(a.role==='super_admin')return true;if(a.role!=='company_admin')return false;const b=await database().prepare('SELECT b.property_id,g.company_id FROM bookings b LEFT JOIN property_governance g ON g.property_id=b.property_id WHERE b.id=?').bind(id).first<{property_id:string;company_id:string|null}>();return !!b&&((!!a.companyId&&b.company_id===a.companyId)||!!a.propertyIds?.includes(b.property_id))}
export function sameOrigin(req:Request){return req.headers.get('origin')===new URL(req.url).origin}
export async function tokenHash(token:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('')}

async function saveHostProfile(email:string,u:any){if(!u?.displayName)return;const picture=typeof u.picture==='string'?u.picture:null,now=Date.now();try{await database().prepare('INSERT INTO host_profiles(email,name,updated_at,picture,created_at) VALUES(?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET name=CASE WHEN COALESCE(host_profiles.name_locked,0)=1 THEN host_profiles.name ELSE excluded.name END,picture=COALESCE(excluded.picture,host_profiles.picture),updated_at=excluded.updated_at WHERE host_profiles.name<>excluded.name OR COALESCE(host_profiles.picture,\'\')<>COALESCE(excluded.picture,host_profiles.picture,\'\')').bind(email,String(u.displayName).slice(0,150),now,picture,now).run()}catch{}}
export type PublicHost={name:string;picture:string|null;since:number|null};
/** Public "Hosted by" details per company (key '' = homes managed directly by Gomzo's super admin). */
export async function publicHosts():Promise<Record<string,PublicHost>>{
 await ensureTenancy();const db=database(),out:Record<string,PublicHost>={};
 try{const rows=await db.prepare('SELECT m.company_id,MIN(m.joined_at) AS since,(SELECT p.name FROM host_members m2 LEFT JOIN host_profiles p ON p.email=m2.email WHERE m2.company_id=m.company_id AND m2.active=1 ORDER BY m2.joined_at LIMIT 1) AS name,(SELECT p.picture FROM host_members m2 LEFT JOIN host_profiles p ON p.email=m2.email WHERE m2.company_id=m.company_id AND m2.active=1 ORDER BY m2.joined_at LIMIT 1) AS picture,c.name AS company FROM host_members m JOIN host_companies c ON c.id=m.company_id WHERE m.active=1 GROUP BY m.company_id').all<{company_id:string;since:number;name:string|null;picture:string|null;company:string}>();
  for(const r of rows.results)out[r.company_id]={name:(r.name||r.company||'Your host').split(' ')[0],picture:r.picture||null,since:r.since||null}}catch{}
 try{const admin=(config().ADMIN_EMAIL||'').toLowerCase();const p=admin?await db.prepare('SELECT name,picture,created_at FROM host_profiles WHERE email=?').bind(admin).first<{name:string;picture:string|null;created_at:number|null}>():null;const first=await db.prepare('SELECT MIN(created_at) AS t FROM bookings').first<{t:number|null}>();
  out['']={name:(p?.name||'Gomzo').split(' ')[0],picture:p?.picture||null,since:Math.min(...[first?.t,p?.created_at].filter((x):x is number=>typeof x==='number'&&x>0))||null}}catch{out['']={name:'Gomzo',picture:null,since:null}}
 if(out['']&&!Number.isFinite(out[''].since as number))out[''].since=null;
 return out;
}

/** Digits for wa.me: Indian 10-digit numbers get the 91 country code. */
export function waNumber(v:unknown){const d=typeof v==='string'?v.replace(/\D/g,''):'';if(d.length===10)return '91'+d;if(d.length===11&&d.startsWith('0'))return '91'+d.slice(1);return d.length>=11&&d.length<=15?d:''}
/** WhatsApp of the host who manages each home: the number they saved, else the one from their host request, else Gomzo's. */
export async function hostWhatsapps(propertyIds:string[]){
 await ensureTenancy();const db=database(),out:Record<string,string>={},fallback=waNumber(config().OWNER_WHATSAPP||'');
 for(const id of [...new Set(propertyIds)]){let n='';try{const g=await db.prepare('SELECT company_id FROM property_governance WHERE property_id=?').bind(id).first<{company_id:string}>();const own=await db.prepare('SELECT whatsapp FROM property_contacts WHERE property_id=?').bind(id).first<{whatsapp:string}>();n=waNumber(own?.whatsapp);if(n){out[id]=n;continue}const company=g?.company_id||'platform';const c=await db.prepare('SELECT whatsapp FROM host_contacts WHERE company_id=?').bind(company).first<{whatsapp:string}>();n=waNumber(c?.whatsapp);if(!n&&g?.company_id){const r=await db.prepare("SELECT r.whatsapp FROM host_members m JOIN host_requests r ON lower(r.email)=lower(m.email) WHERE m.company_id=? AND m.active=1 ORDER BY r.created_at DESC LIMIT 1").bind(g.company_id).first<{whatsapp:string}>().catch(()=>null);n=waNumber(r?.whatsapp)}}catch{}out[id]=n||fallback}
 return out;
}

// Airbnb listing links: https on an airbnb.* host with /rooms/<id> or /h/<slug>; returned as a clean canonical link.
export function airbnbUrl(v:unknown){if(typeof v!=='string'||!v.trim())return '';try{const u=new URL(v.trim());if(u.protocol!=='https:'||!/^(www\.)?airbnb\.(com|co\.in|co\.uk|ca|com\.au|de|fr|es|it|ae|sg)$/.test(u.hostname))return null;const m=u.pathname.match(/^\/(rooms\/\d{3,25}|h\/[a-z0-9-]{2,80})\/?$/i);return m?'https://www.airbnb.co.in/'+m[1]:null}catch{return null}}
export async function airbnbLinks(){await ensureTenancy();const db=database(),out:Record<string,string>={};
 const cal=await db.prepare("SELECT property_id,import_url FROM channel_calendars WHERE platform='airbnb'").all<{property_id:string;import_url:string}>().catch(()=>({results:[] as {property_id:string;import_url:string}[]}));
 for(const r of cal.results){const m=r.import_url.match(/airbnb\.[a-z.]+\/calendar\/ical\/(\d{3,25})/);if(m)out[r.property_id]='https://www.airbnb.co.in/rooms/'+m[1]}
 const own=await db.prepare("SELECT property_id,airbnb_url FROM property_links WHERE airbnb_url<>''").all<{property_id:string;airbnb_url:string}>().catch(()=>({results:[] as {property_id:string;airbnb_url:string}[]}));
 for(const r of own.results)out[r.property_id]=r.airbnb_url;return out}
