import {database,json,identity} from '@/lib/server';
import {hostAccess,sameOrigin,canManageProperty,type HostAccess} from '@/lib/tenancy';
import {allProperties} from '@/lib/property-data';
import {PLATFORM_COMPANY} from '@/lib/payments';
import {platformMessage,platformJob,propertyRecipients} from '@/lib/email/platform';
import {ensureClaims,claimWindow,validPhoto,cleanText,CLAIM_CAP,CLAIM_CATEGORIES,CLAIM_STATUSES,MAX_FILES,MIN_PHOTOS,OPEN_STATUSES,adminEmail,statusLabel,type ClaimEvent,type ClaimStatus} from '@/lib/claims';

type Row={id:string;company_id:string;property_id:string;booking_id:string;guest_name:string;check_in:string;check_out:string;category:string;incident_date:string;description:string;amount:number;approved_amount:number|null;status:ClaimStatus;admin_note:string;host_email:string;history:string;created_at:number;updated_at:number};
const rupees=(n:number)=>'₹'+n.toLocaleString('en-IN');
const istToday=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());

async function access(){const a=await hostAccess();return a.role==='guest'?null:a}
async function companyFor(propertyId:string){const g=await database().prepare('SELECT company_id FROM property_governance WHERE property_id=?').bind(propertyId).first<{company_id:string}>();return g?.company_id||PLATFORM_COMPANY}
async function visible(a:HostAccess,row:Row){return a.role==='super_admin'||await canManageProperty(row.property_id,a)}
async function names(){const all=await allProperties(true);return new Map(all.map(p=>[p.id,p.name]))}
function shape(r:Row,home:string,files:{id:string;kind:string;added_by:string;created_at:number}[]=[]){
 return {id:r.id,propertyId:r.property_id,propertyName:home,bookingId:r.booking_id,guestName:r.guest_name,checkIn:r.check_in,checkOut:r.check_out,category:r.category,incidentDate:r.incident_date,description:r.description,amount:r.amount,approvedAmount:r.approved_amount,status:r.status,adminNote:r.admin_note,hostEmail:r.host_email,history:JSON.parse(r.history||'[]') as ClaimEvent[],createdAt:r.created_at,updatedAt:r.updated_at,files:files.map(f=>({id:f.id,kind:f.kind,addedBy:f.added_by,createdAt:f.created_at}))};
}
async function notify(r:Row,home:string,subject:string,description:string,toAdmin:boolean,toHost:boolean){
 const details={Home:home,'Claim':r.id.slice(0,8).toUpperCase(),'Amount claimed':rupees(r.amount),Status:statusLabel[r.status],...(r.approved_amount!=null?{'Approved amount':rupees(r.approved_amount)}:{}),...(r.admin_note?{'Note from Gomzo':r.admin_note}:{})};
 const msg=platformMessage(subject,description,details,'/?section=claims');
 const to=new Set<string>();if(toAdmin&&adminEmail())to.add(adminEmail());
 if(toHost){to.add(r.host_email);if(r.company_id!==PLATFORM_COMPANY)for(const e of await propertyRecipients(r.property_id,r.company_id).catch(()=>[]))to.add(e)}
 const jobs=[...to].filter(Boolean).map(e=>platformJob(e,msg));if(jobs.length)await database().batch(jobs).catch(()=>{});
}

export async function GET(req:Request){
 const a=await access();if(!a)return json({error:'Host access required.'},403);
 await ensureClaims();const db=database(),url=new URL(req.url);
 // One photo or receipt, for the claim's host or the super admin.
 const fileId=url.searchParams.get('file');
 if(fileId){
  const f=await db.prepare('SELECT f.data,c.* FROM insurance_claim_files f JOIN insurance_claims c ON c.id=f.claim_id WHERE f.id=?').bind(fileId).first<Row&{data:string}>();
  if(!f||!await visible(a,f))return json({error:'Not found.'},404);
  const m=/^data:(image\/[a-z]+);base64,(.*)$/.exec(f.data);if(!m)return json({error:'Not found.'},404);
  const bin=Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0));
  return new Response(bin,{headers:{'Content-Type':m[1],'Cache-Control':'private, max-age=86400','X-Content-Type-Options':'nosniff'}});
 }
 // Gomzo bookings this host can still claim for.
 if(url.searchParams.get('eligible')){
  const today=istToday(),from=new Date(Date.parse(today+'T00:00:00Z')-14*86400000).toISOString().slice(0,10);
  const rows=await db.prepare("SELECT b.id,b.property_id,b.name,b.check_in,b.check_out FROM bookings b WHERE b.source='website' AND b.status='confirmed' AND b.check_in<=? AND b.check_out>=? AND NOT EXISTS(SELECT 1 FROM insurance_claims c WHERE c.booking_id=b.id AND c.status NOT IN ('rejected','withdrawn')) ORDER BY b.check_out DESC LIMIT 100").bind(today,from).all<{id:string;property_id:string;name:string;check_in:string;check_out:string}>();
  const homes=await names(),out=[];
  for(const b of rows.results)if(await canManageProperty(b.property_id,a))out.push({id:b.id,propertyId:b.property_id,propertyName:homes.get(b.property_id)||b.property_id,guestName:b.name,checkIn:b.check_in,checkOut:b.check_out,lastDay:claimWindow(b.check_in,b.check_out).last});
  return json(out);
 }
 const homes=await names(),id=url.searchParams.get('id');
 if(id){
  const r=await db.prepare('SELECT * FROM insurance_claims WHERE id=?').bind(id).first<Row>();if(!r||!await visible(a,r))return json({error:'Not found.'},404);
  const files=await db.prepare('SELECT id,kind,added_by,created_at FROM insurance_claim_files WHERE claim_id=? ORDER BY created_at').bind(id).all<{id:string;kind:string;added_by:string;created_at:number}>();
  return json(shape(r,homes.get(r.property_id)||r.property_id,files.results));
 }
 const rows=a.role==='super_admin'?await db.prepare('SELECT * FROM insurance_claims ORDER BY created_at DESC LIMIT 300').all<Row>():await db.prepare('SELECT * FROM insurance_claims ORDER BY created_at DESC LIMIT 300').all<Row>().then(async r=>({results:(await Promise.all(r.results.map(async x=>await visible(a,x)?x:null))).filter(Boolean) as Row[]}));
 return json(rows.results.map(r=>shape(r,homes.get(r.property_id)||r.property_id)));
}

