import {json} from '@/lib/server';
import {webhookValid} from '@/lib/cashfree';
import {gatewaySetup,syncOrder,ensureGateway} from '@/lib/gateway';
import {database} from '@/lib/server';
// Cashfree payment webhook (order_meta.notify_url). The signature proves it came from Cashfree;
// even then the payment is read back from Cashfree's API before anything is recorded.
export async function POST(req:Request){
 const g=(await gatewaySetup());if(!g)return json({ok:false},503);
 const raw=await req.text();
 if(!await webhookValid(g.cfg.secret,req.headers.get('x-webhook-timestamp'),raw,req.headers.get('x-webhook-signature')))return json({error:'Bad signature.'},401);
 let event:any;try{event=JSON.parse(raw)}catch{return json({error:'Bad payload.'},400)}
 const orderId=String(event?.data?.order?.order_id||'');
 if(!orderId)return json({ok:true});
 await ensureGateway();
 const row=await database().prepare('SELECT booking_id FROM gateway_orders WHERE order_id=?').bind(orderId).first<{booking_id:string}>();
 if(!row)return json({ok:true});
 const type=String(event?.type||'');
 if(/REFUND/i.test(type)){const status=String(event?.data?.refund?.refund_status||'');if(status)await database().prepare('UPDATE gateway_orders SET refund_status=?,updated_at=? WHERE booking_id=?').bind(status,Date.now(),row.booking_id).run();return json({ok:true})}
 try{await syncOrder(row.booking_id)}catch(e){console.error('Cashfree webhook sync failed',e instanceof Error?e.message:e);return json({error:'Try again.'},500)}
 return json({ok:true});
}
