import {database} from './server';
import {ensureTenancy} from './tenancy';

/*
 Property accounts: income, expenses, investors and payouts for each home.
 Who sees what:
  - Super admin: every home.
  - Company admin / co-host: the homes they manage (same rule as the rest of the dashboard).
  - Investor: read-only, only the homes where their share is active, and only their own payouts.
 Money is stored in paise and shares in basis points (100% = 10000), so sums stay exact.
*/
export const FULL_SHARE=10000;
export const EXPENSE_CATEGORIES=['Maintenance','Electricity','Water','Cleaning','Repairs','Internet','Rent','EMI','Staff','Commission','Supplies','Furniture','Tax','Insurance','Other'];
export const INCOME_CATEGORIES=['Gomzo bookings','Airbnb','Booking.com','Direct booking','Monthly rent','Other'];
export type Entry={id:string;propertyId:string;kind:'income'|'expense';category:string;amount:number;date:string;note:string;repeat:boolean;repeatDay:number;hasBill:boolean;addedBy?:string;editedBy?:string};
export type Investor={propertyId:string;email:string;name:string;share:number;status:'invited'|'active';joinedAt:number|null;kind?:'team'|'partner'|'investor';you?:boolean};
export type Contribution={id:string;propertyId:string;email:string;amount:number;date:string;note:string};
export type Payout={id:string;propertyId:string;email:string;amount:number;date:string;note:string};
export type AccessRequest={id:string;propertyId:string;email:string;name:string;message:string;createdAt:number};
export type AccountHome={id:string;name:string;area:string;image:string;type:string;company:string;invested:number;budget:number;share?:number;equalShares?:boolean;lead?:boolean;canManage?:boolean;canEdit?:boolean};

let ready=false;
export async function ensureAccounts(){
 if(ready)return;await ensureTenancy();const db=database();
 await db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS property_ledger(id TEXT PRIMARY KEY,property_id TEXT NOT NULL,kind TEXT NOT NULL,category TEXT NOT NULL,amount INTEGER NOT NULL,entry_date TEXT NOT NULL,note TEXT NOT NULL DEFAULT \'\',repeats INTEGER NOT NULL DEFAULT 0,repeat_day INTEGER NOT NULL DEFAULT 0,created_by TEXT NOT NULL,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL)'),
  db.prepare('CREATE INDEX IF NOT EXISTS property_ledger_home ON property_ledger(property_id,entry_date)'),
  db.prepare('CREATE TABLE IF NOT EXISTS property_ledger_bills(entry_id TEXT PRIMARY KEY,data TEXT NOT NULL,created_at INTEGER NOT NULL)'),
  db.prepare('CREATE TABLE IF NOT EXISTS property_account_settings(property_id TEXT PRIMARY KEY,invested INTEGER NOT NULL DEFAULT 0,budget INTEGER NOT NULL DEFAULT 0,updated_by TEXT NOT NULL,updated_at INTEGER NOT NULL)'),
  db.prepare('CREATE TABLE IF NOT EXISTS property_investors(property_id TEXT NOT NULL,email TEXT NOT NULL,name TEXT NOT NULL,share INTEGER NOT NULL,status TEXT NOT NULL,invited_by TEXT NOT NULL,created_at INTEGER NOT NULL,joined_at INTEGER,PRIMARY KEY(property_id,email))'),
  db.prepare('CREATE INDEX IF NOT EXISTS property_investors_email ON property_investors(email,status)'),
  db.prepare('CREATE TABLE IF NOT EXISTS investor_payouts(id TEXT PRIMARY KEY,property_id TEXT NOT NULL,email TEXT NOT NULL,amount INTEGER NOT NULL,paid_on TEXT NOT NULL,note TEXT NOT NULL DEFAULT \'\',created_by TEXT NOT NULL,created_at INTEGER NOT NULL)'),
  db.prepare('CREATE INDEX IF NOT EXISTS investor_payouts_home ON investor_payouts(property_id,email)'),
  // Money each investor has put into the property, against their share of the total investment.
  db.prepare("CREATE TABLE IF NOT EXISTS investor_contributions(id TEXT PRIMARY KEY,property_id TEXT NOT NULL,email TEXT NOT NULL,amount INTEGER NOT NULL,paid_on TEXT NOT NULL,note TEXT NOT NULL DEFAULT '',created_by TEXT NOT NULL,created_at INTEGER NOT NULL)"),
  db.prepare('CREATE INDEX IF NOT EXISTS investor_contributions_home ON investor_contributions(property_id,email)'),
  db.prepare("CREATE TABLE IF NOT EXISTS investor_requests(id TEXT PRIMARY KEY,property_id TEXT NOT NULL,email TEXT NOT NULL,name TEXT NOT NULL,message TEXT NOT NULL DEFAULT '',status TEXT NOT NULL DEFAULT 'pending',created_at INTEGER NOT NULL,reviewed_at INTEGER,reviewed_by TEXT)"),
  db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS investor_requests_pending ON investor_requests(property_id,email) WHERE status='pending'"),
 ]);
 // Who added and last changed each entry, by name (older databases get the columns here).
 const have=new Set((await db.prepare("SELECT name FROM pragma_table_info('property_ledger')").all<{name:string}>()).results.map(r=>r.name));
 await Promise.all(['created_name TEXT NOT NULL DEFAULT \'\'','updated_by TEXT NOT NULL DEFAULT \'\'','updated_name TEXT NOT NULL DEFAULT \'\''].filter(c=>!have.has(c.split(' ')[0])).map(c=>db.prepare('ALTER TABLE property_ledger ADD COLUMN '+c).run().catch(()=>null)));
 ready=true;
}

export const validDate=(v:unknown):v is string=>{if(typeof v!=='string'||!/^20\d\d-\d\d-\d\d$/.test(v))return false;const d=new Date(v+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v};
export const validEmail=(v:unknown)=>{const e=typeof v==='string'?v.trim().toLowerCase():'';return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)&&e.length<=254?e:''};
export const validAmount=(v:unknown,zero=false):v is number=>Number.isSafeInteger(v)&&(v as number)>=(zero?0:1)&&(v as number)<=1e13;
