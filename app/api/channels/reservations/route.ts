import {database,json,identity} from '@/lib/server';
import {hostAccess} from '@/lib/tenancy';
import {ensureChannels} from '@/lib/channels';
// Platform reservations (Airbnb etc.) for the host dashboard, past and cancelled ones included,
// limited to the homes this host manages. Super admins see every home.
export async function GET(){
 if(!await identity())return json({error:'Sign in required.'},401);
 const a=await hostAccess();if(a.role==='guest')return json({error:'Owner access required.'},403);
 await ensureChannels();const db=database();
 const sql="SELECT r.id,r.platform,r.property_id,r.start_date AS check_in,r.end_date AS check_out,r.cancelled_at,COALESCE(g.company_id,'platform') AS company_id FROM channel_reservations r LEFT JOIN property_governance g ON g.property_id=r.property_id WHERE NOT EXISTS(SELECT 1 FROM property_deletions d WHERE d.property_id=r.property_id)";
 const rows=(await (a.role==='super_admin'?db.prepare(sql+' ORDER BY r.start_date DESC LIMIT 5000'):db.prepare(sql+' AND (g.company_id=? OR r.property_id IN (SELECT property_id FROM property_hosts WHERE email=? AND active=1)) ORDER BY r.start_date DESC LIMIT 5000').bind(a.companyId,a.email)).all<any>()).results;
 return json(rows.map(r=>({id:r.id,platform:r.platform,property_id:r.property_id,check_in:r.check_in,check_out:r.check_out,cancelled:!!r.cancelled_at,company_id:r.company_id})));
}
