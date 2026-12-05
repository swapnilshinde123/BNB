// Cashfree Payments: online checkout with Easy Split.
// Guest pays the full amount to Gomzo's Cashfree account. Gomzo keeps a fixed fee per booking
// (GOMZO_BOOKING_FEE, default ₹100); the rest is split to the host's Cashfree vendor account.
// The host's share is held by Cashfree (vendor-level "Defer settlement", set in the Cashfree dashboard)
// and released after the guest checks out by moving the vendor's settlement eligibility date to now.
//
// Secrets (Cloudflare → Workers → Settings → Variables and secrets, on both workers):
//   CASHFREE_APP_ID, CASHFREE_SECRET_KEY   — from Cashfree dashboard → Developers → API keys
//   CASHFREE_ENV                           — "sandbox" (default) or "production"
//   GOMZO_BOOKING_FEE                      — optional, rupees per booking (default 100)

export const API_VERSION='2025-01-01';
export type CashfreeEnv='sandbox'|'production';
/** gstTo: who files the booking's 5% GST (its amount is kept back from the host when it is Gomzo).
 * chargePct: Cashfree's charge as % of the booking (1.95% + 18% GST = 2.3%), taken from the host's share. */
export type CashfreeConfig={appId:string;secret:string;env:CashfreeEnv;fee:number;feeGstPct:number;gstTo:'gomzo'|'host';chargePct:number};
export const DEFAULT_FEE_GST_PCT=18;
export const DEFAULT_CHARGE_PCT=2.3;
export const cleanPct=(v:unknown,fallback=DEFAULT_CHARGE_PCT,max=10)=>{if(v===undefined||v===null||v==='')return fallback;const n=Number(v);return Number.isFinite(n)&&n>=0&&n<=max?Math.round(n*1000)/1000:fallback};

/** Reads the Cashfree settings from the environment; null when online payment is not set up. */
export function cashfreeConfig(env:Record<string,string|undefined>):CashfreeConfig|null{
 const appId=(env.CASHFREE_APP_ID||'').trim(),secret=(env.CASHFREE_SECRET_KEY||'').trim();
 if(!appId||!secret)return null;
 const fee=Number(env.GOMZO_BOOKING_FEE);
 return {appId,secret,env:env.CASHFREE_ENV==='production'?'production':'sandbox',fee:Number.isFinite(fee)&&fee>=0?Math.round(fee*100)/100:100,feeGstPct:cleanPct(env.GOMZO_FEE_GST_PCT,DEFAULT_FEE_GST_PCT,30),gstTo:env.GOMZO_GST_TO==='host'?'host':'gomzo',chargePct:cleanPct(env.CASHFREE_CHARGE_PCT)};
}

export const pgBase=(e:CashfreeEnv)=>e==='production'?'https://api.cashfree.com/pg':'https://sandbox.cashfree.com/pg';
// The settlement-eligibility API still lives on Cashfree's older v2 hosts.
export const v2Base=(e:CashfreeEnv)=>e==='production'?'https://api.cashfree.com/api/v2':'https://test.cashfree.com/api/v2';

const round2=(n:number)=>Math.round(n*100)/100;

/**
 * Who gets what from one booking. The host's share carries every deduction, so Gomzo always nets its fee:
 * Gomzo's fee, GST on that fee (18%), the booking's GST (when Gomzo files it) and Cashfree's charge.
 * ₹3,150 (₹3,000 + ₹150 GST), fee ₹100 + ₹18 GST, charge 2.3% → host 2,809.55; Gomzo gets 340.45 = 100 + 18 + 150 + 72.45.
 * No host vendor (Gomzo's own homes) → Gomzo keeps it all.
 */
