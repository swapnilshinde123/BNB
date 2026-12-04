import {database,json} from '@/lib/server';
import {hostAccess,sameOrigin} from '@/lib/tenancy';
import {ensureTv,randomToken,sha256} from '@/lib/tv';
// Host's personal key for the Airbnb guest-name sync script. Only the hash is stored; a new key replaces the old one.
export async function GET(){
 const a=await hostAccess();if(a.role==='guest')return json({error:'Host access required.'},403);await ensureTv();
 const r=await database().prepare('SELECT created_at,last_used_at,last_count FROM tv_sync_keys WHERE email=?').bind(a.email).first();
 return json({key:r||null});
}
export async function POST(req:Request){
 const a=await hostAccess();if(a.role==='guest')return json({error:'Host access required.'},403);if(!sameOrigin(req))return json({error:'Open the host dashboard.'},403);await ensureTv();
 const key=randomToken(),now=Date.now();
 await database().prepare('INSERT INTO tv_sync_keys(email,key_hash,created_at,last_used_at,last_count) VALUES(?,?,?,NULL,0) ON CONFLICT(email) DO UPDATE SET key_hash=excluded.key_hash,created_at=excluded.created_at,last_used_at=NULL,last_count=0').bind(a.email,await sha256(key),now).run();
 return json({ok:true,key,created_at:now},201);
}
