import {hostAccess,sameOrigin} from '@/lib/tenancy';
import {openTotals} from '@/lib/website-opens';
import {database,json} from '@/lib/server';
import {cityTotals,countActivity} from '@/lib/activity-map';

export async function GET(request:Request){
  if ((await hostAccess()).role !== 'super_admin') return json({error:'Super Admin required'},403);
  const cities=await cityTotals();
  const result=new URL(request.url).searchParams.has('opens')
    ? {cities,opens:await openTotals(database()).catch(()=>null)} : cities;
  return Response.json(result,{headers:{'Cache-Control':'private, no-store'}});
}

export async function POST(request:Request){
  const event=request.headers.get('x-gomzo-event');
  if (!sameOrigin(request) || (event!=='click' && event!=='view')) return new Response(null,{status:403});
  await countActivity(event);
  return new Response(null,{status:204});
}
