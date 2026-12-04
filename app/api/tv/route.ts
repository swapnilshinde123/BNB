import {database,json} from '@/lib/server';
import {canManageProperty,hostAccess,sameOrigin} from '@/lib/tenancy';
import {buildScreen,ensureTv,normalizeSettings,randomToken,sha256,tvSettings,upcomingStays} from '@/lib/tv';
// Host side of Gomzo TV: settings, live preview, pairing a TV by its code, and removing TVs.
async function guard(req:Request,id:unknown,write=false){const a=await hostAccess();if(a.role==='guest')return {error:json({error:'Host access required.'},403)};if(write&&!sameOrigin(req))return {error:json({error:'Open the host dashboard.'},403)};if(typeof id!=='string'||!id||!await canManageProperty(id,a))return {error:json({error:'Home not found.'},404)};return {a,id}}
export async function GET(req:Request){
 const g=await guard(req,new URL(req.url).searchParams.get('property'));if('error' in g)return g.error;await ensureTv();
 const [settings,devices,preview,stays]=await Promise.all([tvSettings(g.id),database().prepare('SELECT id,name,last_seen_at,created_at FROM tv_devices WHERE property_id=? ORDER BY created_at').bind(g.id).all(),buildScreen(g.id),upcomingStays(g.id)]);
 return json({settings,devices:devices.results,preview,stays});
}
export async function PUT(req:Request){
 let b:any;try{b=await req.json()}catch{return json({error:'Invalid settings.'},400)}
 const g=await guard(req,b?.property,true);if('error' in g)return g.error;await ensureTv();const db=database();
 if(b.guestName&&typeof b.guestName.checkIn==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(b.guestName.checkIn)){const name=typeof b.guestName.name==='string'?b.guestName.name.trim().slice(0,40):'';if(name)await db.prepare('INSERT INTO tv_guest_names(property_id,check_in,name,updated_at) VALUES(?,?,?,?) ON CONFLICT(property_id,check_in) DO UPDATE SET name=excluded.name,updated_at=excluded.updated_at').bind(g.id,b.guestName.checkIn,name,Date.now()).run();else await db.prepare('DELETE FROM tv_guest_names WHERE property_id=? AND check_in=?').bind(g.id,b.guestName.checkIn).run();return json({ok:true,stays:await upcomingStays(g.id),preview:await buildScreen(g.id)})}
 const s=normalizeSettings(b.settings);
 await db.prepare('INSERT INTO tv_settings(property_id,settings_json,updated_at,updated_by) VALUES(?,?,?,?) ON CONFLICT(property_id) DO UPDATE SET settings_json=excluded.settings_json,updated_at=excluded.updated_at,updated_by=excluded.updated_by').bind(g.id,JSON.stringify(s),Date.now(),g.a.email).run();
 return json({ok:true,settings:s,preview:await buildScreen(g.id)});
}
export async function POST(req:Request){
 let b:any;try{b=await req.json()}catch{return json({error:'Invalid request.'},400)}
 const g=await guard(req,b?.property,true);if('error' in g)return g.error;await ensureTv();const db=database();
 const code=typeof b.code==='string'?b.code.toUpperCase().replace(/[^A-Z0-9]/g,''):'';if(code.length!==6)return json({error:'Enter the 6-character code shown on the TV.'},400);
 const p=await db.prepare('SELECT id,expires_at,claimed_at FROM tv_pairings WHERE code=?').bind(code).first<{id:string;expires_at:number;claimed_at:number|null}>();
 if(!p||p.expires_at<Date.now()||p.claimed_at)return json({error:'That code has expired or was already used. Refresh the TV to get a new one.'},404);
 const name=typeof b.name==='string'&&b.name.trim()?b.name.trim().slice(0,40):'Living room TV',token=randomToken(),id=crypto.randomUUID(),now=Date.now();
 const r=await db.batch([db.prepare('UPDATE tv_pairings SET claimed_at=?,device_token=?,device_id=? WHERE id=? AND claimed_at IS NULL').bind(now,token,id,p.id),db.prepare('INSERT INTO tv_devices(id,property_id,name,token_hash,created_at,created_by) SELECT ?,?,?,?,?,? WHERE changes()>0').bind(id,g.id,name,await sha256(token),now,g.a.email)]);
 if(!r[0].meta.changes)return json({error:'That code was already used.'},409);
 return json({ok:true,device:{id,name,last_seen_at:null,created_at:now}},201);
}
export async function DELETE(req:Request){
 let b:any;try{b=await req.json()}catch{return json({error:'Invalid request.'},400)}
 const g=await guard(req,b?.property,true);if('error' in g)return g.error;await ensureTv();
 const r=await database().prepare('DELETE FROM tv_devices WHERE id=? AND property_id=?').bind(String(b.device||''),g.id).run();
 return r.meta.changes?json({ok:true}):json({error:'TV not found.'},404);
}
