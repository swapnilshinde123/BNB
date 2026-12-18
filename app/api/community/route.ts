import {hostAccess,ensureTenancy} from '@/lib/tenancy';
import {database,json} from '@/lib/server';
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
 const cohosts=await db.prepare('SELECT h.property_id,h.email,h.added_at,f.name AS name,g.company_id FROM property_hosts h LEFT JOIN host_profiles f ON f.email=h.email LEFT JOIN property_governance g ON g.property_id=h.property_id WHERE h.active=1 ORDER BY h.added_at DESC').all<{property_id:string;email:string;added_at:number;name:string|null;company_id:string|null}>().catch(()=>({results:[]as any[]}));
 const now=Date.now(),out=communityAnalytics(users.results,bookings.results,members.results,companies.results,homes,now);
 // Co-hosts of a single home are listed with the hosts, tagged with their role and home.
 const extra=cohosts.results.map(h=>{const home=homes.find(p=>p.id===h.property_id),own=bookings.results.filter(b=>b.property_id===h.property_id);
  return {email:h.email,name:h.name||h.email,company:companies.results.find(c=>c.id===h.company_id)?.name||'Gomzo',companyId:h.company_id||'platform',joined_at:h.added_at,active:true,role:'cohost',property:home?.name||h.property_id,properties:1,published:home?.active?1:0,awaitingReview:0,bookings:own.length,bookingValue:own.filter(b=>b.status==='confirmed').reduce((s,b)=>s+(b.total||0),0)}});
 return json({...out,hosts:[...out.hosts.map((x:any)=>({...x,role:'admin'})),...extra],generatedAt:now,trackingStartedAt:start?.started_at||now});
}
