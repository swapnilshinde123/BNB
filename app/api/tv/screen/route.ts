import {json} from '@/lib/server';
import {buildScreen,deviceFromRequest} from '@/lib/tv';
export async function GET(req:Request){
 const d=await deviceFromRequest(req);if(!d)return json({error:'Unpaired'},401);
 try{const s=await buildScreen(d.property_id);if(!s)return json({error:'Unpaired'},401);return json({...s,deviceName:d.name})}catch{return json({error:'Server error'},500)}
}
