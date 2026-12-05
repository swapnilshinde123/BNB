import {database,json,identity} from '@/lib/server';
import {hostAccess,sameOrigin} from '@/lib/tenancy';
import {PLATFORM_COMPANY} from '@/lib/payments';
import {gatewaySetup,payoutAccount,ensureGateway} from '@/lib/gateway';
import {CashfreeError,cfPhone,validAccount,validIfsc,validPan,validVpa,vendorIdFor,type VendorInput} from '@/lib/cashfree';
import {paymentSettings} from '@/lib/payments';
// Host → Payments → "Get paid online": each host company's own payout — a bank account or a UPI ID — that
// Cashfree pays the host's share into. The full account number and PAN go straight to Cashfree; only the last 4 are kept.
async function scope(){const a=await hostAccess();if(a.role==='guest')return null;return {company:a.role==='super_admin'?PLATFORM_COMPANY:a.companyId||null,superAdmin:a.role==='super_admin'}}
const view=(a:any)=>a&&{method:a.method==='upi'?'upi':'bank',upiId:a.upi_vpa||'',holder:a.holder,accountLast4:a.account_last4,ifsc:a.ifsc,panLast4:a.pan_last4,accountType:a.account_type,phone:a.phone,status:a.status,remarks:a.remarks,env:a.env,updatedAt:a.updated_at};
export async function GET(){
 const s=await scope();if(!s?.company)return json({error:'Host access required.'},403);
 const g=(await gatewaySetup());await ensureGateway();
 const base={enabled:!!g,mode:g?.cfg.env||null,fee:g?.cfg.fee??null,feeGstPct:g?.cfg.feeGstPct??18,gstTo:g?.cfg.gstTo||'gomzo',chargePct:g?.cfg.chargePct??null,platform:s.company===PLATFORM_COMPANY};
 if(s.superAdmin){const rows=(await database().prepare('SELECT p.*,c.name AS company_name FROM payout_accounts p LEFT JOIN host_companies c ON c.id=p.company_id ORDER BY p.updated_at DESC').all<any>()).results;return json({...base,hosts:rows.map(r=>({company:r.company_name||r.company_id,...view(r)}))})}
 const upi=await paymentSettings(s.company).catch(()=>null);
 return json({...base,account:view(await payoutAccount(s.company)),upiId:upi?.upiId||''});
}
export async function PUT(req:Request){
 if(!sameOrigin(req))return json({error:'Open the host dashboard.'},403);
 const s=await scope(),u=await identity();if(!s?.company||!u)return json({error:'Host access required.'},403);
 if(s.company===PLATFORM_COMPANY)return json({error:'Gomzo’s own homes are paid to Gomzo’s Cashfree account. No payout account is needed.'},400);
 const g=(await gatewaySetup());if(!g)return json({error:'Online payments are not switched on yet.'},503);
 let b:any;try{b=await req.json()}catch{return json({error:'Invalid request.'},400)}
 const method=b.method==='upi'?'upi':'bank',vpa=String(b.upiId||'').trim();
 const holder=String(b.holder||'').trim().replace(/\s+/g,' '),account=String(b.accountNumber||'').replace(/\s/g,''),ifsc=String(b.ifsc||'').trim().toUpperCase(),pan=String(b.pan||'').trim().toUpperCase(),phone=cfPhone(String(b.phone||'')),type=b.accountType==='BUSINESS'?'BUSINESS':'INDIVIDUAL';
 if(holder.length<3||holder.length>100)return json({error:'Enter the account holder name exactly as it is in the bank.',field:'holder'},400);
 if(method==='upi'){if(!validVpa(vpa))return json({error:'Enter a valid UPI ID, for example yourname@okhdfcbank.',field:'upiId'},400)}
 else{
  if(!validAccount(account))return json({error:'Enter a valid bank account number (9–18 digits).',field:'accountNumber'},400);
  if(String(b.confirmAccount||'').replace(/\s/g,'')!==account)return json({error:'The two account numbers don’t match.',field:'confirmAccount'},400);
  if(!validIfsc(ifsc))return json({error:'Enter a valid IFSC code, for example HDFC0001234.',field:'ifsc'},400);
 }
 if(!validPan(pan))return json({error:'Enter a valid PAN, for example ABCDE1234F.',field:'pan'},400);
 if(!phone)return json({error:'Enter a 10-digit Indian mobile number.',field:'phone'},400);
 await ensureGateway();const db=database();
 const existing=await db.prepare('SELECT vendor_id,env FROM payout_accounts WHERE company_id=?').bind(s.company).first<{vendor_id:string;env:string}>();
 const vendorId=existing?.vendor_id||vendorIdFor(s.company);
 const common={vendorId,name:holder,email:u.email,phone,accountHolder:holder,pan,accountType:type as 'INDIVIDUAL'|'BUSINESS'};
 const input:VendorInput=method==='upi'?{...common,method:'upi',vpa}:{...common,method:'bank',accountNumber:account,ifsc};
 let status='IN_BENE_CREATION';
 try{const r=existing&&existing.env===g.cfg.env?await g.cf.updateVendor(input):await g.cf.createVendor(input).catch(async e=>{if(e instanceof CashfreeError&&/exist/i.test(e.message))return g.cf.updateVendor(input);throw e});status=String(r?.status||status).toUpperCase()}
 catch(e){return json({error:e instanceof CashfreeError?`Cashfree: ${e.message}`:'Could not reach Cashfree. Please try again.'},e instanceof CashfreeError&&e.status>=400&&e.status<500?400:502)}
 const now=Date.now();
 await db.prepare('INSERT INTO payout_accounts(company_id,vendor_id,holder,account_last4,ifsc,pan_last4,account_type,phone,email,status,remarks,env,checked_at,updated_at,updated_by,method,upi_vpa) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(company_id) DO UPDATE SET method=excluded.method,upi_vpa=excluded.upi_vpa,holder=excluded.holder,account_last4=excluded.account_last4,ifsc=excluded.ifsc,pan_last4=excluded.pan_last4,account_type=excluded.account_type,phone=excluded.phone,email=excluded.email,status=excluded.status,remarks=\'\',env=excluded.env,checked_at=excluded.checked_at,updated_at=excluded.updated_at,updated_by=excluded.updated_by')
  .bind(s.company,vendorId,holder,method==='upi'?'':account.slice(-4),method==='upi'?'':ifsc,pan.slice(-4),type,phone,u.email,status,'',g.cfg.env,now,now,u.email,method,method==='upi'?vpa:'').run();
 return json({ok:true,account:view(await payoutAccount(s.company,false))});
}
