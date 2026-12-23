import {config,database,identity,json} from '@/lib/server';
import {canManageProperty,hostAccess,hostsProperty,sameOrigin} from '@/lib/tenancy';
import {allProperties,forgetProperties} from '@/lib/property-data';
import {photoUrl} from '@/lib/photo-url';
import {platformJob,platformMessage,propertyRecipients} from '@/lib/email/platform';
import {ensureAccounts,validAmount,validDate,validEmail,FULL_SHARE,type AccountHome} from '@/lib/accounts';

type Body=Record<string,any>;
const text=(v:unknown,max:number)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,max):'';
const percent=(share:number)=>+(share/100).toFixed(2)+'%';
const isBill=(v:unknown):v is string=>typeof v==='string'&&v.length<=1_400_000&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v);
const denied=()=>json({error:'Property not found.'},404);
// A person's name for "added by"; the email's first part when no name was saved.
const who=(name:unknown,email:unknown)=>(typeof name==='string'&&name.trim())||(typeof email==='string'&&email?email.split('@')[0]:'');
const inList='IN (SELECT value FROM json_each(?))';

async function investorShare(email:string,propertyId:string){
 const row=await database().prepare("SELECT share FROM property_investors WHERE email=? AND property_id=? AND status='active' AND NOT EXISTS(SELECT 1 FROM property_deletions d WHERE d.property_id=property_investors.property_id)").bind(email,propertyId).first<{share:number}>();
 return row?.share||0;
}
async function homeName(id:string){return (await allProperties(true)).find(p=>p.id===id)?.name||'your property'}

