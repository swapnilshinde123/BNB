import {config,database} from './server';
import {ensureTenancy} from './tenancy';
import {cashfreeConfig,cleanPct,DEFAULT_FEE_GST_PCT,type CashfreeConfig,type CashfreeEnv} from './cashfree';

// Gomzo's own Cashfree account, set by the super admin in Host → Payments.
// The secret key is stored encrypted (AES-GCM) with a key derived from a worker secret
// (SETTINGS_ENCRYPTION_KEY, or ID_FILE_SIGNING_KEY), so the database alone never reveals it.
// Without such a worker secret the key can only be given as the CASHFREE_SECRET_KEY worker secret.

export type GatewayRow={app_id:string;secret_enc:string;secret_last4:string;env:string;fee:number;fee_gst_pct:number;gst_to:string;charge_pct:number;enabled:number;updated_at:number;updated_by:string};

let tableReady=false;
async function ensureTable(){if(tableReady)return;await ensureTenancy();await database().prepare('CREATE TABLE IF NOT EXISTS gateway_settings(id TEXT PRIMARY KEY,app_id TEXT NOT NULL,secret_enc TEXT NOT NULL,secret_last4 TEXT NOT NULL,env TEXT NOT NULL,fee REAL NOT NULL,enabled INTEGER NOT NULL,updated_at INTEGER NOT NULL,updated_by TEXT NOT NULL)').run();for(const sql of ["ALTER TABLE gateway_settings ADD COLUMN gst_to TEXT NOT NULL DEFAULT 'gomzo'",'ALTER TABLE gateway_settings ADD COLUMN charge_pct REAL NOT NULL DEFAULT 2.3','ALTER TABLE gateway_settings ADD COLUMN fee_gst_pct REAL NOT NULL DEFAULT 18']){try{await database().prepare(sql).run()}catch{}}tableReady=true}

const masterSecret=()=>{const c=config();const k=(c.SETTINGS_ENCRYPTION_KEY||c.ID_FILE_SIGNING_KEY||'');return k.length>=32?k:''};
export const canStoreSecret=()=>!!masterSecret();

async function aesKey(){
 const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('gomzo-gateway-settings:'+masterSecret()));
 return crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt','decrypt']);
}
const b64=(u:Uint8Array)=>{let s='';for(const x of u)s+=String.fromCharCode(x);return btoa(s)};
const unb64=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export async function sealSecret(plain:string){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await aesKey(),new TextEncoder().encode(plain)));
 return b64(iv)+'.'+b64(ct);
}
export async function openSecret(sealed:string){
 const [iv,ct]=sealed.split('.');if(!iv||!ct||!masterSecret())return '';
 try{return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv)},await aesKey(),unb64(ct)))}catch{return ''}
}

export async function gatewayRow(){await ensureTable();return database().prepare("SELECT * FROM gateway_settings WHERE id='cashfree'").first<GatewayRow>()}

let cache:{at:number;value:CashfreeConfig|null}|null=null;
export const forgetGatewayConfig=()=>{cache=null};
/** The live Cashfree config: the dashboard settings when saved, otherwise the worker secrets. Cached for 30 s. */
export async function gatewayConfig():Promise<CashfreeConfig|null>{
 if(cache&&Date.now()-cache.at<30_000)return cache.value;
 let value:CashfreeConfig|null=null;
 try{
  const row=await gatewayRow();
  if(row){
   if(row.enabled){const secret=row.secret_enc?await openSecret(row.secret_enc):'';const fallback=cashfreeConfig(config());
    const s=secret||(fallback&&fallback.appId===row.app_id?fallback.secret:'')||(config().CASHFREE_SECRET_KEY||'').trim();
    if(row.app_id&&s)value={appId:row.app_id,secret:s,env:row.env==='production'?'production':'sandbox',fee:Number(row.fee),feeGstPct:cleanPct(row.fee_gst_pct,DEFAULT_FEE_GST_PCT,30),gstTo:row.gst_to==='host'?'host':'gomzo',chargePct:cleanPct(row.charge_pct)};}
  }else value=cashfreeConfig(config());
 }catch{value=cashfreeConfig(config())}
 cache={at:Date.now(),value};return value;
}

export async function saveGatewayRow(r:{appId:string;secret:string|null;env:CashfreeEnv;fee:number;feeGstPct:number;gstTo:'gomzo'|'host';chargePct:number;enabled:boolean;by:string}){
 await ensureTable();const db=database();const prev=await gatewayRow();
 const secret_enc=r.secret?await sealSecret(r.secret):(prev?.secret_enc||'');
 const last4=r.secret?r.secret.slice(-4):(prev?.secret_last4||'');
 await db.prepare("INSERT INTO gateway_settings(id,app_id,secret_enc,secret_last4,env,fee,enabled,updated_at,updated_by,gst_to,charge_pct,fee_gst_pct) VALUES('cashfree',?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET fee_gst_pct=excluded.fee_gst_pct,gst_to=excluded.gst_to,charge_pct=excluded.charge_pct,app_id=excluded.app_id,secret_enc=excluded.secret_enc,secret_last4=excluded.secret_last4,env=excluded.env,fee=excluded.fee,enabled=excluded.enabled,updated_at=excluded.updated_at,updated_by=excluded.updated_by")
  .bind(r.appId,secret_enc,last4,r.env,r.fee,r.enabled?1:0,Date.now(),r.by,r.gstTo,r.chargePct,r.feeGstPct).run();
 forgetGatewayConfig();
}
