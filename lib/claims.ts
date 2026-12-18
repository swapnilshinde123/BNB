import {database,config} from './server';
import {ensureTenancy,type HostAccess} from './tenancy';
import {PLATFORM_COMPANY} from './payments';

/*
 Host insurance claims (the ₹2 lakh Gomzo host cover).
 Flow, as on other stay platforms: the host files within 14 days of check-out for a Gomzo booking,
 with photos and an amount; Gomzo reviews, contacts the guest, may ask for more information,
 then approves (with an amount), rejects, and marks the approved amount paid.
*/
export const CLAIM_WINDOW_DAYS=14;
export const CLAIM_CAP=200000;
export const MAX_FILES=12;
export const MIN_PHOTOS=2;
export const MAX_FILE_CHARS=1_400_000; // one compressed photo as a data URL

export const CLAIM_CATEGORIES=[
 ['damage','Damage to the home or furniture'],
 ['missing','Missing or stolen items'],
 ['cleaning','Extra cleaning beyond normal use'],
 ['appliance','Broken appliance or electronics'],
 ['other','Something else'],
] as const;
export type ClaimCategory=typeof CLAIM_CATEGORIES[number][0];

export const CLAIM_STATUSES=['submitted','under_review','info_needed','approved','rejected','paid','withdrawn'] as const;
export type ClaimStatus=typeof CLAIM_STATUSES[number];
export const OPEN_STATUSES:ClaimStatus[]=['submitted','under_review','info_needed'];

export type ClaimEvent={at:number;by:string;status:ClaimStatus;note:string};

let ready=false;
export async function ensureClaims(){
 if(ready)return;await ensureTenancy();const db=database();
 await db.batch([
  db.prepare(`CREATE TABLE IF NOT EXISTS insurance_claims(id TEXT PRIMARY KEY,company_id TEXT NOT NULL,property_id TEXT NOT NULL,booking_id TEXT NOT NULL,guest_name TEXT NOT NULL DEFAULT '',check_in TEXT NOT NULL DEFAULT '',check_out TEXT NOT NULL DEFAULT '',category TEXT NOT NULL,incident_date TEXT NOT NULL,description TEXT NOT NULL,amount INTEGER NOT NULL,approved_amount INTEGER,status TEXT NOT NULL,admin_note TEXT NOT NULL DEFAULT '',host_email TEXT NOT NULL,history TEXT NOT NULL DEFAULT '[]',created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL)`),
  db.prepare('CREATE INDEX IF NOT EXISTS insurance_claims_company ON insurance_claims(company_id,created_at)'),
  db.prepare('CREATE UNIQUE INDEX IF NOT EXISTS insurance_claims_open_booking ON insurance_claims(booking_id) WHERE status NOT IN (\'rejected\',\'withdrawn\')'),
  db.prepare('CREATE TABLE IF NOT EXISTS insurance_claim_files(id TEXT PRIMARY KEY,claim_id TEXT NOT NULL,kind TEXT NOT NULL,data TEXT NOT NULL,added_by TEXT NOT NULL,created_at INTEGER NOT NULL)'),
  db.prepare('CREATE INDEX IF NOT EXISTS insurance_claim_files_claim ON insurance_claim_files(claim_id)'),
 ]);
 ready=true;
}

export const companyOf=(a:HostAccess)=>a.role==='super_admin'?null:a.companyId||PLATFORM_COMPANY;
export const adminEmail=()=>(config().ADMIN_EMAIL||'').toLowerCase();

const dayMs=86400000;
const istToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
/** A Gomzo booking can be claimed from check-in until 14 days after check-out. */
export function claimWindow(checkIn:string,checkOut:string,today=istToday()){
 const last=new Date(Date.parse(checkOut+'T00:00:00Z')+CLAIM_WINDOW_DAYS*dayMs).toISOString().slice(0,10);
 return {open:today>=checkIn&&today<=last,last,started:today>=checkIn};
}

export function validPhoto(v:unknown):v is string{return typeof v==='string'&&v.length<=MAX_FILE_CHARS&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)}
export const cleanText=(v:unknown,max:number)=>typeof v==='string'?v.replace(/\s+\n/g,'\n').trim().slice(0,max):'';
export const statusLabel:Record<ClaimStatus,string>={submitted:'Submitted',under_review:'Under review',info_needed:'More info needed',approved:'Approved',rejected:'Not approved',paid:'Paid',withdrawn:'Withdrawn'};
