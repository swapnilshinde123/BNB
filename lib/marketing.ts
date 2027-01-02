import {escapeHtml} from './email/templates';
import {database} from './server';
import {platformJob} from './email/platform';
import {ensureUserRegistry} from './user-registry';
import {ensureTenancy} from './tenancy';

// First-booking offer email: sent once to every website user (Google sign-in), existing and new, unless they unsubscribed.
const CAMPAIGN='first20';
let ready=false;
export async function ensureMarketing(){if(ready)return;await database().prepare('CREATE TABLE IF NOT EXISTS marketing_contacts(email TEXT PRIMARY KEY,token TEXT NOT NULL UNIQUE,opted_out_at INTEGER,created_at INTEGER NOT NULL)').run();ready=true}
const esc=(s:string)=>escapeHtml(s);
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
// Christmas greeting for every website user. Email-safe tables, inline styles, no images needed except the logo.
export function christmasMessage(name:string,unsubscribe:string){
 const site='https://www.gomzo.co/?utm_source=email&utm_campaign=christmas2026',first=name?name.trim().split(/\s+/)[0]:'',hi=first?`Dear ${first},`:'Hello there,';
 const subject=(first?first+', ':'')+'Merry Christmas from all of us at Gomzo 🎄';
 const text=[hi,'Merry Christmas!','From our homes in Pune to yours, thank you for being part of Gomzo this year. Every stay, every review and every message made 2026 special for our hosts and for us.','May your holidays be warm, slow and full of the people you love.','Planning a winter break or a New Year getaway? Our homes are ready: '+site,'With love,','Team Gomzo','Stay a Little. Live a Lot.','Unsubscribe: '+unsubscribe].join('\n\n');
 const serif="Georgia,'Times New Roman',serif",sans='Arial,Helvetica,sans-serif';
 const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Merry Christmas from Gomzo</title></head>
<body style="margin:0;padding:0;background:#f4efe6">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">Thank you for a wonderful 2026. Warm wishes from every Gomzo home.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4efe6"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
<tr><td align="center" style="padding:0 0 18px"><a href="${site}"><img src="https://www.gomzo.co/brand/gomzo-email-logo.png" width="150" alt="Gomzo" style="display:block;width:150px;height:auto;border:0"></a></td></tr>
<tr><td style="background:#1f3d30;border-radius:22px 22px 0 0;padding:44px 32px 40px;text-align:center">
 <p style="margin:0 0 14px;font-family:${sans};font-size:14px;letter-spacing:10px;color:#e8c46a">✦ ✧ ✦</p>
 <p style="margin:0;font-family:${sans};font-size:12px;letter-spacing:4px;text-transform:uppercase;color:#cfe0d4">Season’s greetings</p>
 <h1 style="margin:12px 0 0;font-family:${serif};font-size:46px;line-height:1.08;font-weight:normal;color:#ffffff">Merry Christmas</h1>
 <p style="margin:16px auto 0;max-width:400px;font-family:${sans};font-size:16px;line-height:1.6;color:#dce8df">From our homes in Pune to yours, with warmth, fairy lights and a little extra chai.</p>
 <p style="margin:26px 0 0;font-size:30px;line-height:1">🎄</p>
</td></tr>
<tr><td style="background:#dd643f;height:6px;line-height:6px;font-size:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 22px 22px;padding:36px 36px 34px;font-family:${sans};color:#26332b">
 <p style="margin:0 0 16px;font-size:17px;line-height:1.6">${esc(hi)}</p>
 <p style="margin:0 0 16px;font-size:16px;line-height:1.7">Thank you for being part of Gomzo this year. Every stay, every review and every kind message made 2026 special, for our hosts and for us.</p>
 <p style="margin:0 0 26px;font-size:16px;line-height:1.7">May your holidays be warm, slow and full of the people you love.</p>
 <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f1e7;border-radius:16px"><tr><td style="padding:22px 24px">
  <p style="margin:0 0 6px;font-family:${serif};font-size:21px;color:#1f3d30">A winter break, or a New Year getaway?</p>
  <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#55615a">Cosy homestays and villas across Pune are ready for slow mornings and long evenings.</p>
  <a href="${site}" style="display:inline-block;background:#1f3d30;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:14px 26px;border-radius:30px">Find your stay →</a>
 </td></tr></table>
 <p style="margin:30px 0 2px;font-size:16px;line-height:1.6">With love,</p>
 <p style="margin:0;font-family:${serif};font-size:20px;color:#1f3d30">Team Gomzo</p>
 <p style="margin:4px 0 0;font-size:13px;color:#8a918b">Stay a Little. Live a Lot.</p>
</td></tr>
<tr><td align="center" style="padding:22px 20px 0;font-family:${sans};font-size:12px;line-height:1.6;color:#8a918b">You’re getting this because you signed in at gomzo.co.<br><a href="https://www.instagram.com/gomzo.co/" style="color:#55615a">Instagram</a> · <a href="https://www.gomzo.co/" style="color:#55615a">gomzo.co</a> · <a href="${unsubscribe}" style="color:#55615a">Unsubscribe</a></td></tr>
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
 await database().prepare(`UPDATE platform_emails SET attempts=5,last_error='Unsubscribed' WHERE sent_at IS NULL AND (id LIKE 'offer-%' OR id LIKE 'xmas2026-%' OR id LIKE 'newyear2027-%') AND recipient=(SELECT email FROM marketing_contacts WHERE token=?)`).bind(token).run();return (r.meta?.changes||0)>0}