export function splitFor(total:number,o:{fee:number;feeGstPct?:number;gst?:number;gstTo?:'gomzo'|'host';chargePct?:number},hasVendor:boolean){
 const t=round2(total);
 if(!hasVendor)return {gomzo:t,host:0,fee:0,feeGst:0,gst:0,charge:0};
 const fee=round2(o.fee),feeGst=round2(fee*(o.feeGstPct??0)/100),gst=o.gstTo==='host'?0:round2(o.gst||0),charge=round2(t*(o.chargePct??DEFAULT_CHARGE_PCT)/100);
 const host=round2(Math.max(0,t-fee-feeGst-gst-charge));
 if(host<1)return {gomzo:t,host:0,fee:0,feeGst:0,gst:0,charge:0};
 return {gomzo:round2(t-host),host,fee,feeGst,gst,charge};
}

/** Cashfree IDs: letters, digits, _ and - only. */
export const cfId=(raw:string,max=45)=>raw.replace(/[^A-Za-z0-9_-]/g,'_').slice(0,max);
export const vendorIdFor=(companyId:string)=>cfId('gz_'+companyId,50);

/** Indian mobile in the 10-digit form Cashfree wants; '' when it is not one. */
export function cfPhone(raw:string){
 const d=String(raw||'').replace(/\D/g,'');
 const ten=d.length===12&&d.startsWith('91')?d.slice(2):d.length===11&&d.startsWith('0')?d.slice(1):d;
 return /^[6-9]\d{9}$/.test(ten)?ten:'';
}

/** "YYYY-MM-DD HH:mm:ss" in India time, the format the settlement-eligibility API takes. */
export function istStamp(ms:number){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).formatToParts(new Date(ms)).map(x=>[x.type,x.value]));
 return `${p.year}-${p.month}-${p.day} ${p.hour==='24'?'00':p.hour}:${p.minute}:${p.second}`;
}

/** The host is paid out after the guest checks out: noon IST on the check-out day. */
export const releaseAt=(checkOut:string)=>Date.parse(checkOut+'T12:00:00+05:30');

/** Cashfree webhook signature: base64(HMAC-SHA256(secret, timestamp + rawBody)). */
export async function webhookSignature(secret:string,timestamp:string,rawBody:string){
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const mac=new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(timestamp+rawBody)));
 let s='';for(const b of mac)s+=String.fromCharCode(b);return btoa(s);
}
export async function webhookValid(secret:string,timestamp:string|null,rawBody:string,signature:string|null,now=Date.now()){
 if(!timestamp||!signature)return false;
 // Reject very old deliveries (Cashfree sends a millisecond timestamp) so a captured request can't be replayed later.
 const ts=Number(timestamp);if(Number.isFinite(ts)&&ts>1e12&&Math.abs(now-ts)>24*3600_000)return false;
 const want=await webhookSignature(secret,timestamp,rawBody);
 if(want.length!==signature.length)return false;
 let diff=0;for(let i=0;i<want.length;i++)diff|=want.charCodeAt(i)^signature.charCodeAt(i);return diff===0;
}

export class CashfreeError extends Error{constructor(message:string,public status:number,public code=''){super(message)}}

