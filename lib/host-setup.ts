import {ensureIds,idReady} from './guest-id';
import {database,config} from './server';
import {ensureTenancy,waNumber,type HostAccess} from './tenancy';
import {ensureChannels} from './channels';
import {allProperties} from './property-data';
import {paymentSettings,PLATFORM_COMPANY,validUpiId,validPayee} from './payments';
import {setupItems,SETUP_REMINDER_INTERVAL} from './host-setup-rules';
import {platformJob,platformMessage} from './email/platform';
export async function hostSetup(access:HostAccess){
 await ensureChannels();
 const company=access.role==='super_admin'?PLATFORM_COMPANY:access.companyId;
 if(access.role==='guest'||!company)return [];
 const db=database(),all=await allProperties(true),homes=access.role==='super_admin'?all.filter(p=>!p.companyId):all.filter(p=>p.companyId===company);
 const [contacts,links,feeds,contact,payment]=await Promise.all([
  db.prepare('SELECT property_id,whatsapp FROM property_contacts').all<{property_id:string;whatsapp:string}>(),
  db.prepare("SELECT property_id FROM property_links WHERE airbnb_url<>''").all<{property_id:string}>(),
  db.prepare('SELECT property_id,platform,last_synced_at,last_error FROM channel_calendars').all<{property_id:string;platform:string;last_synced_at:number|null;last_error:string|null}>(),
  db.prepare('SELECT whatsapp FROM host_contacts WHERE company_id=?').bind(company).first<{whatsapp:string}>(),paymentSettings(company)]);
 const globalWa=waNumber(contact?.whatsapp)||(company===PLATFORM_COMPANY?waNumber(config().OWNER_WHATSAPP):'');
 const items=setupItems(homes.map(p=>({...p,whatsapp:!!(waNumber(contacts.results.find(c=>c.property_id===p.id)?.whatsapp)||globalWa),linked:links.results.some(l=>l.property_id===p.id)})),!!payment&&validUpiId(payment.upiId)&&validPayee(payment.payeeName),feeds.results,access.role==='super_admin');
 if(access.role==='super_admin'){for(const p of all.filter(p=>p.companyId&&p.reviewStatus==='pending'))items.push({id:p.id+':approval',title:'Review property submission',detail:p.name+' · '+(p.companyName||'Partner host'),section:'requests',propertyId:p.id,actionable:true})}
 if(idReady()){await ensureIds();const pending=await db.prepare("SELECT COUNT(DISTINCT b.id) AS total FROM guest_ids i JOIN bookings b ON b.id=i.booking_id LEFT JOIN property_governance g ON g.property_id=b.property_id WHERE i.status='pending' AND i.purged_at IS NULL AND b.status IN ('pending','payment_pending','confirmed') AND b.check_out>=? AND (?=1 OR g.company_id=?)").bind(new Date().toISOString().slice(0,10),access.role==='super_admin'?1:0,company).first<{total:number}>();if(pending?.total)items.push({id:'guest-id-review',title:'Guest ID review pending',detail:pending.total+' booking'+(pending.total===1?' needs':'s need')+' secure ID review. Open Bookings to review the submissions.',section:'bookings',actionable:true})}
 return items;
}
export async function setupForEmail(email:string){
 const admin=(config().ADMIN_EMAIL||'').toLowerCase();
 if(email.toLowerCase()===admin)return hostSetup({role:'super_admin',email:admin,companyId:null,companyName:null});
 await ensureTenancy();const member=await database().prepare('SELECT company_id FROM host_members WHERE email=? AND active=1').bind(email.toLowerCase()).first<{company_id:string}>();
 return member?hostSetup({role:'company_admin',email,companyId:member.company_id,companyName:null}):[];
}
export function setupMessage(items:Awaited<ReturnType<typeof hostSetup>>){
 const upi=items.some(i=>i.actionable&&i.id==='payments');
 return platformMessage(upi?'Add your UPI ID to get paid on Gomzo':'Your host setup needs attention',upi?'Guests pay you directly by UPI after you approve a booking. Your UPI ID and payee name are not saved yet, so guests cannot pay you. Please add them, along with anything else pending below.':'Please finish the pending setup below. We send one combined reminder at most every 5 days while action is needed.',Object.fromEntries(items.filter(i=>i.actionable).slice(0,30).map((i,n)=>[(n+1)+'. '+i.title,i.detail])),upi?'/host?section=payments':'/host?section=dashboard');
}
export async function queueHostSetupReminders(){
 await ensureTenancy();const db=database(),now=Date.now();
 await db.prepare('CREATE TABLE IF NOT EXISTS host_setup_reminders(email TEXT PRIMARY KEY,last_queued_at INTEGER NOT NULL,last_checked_at INTEGER NOT NULL DEFAULT 0)').run();
 const admin=(config().ADMIN_EMAIL||'').toLowerCase();
 const rows=await db.prepare("SELECT email FROM (SELECT email FROM host_members WHERE active=1 UNION SELECT ? AS email) h WHERE email<>'' AND NOT EXISTS(SELECT 1 FROM host_setup_reminders r WHERE r.email=h.email AND r.last_queued_at>?) AND NOT EXISTS(SELECT 1 FROM platform_emails e WHERE e.recipient=h.email AND e.id LIKE 'host-setup-%' AND e.sent_at IS NULL AND e.attempts<5) ORDER BY COALESCE((SELECT last_checked_at FROM host_setup_reminders r WHERE r.email=h.email),0),email LIMIT 8").bind(admin,now-SETUP_REMINDER_INTERVAL).all<{email:string}>();
 for(const {email} of rows.results){
  const items=await setupForEmail(email);if(!items.some(i=>i.actionable)){await db.prepare('INSERT INTO host_setup_reminders(email,last_queued_at,last_checked_at) VALUES(?,0,?) ON CONFLICT(email) DO UPDATE SET last_checked_at=excluded.last_checked_at').bind(email,now).run();continue;}
  await db.batch([
   db.prepare('INSERT INTO host_setup_reminders(email,last_queued_at,last_checked_at) VALUES(?,?,?) ON CONFLICT(email) DO UPDATE SET last_queued_at=excluded.last_queued_at,last_checked_at=excluded.last_checked_at WHERE host_setup_reminders.last_queued_at<=?').bind(email,now,now,now-SETUP_REMINDER_INTERVAL),
   platformJob(email,setupMessage(items),'host-setup-'+crypto.randomUUID(),true)
  ]);
 }
}
