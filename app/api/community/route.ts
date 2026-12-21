import {hostAccess,ensureTenancy,sameOrigin} from '@/lib/tenancy';
import {config,database,json} from '@/lib/server';
import {platformJob,platformMessage} from '@/lib/email/platform';
import {ensureUserRegistry} from '@/lib/user-registry';
import {allProperties} from '@/lib/property-data';
import {communityAnalytics,type RegisteredUser,type CommunityBooking} from '@/lib/community-analytics';

export async function GET(req:Request){
 if((await hostAccess()).role!=='super_admin')return json({error:'Super Admin access required.'},403);
 await Promise.all([ensureTenancy(),ensureUserRegistry()]);const db=database();
 const email=new URL(req.url).searchParams.get('email');
 if(email){
  if(email.length>254)return json({error:'Choose a valid user.'},400);
  const rows=await db.prepare('SELECT b.id,b.name,b.email,b.property_id,b.check_in,b.check_out,b.guests,b.total,b.status,b.source,b.created_at FROM bookings b WHERE lower(trim(b.email))=? ORDER BY b.created_at DESC').bind(email.trim().toLowerCase()).all();
  return json(rows.results);
 }
 const [users,bookings,members,companies,homes,start]=await Promise.all([
  db.prepare('SELECT email,user_id,name,first_signed_in,last_active FROM platform_users').all<RegisteredUser>(),
  db.prepare('SELECT id,user_id,name,email,property_id,check_in,check_out,total,status,source,created_at FROM bookings ORDER BY created_at DESC').all<CommunityBooking>(),
  db.prepare('SELECT m.email,m.company_id,m.active,m.joined_at,p.name FROM host_members m LEFT JOIN host_profiles p ON p.email=m.email ORDER BY m.joined_at DESC').all<{email:string;company_id:string;active:number;joined_at:number;name:string|null}>(),
  db.prepare('SELECT id,name FROM host_companies ORDER BY name').all<{id:string;name:string}>(),
  allProperties(true),
  db.prepare("SELECT started_at FROM platform_tracking WHERE id='users'").first<{started_at:number}>(),
 ]);
 const cohosts=await db.prepare('SELECT h.property_id,h.email,h.added_at,h.active,f.name AS name,g.company_id FROM property_hosts h LEFT JOIN host_profiles f ON f.email=h.email LEFT JOIN property_governance g ON g.property_id=h.property_id ORDER BY h.added_at DESC').all<{property_id:string;email:string;added_at:number;active:number;name:string|null;company_id:string|null}>().catch(()=>({results:[]as any[]}));
 const now=Date.now(),out=communityAnalytics(users.results,bookings.results,members.results,companies.results,homes,now);
 // Co-hosts of a single home are listed with the hosts, tagged with their role and home.
 const extra=cohosts.results.map(h=>{const home=homes.find(p=>p.id===h.property_id),own=bookings.results.filter(b=>b.property_id===h.property_id);
  return {email:h.email,name:h.name||h.email,company:companies.results.find(c=>c.id===h.company_id)?.name||'Gomzo',companyId:h.company_id||'platform',joined_at:h.added_at,active:!!h.active,role:'cohost',propertyId:h.property_id,property:home?.name||h.property_id,properties:1,published:home?.active?1:0,awaitingReview:0,bookings:own.length,bookingValue:own.filter(b=>b.status==='confirmed').reduce((s,b)=>s+(b.total||0),0)}});
 return json({...out,hosts:[...out.hosts.map((x:any)=>({...x,role:'admin'})),...extra],generatedAt:now,trackingStartedAt:start?.started_at||now});
}

// Super Admin actions from the Hosts list: edit details, put on hold / resume, delete.
export async function PATCH(req:Request){
 if((await hostAccess()).role!=='super_admin')return json({error:'Super Admin access required.'},403);
 if(!sameOrigin(req))return json({error:'Open the admin page and try again.'},403);
 let b:any;try{b=await req.json()}catch{return json({error:'Check the request.'},400)}
 const email=typeof b?.email==='string'?b.email.trim().toLowerCase():'',role=b?.role==='cohost'?'cohost':'admin',propertyId=typeof b?.propertyId==='string'?b.propertyId:'';
 if(!email||email.length>254)return json({error:'Choose a host.'},400);
 if(email===(config().ADMIN_EMAIL||'').toLowerCase())return json({error:'The Super Admin cannot be changed here.'},400);
 if(role==='cohost'&&!propertyId)return json({error:'Choose the home.'},400);
 await ensureTenancy();const db=database(),now=Date.now();
 const member=role==='admin'?await db.prepare('SELECT company_id,active FROM host_members WHERE email=?').bind(email).first<{company_id:string;active:number}>():await db.prepare('SELECT active FROM property_hosts WHERE email=? AND property_id=?').bind(email,propertyId).first<{active:number}>();
 if(!member)return json({error:'Host not found.'},404);
 if(b.action==='edit'){
  const name=String(b.name||'').trim().replace(/\s+/g,' '),company=String(b.company||'').trim().replace(/\s+/g,' ');
  if(name.length<2||name.length>150)return json({error:'Enter a name of 2–150 characters.'},400);
  const ops=[db.prepare('INSERT INTO host_profiles(email,name,updated_at,created_at,name_locked) VALUES(?,?,?,?,1) ON CONFLICT(email) DO UPDATE SET name=excluded.name,name_locked=1,updated_at=excluded.updated_at').bind(email,name,now,now)];
  if(role==='admin'&&company){
   if(company.length<2||company.length>120)return json({error:'Enter a company name of 2–120 characters.'},400);
   const key=company.toLowerCase(),cid=(member as any).company_id as string;
   const clash=await db.prepare('SELECT id FROM host_companies WHERE name_key=? AND id<>?').bind(key,cid).first();
   if(clash)return json({error:'Another company already uses this name.'},409);
   ops.push(db.prepare('UPDATE host_companies SET name=?,name_key=? WHERE id=?').bind(company,key,cid));
  }
  await db.batch(ops);return json({ok:true});
 }
 if(b.action==='hold'||b.action==='resume'){
  const on=b.action==='resume'?1:0;
  const op=role==='admin'?db.prepare('UPDATE host_members SET active=? WHERE email=?').bind(on,email):db.prepare('UPDATE property_hosts SET active=? WHERE email=? AND property_id=?').bind(on,email,propertyId);
  await db.batch([op,platformJob(email,on?platformMessage('Your host access is back on','Your Gomzo host access is active again. You can sign in and manage your homes.',{}):platformMessage('Your host access is on hold','Your Gomzo host access is paused for now. Your homes and bookings are kept safe. Contact Gomzo support if you have questions.',{}),'host-'+b.action+'-'+email+'-'+now)]);
  return json({ok:true});
 }
 if(b.action==='delete'){
  const ops=role==='admin'?[db.prepare('DELETE FROM host_members WHERE email=?').bind(email),db.prepare("UPDATE host_invitations SET status='revoked' WHERE email=? AND status IN ('pending','accepted')").bind(email)]:[db.prepare('DELETE FROM property_hosts WHERE email=? AND property_id=?').bind(email,propertyId)];
  await db.batch([...ops,platformJob(email,platformMessage('Your host access was removed','Your Gomzo host access has been removed. Contact Gomzo support if you think this is a mistake.',{}),'host-delete-'+email+'-'+now)]);
  return json({ok:true});
 }
 return json({error:'Choose an action.'},400);
}
