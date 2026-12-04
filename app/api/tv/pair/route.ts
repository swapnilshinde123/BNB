import {database,json} from '@/lib/server';
import {ensureTv,pairingCode,randomToken,sha256} from '@/lib/tv';
// A TV asks for a 6-character code to show on screen; the host types it into the dashboard.
const TTL=15*60*1000,recent=new Map<string,number[]>();
export async function POST(req:Request){
 const ip=req.headers.get('cf-connecting-ip')||'x',now=Date.now(),hits=(recent.get(ip)||[]).filter(t=>now-t<3600000);if(hits.length>=20)return json({error:'Too many attempts. Wait a few minutes.'},429);hits.push(now);recent.set(ip,hits);
 await ensureTv();const db=database();await db.prepare('DELETE FROM tv_pairings WHERE expires_at<?').bind(now-TTL).run();
 const poll=randomToken();
 for(let i=0;i<5;i++){const code=pairingCode();try{await db.prepare('INSERT INTO tv_pairings(id,code,poll_hash,expires_at,created_at) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),code,await sha256(poll),now+TTL,now).run();return json({code,pollToken:poll,expiresAt:new Date(now+TTL).toISOString()})}catch{}}
 return json({error:'Could not create a pairing code.'},500);
}