// Christmas 2026 greeting: once per website user who has not unsubscribed, only until the end of the year.
export async function queueChristmasGreeting(){
 if(Date.now()>Date.UTC(2026,11,31,18,30))return;
 await ensureUserRegistry();await ensureTenancy();await ensureMarketing();const db=database(),now=Date.now();
 const users=await db.prepare(`SELECT u.email,u.name FROM platform_users u LEFT JOIN marketing_contacts m ON m.email=u.email WHERE m.opted_out_at IS NULL AND NOT EXISTS(SELECT 1 FROM platform_emails e WHERE e.id='xmas2026-'||u.email) LIMIT 50`).all<{email:string;name:string}>();
 for(const u of users.results){
  await db.prepare('INSERT OR IGNORE INTO marketing_contacts(email,token,created_at) VALUES(?,?,?)').bind(u.email,crypto.randomUUID().replace(/-/g,''),now).run();
  const c=await db.prepare('SELECT token FROM marketing_contacts WHERE email=?').bind(u.email).first<{token:string}>();
  await platformJob(u.email,christmasMessage(u.name||'','https://www.gomzo.co/api/unsubscribe?t='+c!.token) as any,'xmas2026-'+u.email).run();
 }
}

// New Year 2027 greeting: same look as the Christmas card, once per website user who has not unsubscribed.
export function newYearMessage(name:string,unsubscribe:string){
 const site='https://www.gomzo.co/?utm_source=email&utm_campaign=newyear2027',first=name?name.trim().split(/\s+/)[0]:'',hi=first?`Dear ${first},`:'Hello there,';
 const subject=(first?first+', ':'')+'Happy New Year from Gomzo ✨';
 const text=[hi,'Happy New Year 2027!','Thank you for being part of Gomzo in 2026. Every stay, every review and every kind message helped our hosts and us grow.','We wish you a year full of good health, happy journeys and many slow mornings in places you love.','Planning your first trip of 2027? Find your stay: '+site,'With love,','Team Gomzo','Stay a Little. Live a Lot.','Unsubscribe: '+unsubscribe].join('\n\n');
 const serif="Georgia,'Times New Roman',serif",sans='Arial,Helvetica,sans-serif';
 const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Happy New Year from Gomzo</title></head>
<body style="margin:0;padding:0;background:#f4efe6">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">Thank you for 2026. Warm wishes for a happy 2027 from every Gomzo home.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4efe6"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
<tr><td style="background:#1f3d30;border-radius:22px 22px 0 0;line-height:0;font-size:0"><a href="${site}"><img src="https://www.gomzo.co/brand/newyear-2027.jpg" width="600" alt="Happy New Year 2027 from Gomzo. New journeys. New memories." style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:22px 22px 0 0"></a></td></tr>
<tr><td style="background:#dd643f;height:6px;line-height:6px;font-size:0">&nbsp;</td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 22px 22px;padding:36px 36px 34px;font-family:${sans};color:#26332b">
 <p style="margin:0 0 16px;font-size:17px;line-height:1.6">${esc(hi)}</p>
 <p style="margin:0 0 16px;font-size:16px;line-height:1.7">Thank you for being part of Gomzo in 2026. Every stay, every review and every kind message helped our hosts and us grow.</p>
 <p style="margin:0 0 26px;font-size:16px;line-height:1.7">We wish you a year full of good health, happy journeys and many slow mornings in places you love.</p>
 <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f1e7;border-radius:16px"><tr><td style="padding:22px 24px">
  <p style="margin:0 0 6px;font-family:${serif};font-size:21px;color:#1f3d30">Your first trip of 2027?</p>
  <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#55615a">Homestays and villas across Pune are ready for a fresh start.</p>
  <a href="${site}" style="display:inline-block;background:#1f3d30;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:14px 26px;border-radius:30px">Find your stay →</a>
 </td></tr></table>
 <p style="margin:30px 0 2px;font-size:16px;line-height:1.6">With love,</p>
 <p style="margin:0;font-family:${serif};font-size:20px;color:#1f3d30">Team Gomzo</p>
 <p style="margin:4px 0 0;font-size:13px;color:#8a918b">Stay a Little. Live a Lot.</p>
</td></tr>
<tr><td align="center" style="padding:22px 20px 0;font-family:${sans};font-size:12px;line-height:1.6;color:#8a918b">You’re getting this because you signed in at gomzo.co.<br><a href="https://www.instagram.com/gomzo.co/" style="color:#55615a">Instagram</a> · <a href="https://www.gomzo.co/" style="color:#55615a">gomzo.co</a> · <a href="${unsubscribe}" style="color:#55615a">Unsubscribe</a></td></tr>
</table></td></tr></table></body></html>`;
 return {subject,text,html};
}
export async function queueNewYearGreeting(){
 // Only on 1–3 January 2027 (India time).
 if(Date.now()>Date.UTC(2027,0,3,18,30))return;
 await ensureUserRegistry();await ensureTenancy();await ensureMarketing();const db=database(),now=Date.now();
 const users=await db.prepare(`SELECT u.email,u.name FROM platform_users u LEFT JOIN marketing_contacts m ON m.email=u.email WHERE m.opted_out_at IS NULL AND NOT EXISTS(SELECT 1 FROM platform_emails e WHERE e.id='newyear2027-'||u.email) LIMIT 50`).all<{email:string;name:string}>();
 for(const u of users.results){
  await db.prepare('INSERT OR IGNORE INTO marketing_contacts(email,token,created_at) VALUES(?,?,?)').bind(u.email,crypto.randomUUID().replace(/-/g,''),now).run();
  const c=await db.prepare('SELECT token FROM marketing_contacts WHERE email=?').bind(u.email).first<{token:string}>();
  await platformJob(u.email,newYearMessage(u.name||'','https://www.gomzo.co/api/unsubscribe?t='+c!.token) as any,'newyear2027-'+u.email).run();
 }
}
