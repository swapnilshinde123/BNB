import {database,json} from '@/lib/server';
import {ensureTv,sha256} from '@/lib/tv';
// The TV polls this until the host claims its code; the device token is handed over once, then deleted.
export async function GET(req:Request){
 const h=req.headers.get('authorization'),token=h?.startsWith('Bearer ')?h.slice(7).trim():'';if(!/^[a-f0-9]{64}$/.test(token))return json({error:'Unauthorized'},401);
 await ensureTv();const db=database(),p=await db.prepare('SELECT id,expires_at,claimed_at,device_token FROM tv_pairings WHERE poll_hash=?').bind(await sha256(token)).first<{id:string;expires_at:number;claimed_at:number|null;device_token:string|null}>();
 if(!p)return json({status:'expired'});
 if(p.claimed_at&&p.device_token){await db.prepare('DELETE FROM tv_pairings WHERE id=?').bind(p.id).run();return json({status:'paired',deviceToken:p.device_token})}
 return json({status:p.expires_at<Date.now()?'expired':'pending'});
}
