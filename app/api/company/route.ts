import {database,json} from '@/lib/server';
import {ensureTenancy,hostAccess,sameOrigin} from '@/lib/tenancy';

// A main host (company admin) can see and rename their own company. Co-hosts of a single home cannot.
async function ownCompany(){
 const a=await hostAccess();if(a.role!=='company_admin'||!a.email)return null;
 await ensureTenancy();
 return await database().prepare('SELECT c.id,c.name FROM host_members m JOIN host_companies c ON c.id=m.company_id WHERE m.email=? AND m.active=1').bind(a.email.toLowerCase()).first<{id:string;name:string}>();
}
export async function GET(){const c=await ownCompany();return c?json(c):json({error:'Only a main host can change the company name.'},403)}
export async function PATCH(req:Request){
 if(!sameOrigin(req))return json({error:'Open the host dashboard.'},403);
 const c=await ownCompany();if(!c)return json({error:'Only a main host can change the company name.'},403);
 let b:any;try{b=await req.json()}catch{return json({error:'Invalid request.'},400)}
 const name=typeof b.name==='string'?b.name.replace(/\s+/g,' ').trim():'';
 if(name.length<2||name.length>100)return json({error:'Enter a company name (2–100 characters).'},400);
 if(/^gomzo$/i.test(name))return json({error:'Choose your own company name.'},400);
 const db=database(),taken=await db.prepare('SELECT id FROM host_companies WHERE name_key=? AND id<>?').bind(name.toLowerCase(),c.id).first();
 if(taken)return json({error:'Another company already uses this name. Try a different one.'},409);
 await db.prepare('UPDATE host_companies SET name=?,name_key=? WHERE id=?').bind(name,name.toLowerCase(),c.id).run();
 return json({ok:true,id:c.id,name});
}
