import {hostAccess} from '@/lib/tenancy';
import {json} from '@/lib/server';
import {hostSetup} from '@/lib/host-setup';
export async function GET(){
 const access=await hostAccess();if(access.role==='guest')return json({error:'Host access required.'},403);
 try{return json({items:await hostSetup(access),reminderDays:5})}catch{return json({error:'Could not load setup notifications. Please try again.'},503)}
}
