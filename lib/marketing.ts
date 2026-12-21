import {database} from './server';
import {platformJob} from './email/platform';
import {ensureUserRegistry} from './user-registry';
import {ensureTenancy} from './tenancy';

// First-booking offer email: sent once to every website user (Google sign-in), existing and new, unless they unsubscribed.
const CAMPAIGN='first20';
let ready=false;
export async function ensureMarketing(){if(ready)return;await database().prepare('CREATE TABLE IF NOT EXISTS marketing_contacts(email TEXT PRIMARY KEY,token TEXT NOT NULL UNIQUE,opted_out_at INTEGER,created_at INTEGER NOT NULL)').run();ready=true}
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
export function offerMessage(name:string,unsubscribe:string){
 const site='https://www.gomzo.co/',hi=name?`Hi ${name.split(' ')[0]},`:'Hi there,';
 const subject='20% OFF your first booking with GOMZO';
 const text=[hi,'Your next getaway deserves something special!','Enjoy 20% OFF on your first booking with GOMZO.','Discover beautiful homestays, premium villas and comfortable spaces at exceptional prices.','Book your first stay: '+site,'GOMZO','Stay a Little. Live a Lot.','Offer subject to applicable terms and conditions.','Unsubscribe: '+unsubscribe].join('\n\n');
 const html=`<!doctype html><html><body style="margin:0;background:#f4f1ea;font-family:Arial,Helvetica,sans-serif;color:#1d2420"><table role="presentation" width="100%" cellpadding="16" cellspacing="0" bgcolor="#f4f1ea" style="background:#f4f1ea;padding:24px 12px"><tr><td align="center"><table role="presentation" width="600" cellpadding="0" cellspacing="0" bgcolor="#ffffff" align="center" style="max-width:600px;width:100%;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td><a href="${site}"><img src="https://www.gomzo.co/brand/offer-first-booking.jpg" width="600" alt="GOMZO · 20% OFF on your first booking" style="display:block;width:100%;height:auto;border:0"></a></td></tr>
<tr><td style="padding:4px 4px 0;font-size:16px;line-height:1.6"><table role="presentation" width="100%" cellpadding="24" cellspacing="0"><tr><td style="font-size:16px;line-height:1.6">
<p style="margin:0 0 14px">${esc(hi)}</p>
<p style="margin:0 0 14px;font-size:20px;font-weight:bold;color:#263f33">Your next getaway deserves something special!</p>
<p style="margin:0 0 14px">Enjoy <b style="color:#dd643f">20% OFF</b> on your first booking with GOMZO.</p>
<p style="margin:0 0 22px">Discover beautiful homestays, premium villas and comfortable spaces at exceptional prices.</p>
<p style="margin:0 0 26px"><a href="${site}" style="display:inline-block;background:#dd643f;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:30px">Book your first stay →</a></p>
<p style="margin:0;font-weight:bold;color:#263f33">GOMZO</p><p style="margin:2px 0 0;color:#6e746f">Stay a Little. Live a Lot.</p></td></tr></table></td></tr>
<tr><td style="padding:0 4px 4px"><table role="presentation" width="100%" cellpadding="24" cellspacing="0"><tr><td style="font-size:12px;line-height:1.5;color:#8a918b">Offer subject to applicable terms and conditions.<br>You’re getting this because you signed in at gomzo.co. <a href="${unsubscribe}" style="color:#8a918b">Unsubscribe</a></td></tr></table></td></tr>
</table></td></tr></table></body></html>`;
 return {subject,text,html};
}
// Idempotent: each address gets this campaign once (platform_emails id is unique per address).
export async function queueFirstBookingOffer(){
 await ensureUserRegistry();await ensureTenancy();await ensureMarketing();const db=database(),now=Date.now();
 const users=await db.prepare(`SELECT u.email,u.name FROM platform_users u LEFT JOIN marketing_contacts m ON m.email=u.email WHERE m.opted_out_at IS NULL AND NOT EXISTS(SELECT 1 FROM platform_emails e WHERE e.id='offer-${CAMPAIGN}-'||u.email) LIMIT 50`).all<{email:string;name:string}>();
 for(const u of users.results){
  await db.prepare('INSERT OR IGNORE INTO marketing_contacts(email,token,created_at) VALUES(?,?,?)').bind(u.email,crypto.randomUUID().replace(/-/g,''),now).run();
  const c=await db.prepare('SELECT token FROM marketing_contacts WHERE email=?').bind(u.email).first<{token:string}>();
  await platformJob(u.email,offerMessage(u.name||'','https://www.gomzo.co/api/unsubscribe?t='+c!.token),`offer-${CAMPAIGN}-${u.email}`).run();
 }
}
export async function unsubscribe(token:string){await ensureMarketing();if(!/^[a-f0-9]{32}$/.test(token))return false;const r=await database().prepare('UPDATE marketing_contacts SET opted_out_at=COALESCE(opted_out_at,?) WHERE token=?').bind(Date.now(),token).run();
 await database().prepare(`UPDATE platform_emails SET attempts=5,last_error='Unsubscribed' WHERE sent_at IS NULL AND id LIKE 'offer-%' AND recipient=(SELECT email FROM marketing_contacts WHERE token=?)`).bind(token).run();return (r.meta?.changes||0)>0}
