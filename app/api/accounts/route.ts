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
// A home with no host company is run by Gomzo itself.
async function gomzoOwn(id:string){const db=database();return !await db.prepare('SELECT 1 FROM property_governance WHERE property_id=?').bind(id).first()&&!await db.prepare('SELECT 1 FROM property_deletions WHERE property_id=?').bind(id).first()&&(await allProperties(true)).some(p=>p.id===id)}
// Everyone with host access to a property: Gomzo itself for its own homes, the company's team, and partners added to that home.
async function hostsOf(id:string){const db=database();const [team,partners]=await Promise.all([db.prepare('SELECT m.email FROM host_members m JOIN property_governance g ON g.company_id=m.company_id WHERE g.property_id=? AND m.active=1').bind(id).all<{email:string}>(),db.prepare('SELECT email FROM property_hosts WHERE property_id=? AND active=1').bind(id).all<{email:string}>()]);const t=new Set(team.results.map(r=>r.email.toLowerCase()));const admin=(config().ADMIN_EMAIL||'').toLowerCase();if(admin&&await gomzoOwn(id))t.add(admin);return {team:t,partners:new Set(partners.results.map(r=>r.email.toLowerCase()))}}
/** The partners of each property with their share. Until anyone sets a share by hand, the active partners split 100% equally
 *  (a Gomzo home with no partners is 100% Gomzo). */