export async function POST(req:Request){
 if(!sameOrigin(req))return json({error:'Open the host dashboard.'},403);
 const a=await access(),u=await identity();if(!a||!u)return json({error:'Host access required.'},403);
 let b:any;try{b=await req.json()}catch{return json({error:'Invalid request.'},400)}
 await ensureClaims();const db=database();
 const booking=await db.prepare("SELECT id,property_id,name,check_in,check_out,source,status FROM bookings WHERE id=?").bind(String(b.bookingId||'')).first<{id:string;property_id:string;name:string;check_in:string;check_out:string;source:string;status:string}>();
 if(!booking||!await canManageProperty(booking.property_id,a))return json({error:'Choose one of your Gomzo bookings.'},400);
 if(booking.source!=='website'||booking.status!=='confirmed')return json({error:'Only confirmed bookings made through Gomzo are covered. Airbnb, Booking.com, direct and offline stays are not covered.'},400);
 const w=claimWindow(booking.check_in,booking.check_out);
 if(!w.started)return json({error:'You can file a claim once the stay has started.'},400);
 if(!w.open)return json({error:`Claims for this stay had to be filed by ${w.last}. Contact Gomzo customer care if you need help.`},400);
 const category=String(b.category||'');if(!CLAIM_CATEGORIES.some(([k])=>k===category))return json({error:'Choose what happened.'},400);
 const incident=String(b.incidentDate||'');if(!/^\d{4}-\d{2}-\d{2}$/.test(incident)||incident<booking.check_in||incident>w.last)return json({error:'The date must be during the stay or soon after check-out.'},400);
 const description=cleanText(b.description,3000);if(description.length<30)return json({error:'Describe what happened in at least 30 characters: what was damaged or missing, and how you found it.'},400);
 const amount=Math.round(Number(b.amount));if(!Number.isFinite(amount)||amount<100||amount>CLAIM_CAP)return json({error:`Enter the amount you are claiming, between ₹100 and ${rupees(CLAIM_CAP)}.`},400);
 const photos=Array.isArray(b.photos)?b.photos:[],receipts=Array.isArray(b.receipts)?b.receipts:[];
 if(photos.length<MIN_PHOTOS)return json({error:`Add at least ${MIN_PHOTOS} clear photos of the damage.`},400);
 if(photos.length+receipts.length>MAX_FILES)return json({error:`Add up to ${MAX_FILES} photos and receipts in total.`},400);
 if(![...photos,...receipts].every(validPhoto))return json({error:'One of the photos could not be read. Please add it again.'},400);
 if(b.declaration!==true)return json({error:'Please confirm the details are true.'},400);
 const id=crypto.randomUUID(),now=Date.now(),company=await companyFor(booking.property_id);
 const history:ClaimEvent[]=[{at:now,by:u.email,status:'submitted',note:'Claim filed by host.'}];
 // Claim row first, then the photos a few at a time so no single database request gets too large.
 try{await db.prepare('INSERT INTO insurance_claims(id,company_id,property_id,booking_id,guest_name,check_in,check_out,category,incident_date,description,amount,status,host_email,history,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,company,booking.property_id,booking.id,booking.name,booking.check_in,booking.check_out,category,incident,description,amount,'submitted',u.email.toLowerCase(),JSON.stringify(history),now,now).run()}
 catch{return json({error:'A claim is already open for this booking.'},409)}
 const files=[...photos.map((p:string)=>['photo',p]),...receipts.map((p:string)=>['receipt',p])] as [string,string][];
 try{for(let k=0;k<files.length;k+=3)await db.batch(files.slice(k,k+3).map(([kind,data],n)=>db.prepare('INSERT INTO insurance_claim_files(id,claim_id,kind,data,added_by,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),id,kind,data,u.email,now+k+n)))}
 catch{await db.batch([db.prepare('DELETE FROM insurance_claim_files WHERE claim_id=?').bind(id),db.prepare('DELETE FROM insurance_claims WHERE id=?').bind(id)]).catch(()=>{});return json({error:'The photos could not be saved. Try fewer or smaller photos.'},500)}
 const r=await db.prepare('SELECT * FROM insurance_claims WHERE id=?').bind(id).first<Row>(),home=(await names()).get(booking.property_id)||booking.property_id;
 if(r)await notify(r,home,'New insurance claim','A host filed a damage claim for a Gomzo stay. Review the photos and contact the guest.',true,false);
 return json({ok:true,id});
}

export async function PATCH(req:Request){
 if(!sameOrigin(req))return json({error:'Open the host dashboard.'},403);
 const a=await access(),u=await identity();if(!a||!u)return json({error:'Host access required.'},403);
 let b:any;try{b=await req.json()}catch{return json({error:'Invalid request.'},400)}
 await ensureClaims();const db=database();
 const r=await db.prepare('SELECT * FROM insurance_claims WHERE id=?').bind(String(b.id||'')).first<Row>();if(!r||!await visible(a,r))return json({error:'Claim not found.'},404);
 const history=JSON.parse(r.history||'[]') as ClaimEvent[],now=Date.now(),home=(await names()).get(r.property_id)||r.property_id;
 if(a.role==='super_admin'&&b.action==='review'){
  const status=String(b.status||'') as ClaimStatus;if(!CLAIM_STATUSES.includes(status)||status==='withdrawn')return json({error:'Choose a status.'},400);
  const note=cleanText(b.note,1500);
  if((status==='info_needed'||status==='rejected')&&note.length<5)return json({error:'Add a note telling the host what is needed or why.'},400);
  let approved=r.approved_amount;
  if(status==='approved'||status==='paid'){approved=Math.round(Number(b.approvedAmount??r.approved_amount));if(!Number.isFinite(approved)||approved<0||approved>Math.min(CLAIM_CAP,r.amount))return json({error:`Approved amount must be between ₹0 and ${rupees(Math.min(CLAIM_CAP,r.amount))}.`},400)}
  history.push({at:now,by:u.email,status,note:note||statusLabel[status]});
  await db.prepare('UPDATE insurance_claims SET status=?,approved_amount=?,admin_note=?,history=?,updated_at=? WHERE id=?').bind(status,approved,note||r.admin_note,JSON.stringify(history),now,r.id).run();
  const next={...r,status,approved_amount:approved,admin_note:note||r.admin_note};
  const text:Record<string,string>={under_review:'Gomzo is reviewing your claim and will contact the guest.',info_needed:'Gomzo needs a little more information. Open the claim to reply and add photos or receipts.',approved:'Your claim was approved.',rejected:'Your claim was not approved. See the note from Gomzo.',paid:'The approved amount has been paid.',submitted:'Your claim was moved back to submitted.'};
  await notify(next,home,'Insurance claim: '+statusLabel[status],text[status]||'Your claim was updated.',false,true);
  return json({ok:true});
 }
 // Host side: reply with more information, or withdraw an open claim.
 if(b.action==='withdraw'){
  if(!OPEN_STATUSES.includes(r.status))return json({error:'This claim can no longer be withdrawn.'},400);
  history.push({at:now,by:u.email,status:'withdrawn',note:'Withdrawn by host.'});
  await db.prepare("UPDATE insurance_claims SET status='withdrawn',history=?,updated_at=? WHERE id=?").bind(JSON.stringify(history),now,r.id).run();
  return json({ok:true});
 }
 if(b.action==='reply'){
  if(!['info_needed','submitted','under_review'].includes(r.status))return json({error:'This claim is closed.'},400);
  const note=cleanText(b.note,2000),files=Array.isArray(b.files)?b.files:[];
  if(note.length<5&&!files.length)return json({error:'Write a reply or add photos.'},400);
  const count=await db.prepare('SELECT COUNT(*) n FROM insurance_claim_files WHERE claim_id=?').bind(r.id).first<{n:number}>();
  if((count?.n||0)+files.length>MAX_FILES+6)return json({error:'This claim already has the most files allowed.'},400);
  if(!files.every(validPhoto))return json({error:'One of the photos could not be read. Please add it again.'},400);
  history.push({at:now,by:u.email,status:'submitted',note:note||`Added ${files.length} file${files.length===1?'':'s'}.`});
  for(let k=0;k<files.length;k+=3)await db.batch(files.slice(k,k+3).map((p:string,n:number)=>db.prepare('INSERT INTO insurance_claim_files(id,claim_id,kind,data,added_by,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),r.id,'photo',p,u.email,now+k+n)));
  await db.prepare("UPDATE insurance_claims SET status='submitted',history=?,updated_at=? WHERE id=?").bind(JSON.stringify(history),now,r.id).run();
  await notify({...r,status:'submitted'},home,'Host replied on an insurance claim','The host added information to a claim that needed more details.',true,false);
  return json({ok:true});
 }
 return json({error:'Unknown action.'},400);
}
