import {database,json,identity,config} from '@/lib/server';
import {hostAccess,sameOrigin} from '@/lib/tenancy';
import {cashfreeClient,CashfreeError,cashfreeConfig,cleanPct,DEFAULT_CHARGE_PCT,DEFAULT_FEE_GST_PCT} from '@/lib/cashfree';
import {canStoreSecret,gatewayConfig,gatewayRow,saveGatewayRow,openSecret} from '@/lib/gateway-settings';
import {ensureGateway} from '@/lib/gateway';
// Super admin → Payments → "Gomzo’s Cashfree account": keys, Test/Live, Gomzo’s fee per booking, and where the money is.
async function owner(){const a=await hostAccess();return a.role==='super_admin'}
async function summary(env:string){
 await ensureGateway();
 const r=await database().prepare("SELECT COUNT(*) AS bookings,COALESCE(SUM(CASE WHEN status IN ('paid','refunded') THEN amount END),0) AS collected,COALESCE(SUM(CASE WHEN status='paid' THEN gomzo_amount END),0) AS gomzo,COALESCE(SUM(CASE WHEN status='paid' AND vendor_id IS NOT NULL THEN fee_amount WHEN status='paid' THEN gomzo_amount END),0) AS fees,COALESCE(SUM(CASE WHEN status='paid' THEN gst_amount END),0) AS gst,COALESCE(SUM(CASE WHEN status='paid' THEN fee_gst_amount END),0) AS feeGst,COALESCE(SUM(CASE WHEN status='paid' THEN charge_amount END),0) AS charges,COALESCE(SUM(CASE WHEN status='paid' AND vendor_id IS NOT NULL AND released_at IS NULL THEN host_amount END),0) AS held,COALESCE(SUM(CASE WHEN status='paid' AND released_at IS NOT NULL THEN host_amount END),0) AS paidOut,COALESCE(SUM(CASE WHEN status='refunded' THEN amount END),0) AS refunded FROM gateway_orders WHERE env=? AND status IN ('paid','refunded')").bind(env).first<any>();
 return r||{bookings:0,collected:0,gomzo:0,fees:0,gst:0,feeGst:0,charges:0,held:0,paidOut:0,refunded:0};
}
export async function GET(){
 if(!await owner())return json({error:'Owner access required.'},403);
 const row=await gatewayRow(),live=await gatewayConfig(),fromEnv=cashfreeConfig(config());
 const env=live?.env||(row?.env==='production'?'production':'sandbox');
 return json({
  source:row?'dashboard':fromEnv?'worker':'none',enabled:!!live,
  appId:row?.app_id||fromEnv?.appId||'',secretSet:!!(row?.secret_enc||fromEnv?.secret),secretLast4:row?.secret_last4||(fromEnv?.secret.slice(-4)??''),
  mode:env,fee:row?Number(row.fee):(fromEnv?.fee??100),gstTo:row?(row.gst_to==='host'?'host':'gomzo'):(fromEnv?.gstTo||'gomzo'),chargePct:row?cleanPct(row.charge_pct):(fromEnv?.chargePct??DEFAULT_CHARGE_PCT),feeGstPct:row?cleanPct(row.fee_gst_pct,DEFAULT_FEE_GST_PCT,30):(fromEnv?.feeGstPct??DEFAULT_FEE_GST_PCT),switchedOn:row?!!row.enabled:!!fromEnv,
  canStoreSecret:canStoreSecret(),updatedAt:row?.updated_at||null,updatedBy:row?.updated_by||null,
  summary:await summary(env),
 });
}
export async function PUT(req:Request){
 if(!sameOrigin(req))return json({error:'Open the host dashboard.'},403);
 const u=await identity();if(!u||!await owner())return json({error:'Owner access required.'},403);
 let b:any;try{b=await req.json()}catch{return json({error:'Invalid request.'},400)}
 const appId=String(b.appId||'').trim(),secretIn=String(b.secret||'').trim(),env=b.mode==='production'?'production':'sandbox',fee=Math.round(Number(b.fee)*100)/100,enabled=b.enabled!==false;
 const prev=await gatewayRow(),envCfg=cashfreeConfig(config());
 const gstTo:'gomzo'|'host'=b.gstTo===undefined?(prev?.gst_to==='host'||(!prev&&envCfg?.gstTo==='host')?'host':'gomzo'):b.gstTo==='host'?'host':'gomzo';
 const chargePct=b.chargePct===undefined||b.chargePct===''?(prev?cleanPct(prev.charge_pct):envCfg?.chargePct??DEFAULT_CHARGE_PCT):Number(b.chargePct);
 const feeGstPct=cleanPct(b.feeGstPct,prev?cleanPct(prev.fee_gst_pct,DEFAULT_FEE_GST_PCT,30):envCfg?.feeGstPct??DEFAULT_FEE_GST_PCT,30);
 if(!Number.isFinite(chargePct)||chargePct<0||chargePct>10)return json({error:'Enter Cashfree’s charge as a percentage between 0 and 10 (for example 2.3).',field:'chargePct'},400);
 if(!Number.isFinite(fee)||fee<0||fee>100000)return json({error:'Enter Gomzo’s fee per booking in rupees (for example 100).',field:'fee'},400);
 if(enabled&&!/^[A-Za-z0-9_-]{6,120}$/.test(appId))return json({error:'Paste the App ID (client ID) from Cashfree → Developers → API keys.',field:'appId'},400);
 if(secretIn&&!canStoreSecret())return json({error:'This server can’t store the secret key safely yet. Add it in Cloudflare as the CASHFREE_SECRET_KEY secret, then save here without the key.',field:'secret'},400);
 // Keep the saved key unless a new one is pasted; the worker secret is the fallback.
 const row=await gatewayRow();const fallback=cashfreeConfig(config());
 const secret=secretIn||(row?.secret_enc?await openSecret(row.secret_enc):'')||(fallback?.secret||'');
 if(enabled){
  if(!secret)return json({error:'Paste the Secret key from Cashfree → Developers → API keys.',field:'secret'},400);
  // Check the keys work before switching online payments on: an unknown order means the keys were accepted.
  try{await cashfreeClient({appId,secret,env,fee,feeGstPct,gstTo,chargePct}).getOrder('gz_connection_check')}
  catch(e){if(!(e instanceof CashfreeError)||e.status===0)return json({error:'Could not reach Cashfree. Please try again.'},502);if(e.status===401||e.status===403)return json({error:`Cashfree did not accept these keys for ${env==='production'?'Live':'Test'} mode. Check the App ID, the Secret key and the mode.`,field:'secret'},400)}
 }
 await saveGatewayRow({appId,secret:secretIn||null,env,fee,feeGstPct,gstTo,chargePct:cleanPct(chargePct),enabled,by:u.email});
 return json({ok:true});
}