type Fetcher=typeof fetch;
export function cashfreeClient(c:CashfreeConfig,f:Fetcher=fetch){
 async function call<T=any>(method:string,url:string,body?:unknown,extra:Record<string,string>={}):Promise<T>{
  let r:Response;
  try{r=await f(url,{method,headers:{'Content-Type':'application/json',Accept:'application/json','x-api-version':API_VERSION,'x-client-id':c.appId,'x-client-secret':c.secret,...extra},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(15000)})}
  catch{throw new CashfreeError('Could not reach Cashfree.',0)}
  const text=await r.text();let data:any={};try{data=text?JSON.parse(text):{}}catch{}
  if(!r.ok||data?.status==='ERROR')throw new CashfreeError(String(data?.message||`Cashfree error ${r.status}`),r.status,String(data?.code||data?.subCode||''));
  return data as T;
 }
 const pg=pgBase(c.env);
 return {
  createOrder:(o:{orderId:string;amount:number;note:string;customer:{id:string;name:string;email:string;phone:string};returnUrl:string;notifyUrl:string;split?:{vendorId:string;amount:number}|null;tags?:Record<string,string>})=>call<{payment_session_id:string;order_status:string;cf_order_id:string|number}>('POST',pg+'/orders',{
   order_id:o.orderId,order_amount:round2(o.amount),order_currency:'INR',order_note:o.note.slice(0,200),
   customer_details:{customer_id:o.customer.id,customer_name:o.customer.name.slice(0,100),customer_email:o.customer.email,customer_phone:o.customer.phone},
   order_meta:{return_url:o.returnUrl,notify_url:o.notifyUrl},
   ...(o.tags?{order_tags:o.tags}:{}),
   ...(o.split?{order_splits:[{vendor_id:o.split.vendorId,amount:round2(o.split.amount)}]}:{}),
  },{'x-idempotency-key':o.orderId}),
  getOrder:(orderId:string)=>call<{order_status:string;order_amount:number}>('GET',pg+'/orders/'+encodeURIComponent(orderId)),
  orderPayments:(orderId:string)=>call<Array<{cf_payment_id:string|number;payment_status:string;payment_amount:number;bank_reference?:string;payment_time?:string;payment_group?:string}>>('GET',pg+'/orders/'+encodeURIComponent(orderId)+'/payments'),
  terminateOrder:(orderId:string)=>call('PATCH',pg+'/orders/'+encodeURIComponent(orderId),{order_status:'TERMINATED'}),
  refund:(orderId:string,r:{refundId:string;amount:number;note:string;split?:{vendorId:string;amount:number}|null})=>call<{refund_status:string;cf_refund_id?:string}>('POST',pg+'/orders/'+encodeURIComponent(orderId)+'/refunds',{refund_amount:round2(r.amount),refund_id:r.refundId,refund_note:r.note.slice(0,100),...(r.split&&r.split.amount>0?{refund_splits:[{vendor_id:r.split.vendorId,amount:round2(r.split.amount)}]}:{})}),
  createVendor:(v:VendorInput)=>call<{status:string}>('POST',pg+'/easy-split/vendors',vendorBody(v)),
  updateVendor:(v:VendorInput)=>call<{status:string}>('PATCH',pg+'/easy-split/vendors/'+encodeURIComponent(v.vendorId),vendorBody(v)),
  getVendor:(vendorId:string)=>call<{status:string;remarks?:string}>('GET',pg+'/easy-split/vendors/'+encodeURIComponent(vendorId)),
  /** Pays the host now: moves the vendor's held settlement for this order to "eligible from now". */
  releaseVendor:(orderId:string,vendorId:string,at:number)=>call('PUT',`${v2Base(c.env)}/easy-split/orders/${encodeURIComponent(orderId)}/settlement-eligibility/vendors/${encodeURIComponent(vendorId)}`,{settlementEligibilityDateUpdate:istStamp(at)},{'X-Client-Id':c.appId,'X-Client-Secret':c.secret}),
 };
}
export type VendorInput={vendorId:string;name:string;email:string;phone:string;accountHolder:string;pan:string;accountType:'INDIVIDUAL'|'BUSINESS'}&({method:'bank';accountNumber:string;ifsc:string}|{method:'upi';vpa:string});
function vendorBody(v:VendorInput){
 return {vendor_id:v.vendorId,status:'ACTIVE',name:v.name,email:v.email,phone:v.phone,verify_account:true,dashboard_access:false,schedule_option:1,
  ...(v.method==='upi'?{upi:{vpa:v.vpa,account_holder:v.accountHolder}}:{bank:{account_number:v.accountNumber,account_holder:v.accountHolder,ifsc:v.ifsc}}),
  kyc_details:{account_type:v.accountType,pan:v.pan}};
}

export const validIfsc=(v:string)=>/^[A-Z]{4}0[A-Z0-9]{6}$/.test(v);
export const validPan=(v:string)=>/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v);
export const validAccount=(v:string)=>/^\d{9,18}$/.test(v);
export const validVpa=(v:string)=>/^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9.-]{1,63}$/.test(v);