async function partnersOf(ids:string[],own:Set<string>){
 const db=database(),list=JSON.stringify(ids),admin=(config().ADMIN_EMAIL||'').toLowerCase();
 const [inv,team,partners]=await Promise.all([
  db.prepare("SELECT property_id,email,name,share,status,joined_at FROM property_investors WHERE status IN ('active','invited') AND property_id "+inList+' ORDER BY created_at').bind(list).all<any>(),
  db.prepare('SELECT g.property_id,m.email,hp.name,m.joined_at FROM property_governance g JOIN host_members m ON m.company_id=g.company_id AND m.active=1 LEFT JOIN host_profiles hp ON hp.email=m.email WHERE g.property_id '+inList+' ORDER BY m.joined_at').bind(list).all<any>(),
  db.prepare('SELECT h.property_id,h.email,hp.name,h.added_at AS joined_at FROM property_hosts h LEFT JOIN host_profiles hp ON hp.email=h.email WHERE h.active=1 AND h.property_id '+inList+' ORDER BY h.added_at').bind(list).all<any>()]);
 const out=new Map<string,Map<string,any>>(ids.map(id=>[id,new Map()]));
 const put=(r:any,kind:string)=>{const m=out.get(r.property_id);if(!m)return;const e=String(r.email).toLowerCase();if(!m.has(e))m.set(e,{property_id:r.property_id,email:e,name:r.name||e.split('@')[0],share:0,status:'active',joined_at:r.joined_at??null,kind})};
 for(const id of ids)if(own.has(id)&&admin)put({property_id:id,email:admin,name:'Gomzo'},'team');
 for(const r of team.results)put(r,'team');for(const r of partners.results)put(r,'partner');
 for(const r of inv.results){const m=out.get(r.property_id);if(!m)continue;const e=String(r.email).toLowerCase(),old=m.get(e);m.set(e,{...(old||{}),property_id:r.property_id,email:e,name:old?.kind==='team'&&e===admin?'Gomzo':r.name,share:r.share,status:r.status,joined_at:r.joined_at??old?.joined_at??null,kind:old?.kind||'investor'})}
 const res=new Map<string,{people:any[];custom:boolean}>();
 for(const [id,m] of out){const people=[...m.values()],custom=people.some(x=>x.share>0);if(!custom){const act=people.filter(x=>x.status==='active');act.forEach((x,i)=>{x.share=Math.floor(10000/act.length)+(i<10000%act.length?1:0)})}res.set(id,{people,custom})}
 return res;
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
 const manage=url.searchParams.get('view')==='manage';
 forgetProperties();// access must follow a removed or transferred home at once, not after the guest cache expires
 // Access, memberships and the property list do not depend on each other: load them together.
 const [access,memberRows,all]=await Promise.all([hostAccess(),db.prepare("SELECT property_id FROM property_investors WHERE email=? AND status='active'").bind(email).all<{property_id:string}>(),allProperties(true)]);
 // An active investor is a member of that property: they see all of its accounts and can add entries.
 const members=new Set(memberRows.results.map(r=>r.property_id));
 if(manage&&access.role==='guest'&&!members.size)return json({error:'Host access required.'},403);
 const mine=manage?null:await db.prepare("SELECT property_id,share,status FROM property_investors WHERE email=? AND status IN ('active','invited')").bind(email).all<{property_id:string;share:number;status:string}>();
 const shares=new Map((mine?.results||[]).filter(r=>r.status==='active').map(r=>[r.property_id,r.share]));
 const hosted=(p:(typeof all)[number])=>access.role!=='guest'&&hostsProperty(access,p),manageable=(p:(typeof all)[number])=>access.role==='company_admin'?hosted(p):access.role==='super_admin'&&!(p as any).companyId,homes=all.filter(p=>manage?hosted(p)||members.has(p.id):shares.has(p.id)),ids=JSON.stringify(homes.map(p=>p.id));
 const [settings,entries,investors,payouts,requests,contributions,partnerMap]=await Promise.all([
  db.prepare('SELECT property_id,invested,budget FROM property_account_settings WHERE property_id '+inList).bind(ids).all<{property_id:string;invested:number;budget:number}>(),
  db.prepare('SELECT l.id,l.property_id,l.kind,l.category,l.amount,l.entry_date,l.note,l.repeats,l.repeat_day,l.created_by,l.created_name,l.updated_by,l.updated_name,hp.name AS profile_name,up.name AS updater_profile,EXISTS(SELECT 1 FROM property_ledger_bills b WHERE b.entry_id=l.id) AS bill FROM property_ledger l LEFT JOIN host_profiles hp ON hp.email=l.created_by LEFT JOIN host_profiles up ON up.email=l.updated_by WHERE l.property_id '+inList+' ORDER BY l.entry_date DESC,l.created_at DESC').bind(ids).all<any>(),
  manage?db.prepare("SELECT property_id,email,name,share,status,joined_at FROM property_investors WHERE status IN ('active','invited') AND property_id "+inList+' ORDER BY created_at').bind(ids).all<any>():Promise.resolve({results:[] as any[]}),
  manage?db.prepare('SELECT id,property_id,email,amount,paid_on,note FROM investor_payouts WHERE property_id '+inList+' ORDER BY paid_on DESC').bind(ids).all<any>():db.prepare('SELECT id,property_id,email,amount,paid_on,note FROM investor_payouts WHERE email=? AND property_id '+inList+' ORDER BY paid_on DESC').bind(email,ids).all<any>(),
  manage?db.prepare("SELECT id,property_id,email,name,message,created_at FROM investor_requests WHERE status='pending' AND property_id "+inList+' ORDER BY created_at').bind(ids).all<any>():db.prepare("SELECT id,property_id,email,name,message,created_at FROM investor_requests WHERE status='pending' AND email=? ORDER BY created_at").bind(email).all<any>(),
  manage?db.prepare('SELECT id,property_id,email,amount,paid_on,note FROM investor_contributions WHERE property_id '+inList+' ORDER BY paid_on DESC').bind(ids).all<any>():db.prepare('SELECT id,property_id,email,amount,paid_on,note FROM investor_contributions WHERE email=? AND property_id '+inList+' ORDER BY paid_on DESC').bind(email,ids).all<any>(),
  manage?partnersOf(homes.map(h=>h.id),new Set(homes.filter(h=>!(h as any).companyId).map(h=>h.id))):Promise.resolve(new Map())
 ]);
 const people=new Map<string,any>(),auto=new Set<string>();
 if(manage){for(const [id,v] of partnerMap as Awaited<ReturnType<typeof partnersOf>>){if(!v.custom)auto.add(id);for(const x of v.people)people.set(id+'|'+x.email,x)}}
 else for(const i of investors.results)people.set(i.property_id+'|'+i.email,{...i,kind:'investor'});
 const set=new Map(settings.results.map(s=>[s.property_id,s]));
 const shape=(p:(typeof all)[number]):AccountHome=>({id:p.id,name:p.name,area:p.area,image:photoUrl(p,0,900),type:p.type||'',company:(p as any).companyName||'Gomzo',invested:set.get(p.id)?.invested||0,budget:manage?set.get(p.id)?.budget||0:0,...(manage?{equalShares:auto.has(p.id),lead:access.role==='super_admin'?!(p as any).companyId:access.role==='company_admin'&&!!access.companyId&&(p as any).companyId===access.companyId,canManage:manageable(p),canEdit:manageable(p)||members.has(p.id)}:{share:shares.get(p.id)})});
 const label=(id:string)=>{const p=all.find(x=>x.id===id);return p?{id,name:p.name,area:p.area,image:photoUrl(p,0,900)}:null};
 return json({
  role:access.role==='guest'?'investor':access.role,user:{name:user.displayName,email},homes:homes.map(shape),
  entries:entries.results.map(e=>({id:e.id,propertyId:e.property_id,kind:e.kind,category:e.category,amount:e.amount,date:e.entry_date,note:e.note,repeat:manage&&!!e.repeats,repeatDay:e.repeat_day,hasBill:!!e.bill,addedBy:who(e.created_name||e.profile_name,e.created_by),editedBy:e.updated_by&&e.updated_by!==e.created_by?who(e.updated_name||e.updater_profile,e.updated_by):''})),
  investors:[...people.values()].map(i=>({propertyId:i.property_id,email:i.email,name:i.name,share:i.share,status:i.status,joinedAt:i.joined_at,kind:i.kind,you:i.email===email})),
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
 const members=new Set((await db.prepare("SELECT property_id FROM property_investors WHERE email=? AND status='active'").bind(me).all<{property_id:string}>()).results.map(r=>r.property_id));
 if(access.role==='guest'&&!members.size)return json({error:'Host access required.'},403);
 // Every host of a property manages it fully. Gomzo's super admin manages only Gomzo's own homes and views the rest.
 const allowed=async(p:string)=>access.role==='company_admin'?await canManageProperty(p,access):access.role==='super_admin'&&await gomzoOwn(p);
 // The main host (Gomzo for its own homes, the host company's team for theirs) decides partners and shares; co-hosts manage the rest.
 const lead=async(p:string)=>access.role==='super_admin'?await gomzoOwn(p):access.role==='company_admin'&&!!access.companyId&&!!await db.prepare('SELECT 1 FROM property_governance WHERE property_id=? AND company_id=?').bind(p,access.companyId).first();
 const leadOnly=['split.save','share.transfer','investor.invite','investor.update','investor.remove','investor.resend'];
 const canEdit=async(p:string)=>(members.has(p)&&(await investorShare(me,p))>0)||allowed(p);// a host with 0% share still manages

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
 if(leadOnly.includes(b.action)&&!await lead(propertyId))return json({error:'Only the main host of this property can change partners and shares.'},403);
 if(b.action==='share.transfer'){
  // Move part of one partner's share to another. Everyone's current share is saved first, so nothing else changes.
  const from=validEmail(b.from),to=validEmail(b.to),amount=b.share;
  if(!from||!to||from===to)return json({error:'Choose two different partners.'},400);
  if(!Number.isInteger(amount)||amount<1||amount>FULL_SHARE)return json({error:'Enter a share between 0.01% and 100%.'},400);
  const v=(await partnersOf([propertyId],new Set(await gomzoOwn(propertyId)?[propertyId]:[]))).get(propertyId)!,act=v.people.filter(x=>x.status==='active'),a=act.find(x=>x.email===from),c=act.find(x=>x.email===to);
  if(!a||!c)return json({error:'Partner not found.'},404);
  if(amount>a.share)return json({error:a.name+' has only '+percent(a.share)+' to give.'},409);
  a.share-=amount;c.share+=amount;
  await db.batch(act.map(x=>db.prepare("INSERT INTO property_investors(property_id,email,name,share,status,invited_by,created_at,joined_at) VALUES(?,?,?,?,'active',?,?,?) ON CONFLICT(property_id,email) DO UPDATE SET share=excluded.share,status='active'").bind(propertyId,x.email,x.name,x.share,access.email,now,now)));
  return json({ok:true});
 }
 if(b.action==='split.save'){
  // Total investment split between the partners, equally or by what each one put in. Shares follow the money.
  const list:Body[]=Array.isArray(b.people)?b.people:[];if(!validDate(b.date))return json({error:'Choose a valid date.'},400);
  const v=(await partnersOf([propertyId],new Set(await gomzoOwn(propertyId)?[propertyId]:[]))).get(propertyId)!,active=v.people.filter(x=>x.status==='active');
  if(!active.length)return json({error:'Add a partner first.'},400);
  const given=new Map<string,number>();for(const x of list){const e=typeof x?.email==='string'?x.email.toLowerCase():'';if(!active.some(a=>a.email===e)||given.has(e)||!validAmount(x.amount,true))return json({error:'Check the amounts for each partner.'},400);given.set(e,x.amount)}
  if(given.size!==active.length)return json({error:'Enter an amount for every partner.'},400);
  const total=[...given.values()].reduce((a,n)=>a+n,0);if(total<=0)return json({error:'Enter the total investment.'},400);
  // Shares in basis points that add up to exactly 100%: largest remainders get the leftover points.
  const raw=active.map(a=>({a,exact:given.get(a.email)!*FULL_SHARE/total}));const sh=raw.map(r=>({...r,bp:Math.floor(r.exact)}));let rest=FULL_SHARE-sh.reduce((n,r)=>n+r.bp,0);
  [...sh].sort((x,y)=>(y.exact-y.bp)-(x.exact-x.bp)).forEach(r=>{if(rest>0){r.bp++;rest--}});
  await db.batch([
   ...sh.map(r=>db.prepare("INSERT INTO property_investors(property_id,email,name,share,status,invited_by,created_at,joined_at) VALUES(?,?,?,?,'active',?,?,?) ON CONFLICT(property_id,email) DO UPDATE SET share=excluded.share,status='active'").bind(propertyId,r.a.email,r.a.name,r.bp,access.email,now,now)),
   db.prepare('INSERT INTO property_account_settings(property_id,invested,budget,updated_by,updated_at) VALUES(?,?,0,?,?) ON CONFLICT(property_id) DO UPDATE SET invested=excluded.invested,updated_by=excluded.updated_by,updated_at=excluded.updated_at').bind(propertyId,total,access.email,now),
   db.prepare("DELETE FROM investor_contributions WHERE property_id=? AND note='Investment split'").bind(propertyId),
   ...sh.filter(r=>given.get(r.a.email)!>0).map(r=>db.prepare("INSERT INTO investor_contributions(id,property_id,email,amount,paid_on,note,created_by,created_at) VALUES(?,?,?,?,?,'Investment split',?,?)").bind(crypto.randomUUID(),propertyId,r.a.email,given.get(r.a.email),b.date,access.email,now))]);
  return json({ok:true});
 }
 const email=validEmail(b.email);if(!email)return json({error:'Enter a valid email address.'},400);
 if(b.action==='investor.invite'){
  // Adding a partner gives them full host access to this property right away, no Gomzo approval needed.
  const name=text(b.name,100);if(name.length<2)return json({error:'Enter the partner’s name.'},400);
  const hosts=await hostsOf(propertyId),admin=(config().ADMIN_EMAIL||'').toLowerCase();
  if(await db.prepare("SELECT 1 FROM property_investors WHERE property_id=? AND email=? AND status='active'").bind(propertyId,email).first())return json({error:'This person is already a partner in this property.'},409);
  const blank=b.share===undefined||b.share===null||b.share===0;
  if(blank)await db.prepare("INSERT INTO property_investors(property_id,email,name,share,status,invited_by,created_at,joined_at) VALUES(?,?,?,0,'active',?,?,?) ON CONFLICT(property_id,email) DO UPDATE SET name=excluded.name,share=0,status='active'").bind(propertyId,email,name,access.email,now,now).run();
  else{const done=await setShare(propertyId,email,name,b.share,'active');if(done)return done}
  if(email!==admin&&!hosts.team.has(email))await db.prepare('INSERT INTO property_hosts(property_id,email,active,added_at,added_by) VALUES(?,?,1,?,?) ON CONFLICT(property_id,email) DO UPDATE SET active=1,added_at=excluded.added_at,added_by=excluded.added_by').bind(propertyId,email,now,access.email).run();
  const home=await homeName(propertyId);
  await platformJob(email,platformMessage('You’re now a partner in '+home+' on Gomzo','Hi '+name+', you’ve been added as a partner and host of '+home+' on Gomzo. Sign in with Google using '+email+' at admin.gomzo.co to manage the home, its bookings and its accounts.',{Property:home,...(blank?{}:{'Your share':percent(b.share)}),'Sign in with':email},'/analitic')).run();
  return json({ok:true},201);
 }
 const hosts=await hostsOf(propertyId),isHost=hosts.team.has(email)||hosts.partners.has(email);
 let current=await db.prepare("SELECT name,status FROM property_investors WHERE property_id=? AND email=? AND status IN ('active','invited')").bind(propertyId,email).first<{name:string;status:'active'|'invited'}>();
 if(!current&&isHost){const pr=await db.prepare('SELECT name FROM host_profiles WHERE email=?').bind(email).first<{name:string}>().catch(()=>null);current={name:pr?.name||email.split('@')[0],status:'active'}}
 if(!current)return json({error:'Partner not found.'},404);
 if(b.action==='investor.resend'){
  if(current.status!=='invited')return json({error:'This person has already accepted.'},409);
  const sent=await db.prepare("SELECT COUNT(*) AS n FROM platform_emails WHERE recipient=? AND subject LIKE 'You’re invited to see the accounts%' AND created_at>?").bind(email,now-3600000).first<{n:number}>().catch(()=>null);
  if(sent&&sent.n>=3)return json({error:'The invitation was sent 3 times in the last hour. Please wait a little.'},429);
  const home=await homeName(propertyId),row=await db.prepare('SELECT share FROM property_investors WHERE property_id=? AND email=?').bind(propertyId,email).first<{share:number}>();
  await platformJob(email,platformMessage('You’re invited to see the accounts of '+home,'Hi '+current.name+', you’ve been added as an investor in '+home+' on Gomzo. Sign in with Google using '+email+' and accept to see its income, expenses and your share every month.',{Property:home,'Your share':percent(row?.share||0),'Sign in with':email},'/investor')).run();
  return json({ok:true});
 }
 if(b.action==='investor.update'){const name=text(b.name,100);if(name.length<2)return json({error:'Enter the partner’s name.'},400);return await setShare(propertyId,email,name,b.share,current.status)||json({ok:true})}
 if(b.action==='investor.remove'){
  if(email===access.email)return json({error:'You cannot remove yourself. Ask another host of this property.'},409);
  if(hosts.team.has(email))return json({error:'This host belongs to the host company and is managed by Gomzo. You can change their share.'},409);
  await db.batch([db.prepare("UPDATE property_investors SET status='removed' WHERE property_id=? AND email=?").bind(propertyId,email),db.prepare('UPDATE property_hosts SET active=0 WHERE property_id=? AND email=?').bind(propertyId,email)]);return json({ok:true});
 }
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
 // Sets one partner's share. While the home still splits equally, the others share what is left equally.
 async function setShare(home:string,who:string,name:string,share:unknown,status:'active'|'invited'){
  const v=(await partnersOf([home],new Set(await gomzoOwn(home)?[home]:[]))).get(home)!;
  if(v.custom)return giveShare(home,who,name,share,status);
  if(!Number.isInteger(share)||(share as number)<1||(share as number)>FULL_SHARE)return json({error:'Enter a share between 0.01% and 100%.'},400);
  const others=v.people.filter(x=>x.status==='active'&&x.email!==who),left=FULL_SHARE-(share as number);
  if(!others.length&&left>0&&v.people.every(x=>x.email===who))return giveShare(home,who,name,share,status);
  const up=(e:string,n:string,sh:number,st:string)=>db.prepare("INSERT INTO property_investors(property_id,email,name,share,status,invited_by,created_at,joined_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(property_id,email) DO UPDATE SET name=excluded.name,share=excluded.share,status=excluded.status").bind(home,e,n,sh,st,access.email,now,st==='active'?now:null);
  await db.batch([up(who,name,share as number,status),...others.map((x,i)=>up(x.email,x.name,Math.floor(left/others.length)+(i<left%others.length?1:0),'active'))]);
  return null;
 }
 async function giveShare(home:string,who:string,name:string,share:unknown,status:'active'|'invited'){
  if(!Number.isInteger(share)||(share as number)<1||(share as number)>FULL_SHARE)return json({error:'Enter a share between 0.01% and 100%.'},400);
  const r=await db.prepare("INSERT INTO property_investors(property_id,email,name,share,status,invited_by,created_at,joined_at) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COALESCE(SUM(share),0) FROM property_investors WHERE property_id=? AND email<>? AND status IN ('active','invited'))+?<=10000 ON CONFLICT(property_id,email) DO UPDATE SET name=excluded.name,share=excluded.share,status=excluded.status,joined_at=COALESCE(property_investors.joined_at,excluded.joined_at)").bind(home,who,name,share,status,access.email,now,status==='active'?now:null,home,who,share).run();
  return r.meta.changes?null:json({error:'Shares cannot add up to more than 100% for one property.'},409);
 }
}