export async function GET(req:Request){
 const user=await identity();if(!user)return json({error:'Please sign in first.'},401);
 await ensureAccounts();const db=database(),url=new URL(req.url),email=user.email.toLowerCase();
 const bill=url.searchParams.get('bill');
 if(bill){
  const row=await db.prepare('SELECT b.data,l.property_id FROM property_ledger_bills b JOIN property_ledger l ON l.id=b.entry_id WHERE b.entry_id=?').bind(bill).first<{data:string;property_id:string}>();
  if(!row||!(await canManageProperty(row.property_id)||await investorShare(email,row.property_id)))return json({error:'Bill not found.'},404);
  const m=/^data:(image\/[a-z]+);base64,(.*)$/.exec(row.data);if(!m)return json({error:'Bill not found.'},404);
  return new Response(Uint8Array.from(atob(m[2]),c=>c.charCodeAt(0)),{headers:{'Content-Type':m[1],'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }
 const manage=url.searchParams.get('view')==='manage',access=await hostAccess();
 // An active investor is a member of that property: they see all of its accounts and can add entries.
 const members=new Set((await db.prepare("SELECT property_id FROM property_investors WHERE email=? AND status='active'").bind(email).all<{property_id:string}>()).results.map(r=>r.property_id));
 if(manage&&access.role==='guest'&&!members.size)return json({error:'Host access required.'},403);
 forgetProperties();// access must follow a removed or transferred home at once, not after the guest cache expires
 const all=await allProperties(true),mine=manage?null:await db.prepare("SELECT property_id,share,status FROM property_investors WHERE email=? AND status IN ('active','invited')").bind(email).all<{property_id:string;share:number;status:string}>();
 const shares=new Map((mine?.results||[]).filter(r=>r.status==='active').map(r=>[r.property_id,r.share]));
 const hosted=(p:(typeof all)[number])=>access.role!=='guest'&&hostsProperty(access,p),homes=all.filter(p=>manage?hosted(p)||members.has(p.id):shares.has(p.id)),ids=JSON.stringify(homes.map(p=>p.id));
 const [settings,entries,investors,payouts,requests,contributions]=await Promise.all([
  db.prepare('SELECT property_id,invested,budget FROM property_account_settings WHERE property_id '+inList).bind(ids).all<{property_id:string;invested:number;budget:number}>(),
  db.prepare('SELECT l.id,l.property_id,l.kind,l.category,l.amount,l.entry_date,l.note,l.repeats,l.repeat_day,l.created_by,l.created_name,l.updated_by,l.updated_name,hp.name AS profile_name,up.name AS updater_profile,EXISTS(SELECT 1 FROM property_ledger_bills b WHERE b.entry_id=l.id) AS bill FROM property_ledger l LEFT JOIN host_profiles hp ON hp.email=l.created_by LEFT JOIN host_profiles up ON up.email=l.updated_by WHERE l.property_id '+inList+' ORDER BY l.entry_date DESC,l.created_at DESC').bind(ids).all<any>(),
  manage?db.prepare("SELECT property_id,email,name,share,status,joined_at FROM property_investors WHERE status IN ('active','invited') AND property_id "+inList+' ORDER BY created_at').bind(ids).all<any>():Promise.resolve({results:[] as any[]}),
  manage?db.prepare('SELECT id,property_id,email,amount,paid_on,note FROM investor_payouts WHERE property_id '+inList+' ORDER BY paid_on DESC').bind(ids).all<any>():db.prepare('SELECT id,property_id,email,amount,paid_on,note FROM investor_payouts WHERE email=? AND property_id '+inList+' ORDER BY paid_on DESC').bind(email,ids).all<any>(),
  manage?db.prepare("SELECT id,property_id,email,name,message,created_at FROM investor_requests WHERE status='pending' AND property_id "+inList+' ORDER BY created_at').bind(ids).all<any>():db.prepare("SELECT id,property_id,email,name,message,created_at FROM investor_requests WHERE status='pending' AND email=? ORDER BY created_at").bind(email).all<any>(),
  manage?db.prepare('SELECT id,property_id,email,amount,paid_on,note FROM investor_contributions WHERE property_id '+inList+' ORDER BY paid_on DESC').bind(ids).all<any>():db.prepare('SELECT id,property_id,email,amount,paid_on,note FROM investor_contributions WHERE email=? AND property_id '+inList+' ORDER BY paid_on DESC').bind(email,ids).all<any>()
 ]);
 const set=new Map(settings.results.map(s=>[s.property_id,s]));
 const shape=(p:(typeof all)[number]):AccountHome=>({id:p.id,name:p.name,area:p.area,image:photoUrl(p,0,900),type:p.type||'',company:(p as any).companyName||'Gomzo',invested:set.get(p.id)?.invested||0,budget:manage?set.get(p.id)?.budget||0:0,...(manage?{canManage:access.role==='company_admin'&&hosted(p),canEdit:access.role!=='super_admin'&&(hosted(p)||members.has(p.id))}:{share:shares.get(p.id)})});
 const label=(id:string)=>{const p=all.find(x=>x.id===id);return p?{id,name:p.name,area:p.area,image:photoUrl(p,0,900)}:null};
 return json({
  role:access.role==='guest'?'investor':access.role,user:{name:user.displayName,email},homes:homes.map(shape),
  entries:entries.results.map(e=>({id:e.id,propertyId:e.property_id,kind:e.kind,category:e.category,amount:e.amount,date:e.entry_date,note:e.note,repeat:manage&&!!e.repeats,repeatDay:e.repeat_day,hasBill:!!e.bill,addedBy:who(e.created_name||e.profile_name,e.created_by),editedBy:e.updated_by&&e.updated_by!==e.created_by?who(e.updated_name||e.updater_profile,e.updated_by):''})),
  investors:investors.results.map(i=>({propertyId:i.property_id,email:i.email,name:i.name,share:i.share,status:i.status,joinedAt:i.joined_at})),
  payouts:payouts.results.map(p=>({id:p.id,propertyId:p.property_id,email:p.email,amount:p.amount,date:p.paid_on,note:p.note})),
  contributions:contributions.results.map(p=>({id:p.id,propertyId:p.property_id,email:p.email,amount:p.amount,date:p.paid_on,note:p.note})),
  requests:requests.results.map(r=>({id:r.id,propertyId:r.property_id,email:r.email,name:r.name,message:r.message,createdAt:r.created_at,home:label(r.property_id)?.name||''})),
  ...(manage?{}:{
   invites:(mine?.results||[]).filter(r=>r.status==='invited').map(r=>({share:r.share,home:label(r.property_id)})).filter(r=>r.home),
   // Only homes that are already public on Gomzo can be asked for by name.
   open:all.filter(p=>p.active!==false&&!(mine?.results||[]).some(r=>r.property_id===p.id)).map(p=>({id:p.id,name:p.name,area:p.area})),
  }),
 });
}

export async function POST(req:Request){
 if(!sameOrigin(req))return json({error:'Open Gomzo to make this change.'},403);
 const user=await identity();if(!user)return json({error:'Please sign in first.'},401);
 let b:Body;try{b=await req.json()}catch{return json({error:'Invalid request.'},400)}
 if(!b||typeof b!=='object'||Array.isArray(b))return json({error:'Invalid request.'},400);
 await ensureAccounts();const db=database(),me=user.email.toLowerCase(),now=Date.now(),id=typeof b.id==='string'?b.id:'',propertyId=typeof b.propertyId==='string'?b.propertyId:'';

 // ---- Anyone signed in with Google ----
 if(b.action==='invite.answer'){
  const status=b.accept===true?'active':'declined';
  const r=await db.prepare("UPDATE property_investors SET status=?,joined_at=? WHERE property_id=? AND email=? AND status='invited'").bind(status,now,propertyId,me).run();
  return r.meta.changes?json({ok:true}):json({error:'This invitation is no longer available.'},409);
 }
 if(b.action==='request.create')return json({error:'Only the host can invite you. Ask them to send an invitation to '+me+'.'},403);
 if(false){
  const home=(await allProperties(false)).find(p=>p.id===propertyId);if(!home)return json({error:'Choose a property.'},404);
  if(await db.prepare("SELECT 1 FROM property_investors WHERE property_id=? AND email=? AND status IN ('active','invited')").bind(propertyId,me).first())return json({error:'You already have access or an invitation for this property.'},409);
  const recent=await db.prepare('SELECT COUNT(*) AS n FROM investor_requests WHERE email=? AND created_at>?').bind(me,now-86400000).first<{n:number}>();
  if(recent&&recent.n>=5)return json({error:'You have sent 5 requests today. Please try again tomorrow.'},429);
  const message=text(b.message,500),name=text(user.displayName,100)||me;
  const r=await db.prepare("INSERT OR IGNORE INTO investor_requests(id,property_id,email,name,message,created_at) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(),propertyId,me,name,message,now).run();
  if(!r.meta.changes)return json({error:'Your request for this property is already waiting for a reply.'},409);
  const to=new Set(await propertyRecipients(propertyId,(home as any).companyId));const admin=(config().ADMIN_EMAIL||'').toLowerCase();if(admin)to.add(admin);
  const mail=platformMessage('Investor access request for '+home.name,name+' asked to see the accounts of '+home.name+' as an investor. Approve only if you know this person.',{Name:name,Email:me,...(message?{Message:message}:{})},'/analitic#investors');
  if(to.size)await db.batch([...to].map(e=>platformJob(e,mail))).catch(()=>{});
  return json({ok:true},201);
 }

 // ---- Hosts and super admin: every action below checks the property it touches ----
 const access=await hostAccess();
 // Gomzo's super admin can see every property's accounts but cannot change them.
 if(access.role==='super_admin')return json({error:'Gomzo admin can view the accounts but cannot change them. The property host makes changes.'},403);
 const members=new Set((await db.prepare("SELECT property_id FROM property_investors WHERE email=? AND status='active'").bind(me).all<{property_id:string}>()).results.map(r=>r.property_id));
 if(access.role==='guest'&&!members.size)return json({error:'Host access required.'},403);
 // Hosts manage everything; investor members can add and change entries of their property.
 const allowed=async(p:string)=>access.role==='company_admin'&&await canManageProperty(p,access);
 const canEdit=async(p:string)=>members.has(p)?(await investorShare(me,p))>0:allowed(p);

 if(b.action==='entry.save'){
  const myName=text(user.displayName,100);
  const list:Body[]=Array.isArray(b.entries)?b.entries:[];if(!list.length||list.length>60)return json({error:'Add between 1 and 60 entries at a time.'},400);
  const commands:D1PreparedStatement[]=[],checked=new Set<string>();
  for(const e of list){
   if(!e||typeof e!=='object'||typeof e.propertyId!=='string')return json({error:'Choose a property.'},400);
   if(!checked.has(e.propertyId)){if(!await canEdit(e.propertyId))return denied();checked.add(e.propertyId)}
   const category=text(e.category,40),note=text(e.note,200);
   if(!['income','expense'].includes(e.kind))return json({error:'Choose income or expense.'},400);
   if(!category)return json({error:'Choose a category.'},400);
   if(!validAmount(e.amount))return json({error:'Enter an amount above zero.'},400);
   if(!validDate(e.date))return json({error:'Choose a valid date.'},400);
   if(e.bill!==undefined&&e.bill!==null&&!isBill(e.bill))return json({error:'Choose a smaller JPG, PNG or WebP bill photo.'},400);
   const day=Number.isInteger(e.repeatDay)&&e.repeatDay>=1&&e.repeatDay<=31?e.repeatDay:Number(e.date.slice(8));
   let entryId=typeof e.id==='string'?e.id:'';
   if(entryId){
    const old=await db.prepare('SELECT property_id FROM property_ledger WHERE id=?').bind(entryId).first<{property_id:string}>();
    if(!old||!await canEdit(old.property_id))return json({error:'Entry not found.'},404);
    commands.push(db.prepare('UPDATE property_ledger SET property_id=?,kind=?,category=?,amount=?,entry_date=?,note=?,repeats=?,repeat_day=?,updated_at=?,updated_by=?,updated_name=? WHERE id=?').bind(e.propertyId,e.kind,category,e.amount,e.date,note,e.repeat?1:0,day,now,access.email,myName,entryId));
   }else{entryId=crypto.randomUUID();commands.push(db.prepare('INSERT INTO property_ledger(id,property_id,kind,category,amount,entry_date,note,repeats,repeat_day,created_by,created_name,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(entryId,e.propertyId,e.kind,category,e.amount,e.date,note,e.repeat?1:0,day,access.email,myName,now,now))}
   if(e.bill===null)commands.push(db.prepare('DELETE FROM property_ledger_bills WHERE entry_id=?').bind(entryId));
   else if(e.bill)commands.push(db.prepare('INSERT INTO property_ledger_bills(entry_id,data,created_at) VALUES(?,?,?) ON CONFLICT(entry_id) DO UPDATE SET data=excluded.data,created_at=excluded.created_at').bind(entryId,e.bill,now));
  }
  await db.batch(commands);return json({ok:true},201);
 }
 if(b.action==='entry.delete'){
  const row=await db.prepare('SELECT property_id FROM property_ledger WHERE id=?').bind(id).first<{property_id:string}>();
  if(!row||!await canEdit(row.property_id))return json({error:'Entry not found.'},404);
  await db.batch([db.prepare('DELETE FROM property_ledger_bills WHERE entry_id=?').bind(id),db.prepare('DELETE FROM property_ledger WHERE id=?').bind(id)]);return json({ok:true});
 }
 if(b.action==='contribution.delete'){
  const row=await db.prepare('SELECT property_id FROM investor_contributions WHERE id=?').bind(id).first<{property_id:string}>();
  if(!row||!await allowed(row.property_id))return json({error:'Record not found.'},404);
  await db.prepare('DELETE FROM investor_contributions WHERE id=?').bind(id).run();return json({ok:true});
 }
 if(b.action==='payout.delete'){
  const row=await db.prepare('SELECT property_id FROM investor_payouts WHERE id=?').bind(id).first<{property_id:string}>();
  if(!row||!await allowed(row.property_id))return json({error:'Payout not found.'},404);
  await db.prepare('DELETE FROM investor_payouts WHERE id=?').bind(id).run();return json({ok:true});
 }
 if(b.action==='request.review'){
  const row=await db.prepare("SELECT * FROM investor_requests WHERE id=? AND status='pending'").bind(id).first<{property_id:string;email:string;name:string}>();
  if(!row||!await allowed(row.property_id))return json({error:'This request was already reviewed.'},404);
  const home=await homeName(row.property_id);
  if(b.approve!==true){
   await db.batch([db.prepare("UPDATE investor_requests SET status='rejected',reviewed_at=?,reviewed_by=? WHERE id=? AND status='pending'").bind(now,access.email,id),platformJob(row.email,platformMessage('Your request for '+home,'Your request to see the accounts of '+home+' was not approved. Contact the host if you think this is a mistake.',{Property:home},'/',true),'platform-'+crypto.randomUUID(),true)]);
   return json({ok:true});
  }
  const done=await giveShare(row.property_id,row.email,row.name,b.share,'active');if(done)return done;
  await db.batch([db.prepare("UPDATE investor_requests SET status='approved',reviewed_at=?,reviewed_by=? WHERE id=? AND status='pending'").bind(now,access.email,id),platformJob(row.email,platformMessage('You can now see '+home,'Your request was approved. Sign in with '+row.email+' to see the income, expenses and your share.',{Property:home,'Your share':percent(b.share)},'/investor'),'platform-'+crypto.randomUUID(),true)]);
  return json({ok:true});
 }
 if(!await allowed(propertyId))return denied();
 if(b.action==='settings.save'){
  if(!validAmount(b.invested,true)||!validAmount(b.budget,true))return json({error:'Enter amounts as numbers.'},400);
  await db.prepare('INSERT INTO property_account_settings(property_id,invested,budget,updated_by,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(property_id) DO UPDATE SET invested=excluded.invested,budget=excluded.budget,updated_by=excluded.updated_by,updated_at=excluded.updated_at').bind(propertyId,b.invested,b.budget,access.email,now).run();return json({ok:true});
 }
 const email=validEmail(b.email);if(!email)return json({error:'Enter a valid email address.'},400);
 if(b.action==='investor.invite'){
  const name=text(b.name,100);if(name.length<2)return json({error:'Enter the investor’s name.'},400);
  if(await db.prepare("SELECT 1 FROM property_investors WHERE property_id=? AND email=? AND status='active'").bind(propertyId,email).first())return json({error:'This person is already an investor in this property.'},409);
  const done=await giveShare(propertyId,email,name,b.share,'invited');if(done)return done;
  const home=await homeName(propertyId);
  await platformJob(email,platformMessage('You’re invited to see the accounts of '+home,'Hi '+name+', you’ve been added as an investor in '+home+' on Gomzo. Sign in with Google using '+email+' and accept to see its income, expenses and your share every month.',{Property:home,'Your share':percent(b.share),'Sign in with':email},'/investor')).run();
  return json({ok:true},201);
 }
 const current=await db.prepare("SELECT name,status FROM property_investors WHERE property_id=? AND email=? AND status IN ('active','invited')").bind(propertyId,email).first<{name:string;status:'active'|'invited'}>();
 if(!current)return json({error:'Investor not found.'},404);
 if(b.action==='investor.resend'){
  if(current.status!=='invited')return json({error:'This person has already accepted.'},409);
  const sent=await db.prepare("SELECT COUNT(*) AS n FROM platform_emails WHERE recipient=? AND subject LIKE 'You’re invited to see the accounts%' AND created_at>?").bind(email,now-3600000).first<{n:number}>().catch(()=>null);
  if(sent&&sent.n>=3)return json({error:'The invitation was sent 3 times in the last hour. Please wait a little.'},429);
  const home=await homeName(propertyId),row=await db.prepare('SELECT share FROM property_investors WHERE property_id=? AND email=?').bind(propertyId,email).first<{share:number}>();
  await platformJob(email,platformMessage('You’re invited to see the accounts of '+home,'Hi '+current.name+', you’ve been added as an investor in '+home+' on Gomzo. Sign in with Google using '+email+' and accept to see its income, expenses and your share every month.',{Property:home,'Your share':percent(row?.share||0),'Sign in with':email},'/investor')).run();
  return json({ok:true});
 }
 if(b.action==='investor.update'){const name=text(b.name,100);if(name.length<2)return json({error:'Enter the investor’s name.'},400);return await giveShare(propertyId,email,name,b.share,current.status)||json({ok:true})}
 if(b.action==='investor.remove'){await db.prepare("UPDATE property_investors SET status='removed' WHERE property_id=? AND email=?").bind(propertyId,email).run();return json({ok:true})}
 if(b.action==='contribution.save'){
  if(!validAmount(b.amount))return json({error:'Enter an amount above zero.'},400);if(!validDate(b.date))return json({error:'Choose a valid date.'},400);
  await db.prepare('INSERT INTO investor_contributions(id,property_id,email,amount,paid_on,note,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),propertyId,email,b.amount,b.date,text(b.note,200),access.email,now).run();return json({ok:true},201);
 }
 if(b.action==='payout.save'){
  if(!validAmount(b.amount))return json({error:'Enter an amount above zero.'},400);if(!validDate(b.date))return json({error:'Choose a valid date.'},400);
  await db.prepare('INSERT INTO investor_payouts(id,property_id,email,amount,paid_on,note,created_by,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),propertyId,email,b.amount,b.date,text(b.note,200),access.email,now).run();return json({ok:true},201);
 }
 return json({error:'Unknown action.'},400);

 // Adds or changes one share. The total check runs inside the same statement, so two hosts saving together cannot pass 100%.
 async function giveShare(home:string,who:string,name:string,share:unknown,status:'active'|'invited'){
  if(!Number.isInteger(share)||(share as number)<1||(share as number)>FULL_SHARE)return json({error:'Enter a share between 0.01% and 100%.'},400);
  const r=await db.prepare("INSERT INTO property_investors(property_id,email,name,share,status,invited_by,created_at,joined_at) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COALESCE(SUM(share),0) FROM property_investors WHERE property_id=? AND email<>? AND status IN ('active','invited'))+?<=10000 ON CONFLICT(property_id,email) DO UPDATE SET name=excluded.name,share=excluded.share,status=excluded.status,joined_at=COALESCE(property_investors.joined_at,excluded.joined_at)").bind(home,who,name,share,status,access.email,now,status==='active'?now:null,home,who,share).run();
  return r.meta.changes?null:json({error:'Shares cannot add up to more than 100% for one property.'},409);
 }
}
