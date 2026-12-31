import {database} from './server';
// Retrying a request with the same Idempotency-Key (for example after a dropped connection) returns
// the first answer instead of making a second booking. Keys belong to one signed-in user.
let ready=false;
async function ensure(){if(ready)return;await database().prepare('CREATE TABLE IF NOT EXISTS request_keys (key TEXT PRIMARY KEY, user_id TEXT NOT NULL, status INTEGER NOT NULL DEFAULT 0, body TEXT, created_at INTEGER NOT NULL)').run();ready=true}
const DAY=864e5;
const reply=(body:unknown,status:number,extra:Record<string,string>={})=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json',...extra}});

export async function idempotent(req:Request,userId:string,scope:string,run:()=>Promise<Response>):Promise<Response>{
 const raw=req.headers.get('idempotency-key')||'';
 if(!userId||!/^[A-Za-z0-9_-]{8,80}$/.test(raw))return run();
 await ensure();const db=database(),key=scope+':'+raw,now=Date.now();
 const claim=await db.prepare('INSERT OR IGNORE INTO request_keys(key,user_id,status,body,created_at) VALUES(?,?,0,NULL,?)').bind(key,userId,now).run();
 if(!claim.meta.changes){
  const row=await db.prepare('SELECT user_id,status,body,created_at FROM request_keys WHERE key=?').bind(key).first<{user_id:string;status:number;body:string|null;created_at:number}>();
  if(!row||row.user_id!==userId)return reply({error:'Please start this request again.'},409);
  if(!row.status)return reply({error:'This request is still being processed. Check My bookings in a moment.'},409,{'Retry-After':'3'});
  return new Response(row.body||'{}',{status:row.status,headers:{'Content-Type':'application/json','Idempotent-Replay':'true'}});
 }
 let res:Response;
 try{res=await run()}catch(e){await db.prepare('DELETE FROM request_keys WHERE key=?').bind(key).run().catch(()=>{});throw e}
 // Only a success is remembered; after an error the guest can fix it and send again with the same key.
 if(res.status>=200&&res.status<300){const body=await res.clone().text();await db.prepare('UPDATE request_keys SET status=?,body=? WHERE key=?').bind(res.status,body,key).run().catch(()=>{})}
 else await db.prepare('DELETE FROM request_keys WHERE key=?').bind(key).run().catch(()=>{});
 if(Math.random()<0.05)await db.prepare('DELETE FROM request_keys WHERE created_at<?').bind(now-DAY).run().catch(()=>{});
 return res;
}
