import {database,json} from '@/lib/server';
import {accessForEmail,canManageProperty} from '@/lib/tenancy';
import {ensureTv,saveAirbnbNames,sha256} from '@/lib/tv';
// Called by the small Google Apps Script a host runs in their own Gmail: it sends guest first names and
// Airbnb confirmation codes read from Airbnb's booking emails, so the TV can greet each guest by name.
export async function POST(req:Request){
 const h=req.headers.get('authorization')||'',key=h.startsWith('Bearer ')?h.slice(7).trim():'';
 if(!/^[a-f0-9]{64}$/.test(key))return json({error:'Sync key required.'},401);
 await ensureTv();const db=database();
 const row=await db.prepare('SELECT email FROM tv_sync_keys WHERE key_hash=?').bind(await sha256(key)).first<{email:string}>();
 if(!row)return json({error:'This sync key was replaced. Copy the new script from the Gomzo host panel.'},401);
 const access=await accessForEmail(row.email);if(access.role==='guest')return json({error:'Host access required.'},403);
 let b:any;try{const t=await req.text();if(t.length>100000)return json({error:'Too much data.'},413);b=JSON.parse(t)}catch{return json({error:'Invalid request.'},400)}
 const r=await saveAirbnbNames(row.email,b?.guests,id=>canManageProperty(id,access));
 await db.prepare('UPDATE tv_sync_keys SET last_used_at=?,last_count=? WHERE email=?').bind(Date.now(),r.saved,row.email).run();
 return json({ok:true,...r});
}
