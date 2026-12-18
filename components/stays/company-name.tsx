'use client';
import {useEffect,useState} from 'react';
import {Building2,Pencil,Check,X} from 'lucide-react';

/** Main hosts can rename their company. Hidden for the super admin and for co-hosts of a single home. */
export function CompanyName({onRenamed}:{onRenamed?:(name:string)=>void}){
 const [company,setCompany]=useState<{id:string;name:string}|null>(null),[editing,setEditing]=useState(false),[value,setValue]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
 useEffect(()=>{fetch('/api/company',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(d?.id)setCompany(d)}).catch(()=>{})},[]);
 if(!company)return null;
 async function save(){setBusy(true);setError('');
  try{const r=await fetch('/api/company',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:value})});const d=await r.json();if(!r.ok)throw new Error(d.error);setCompany({id:d.id,name:d.name});setEditing(false);setSaved(true);setTimeout(()=>setSaved(false),2500);onRenamed?.(d.name)}
  catch(e){setError(e instanceof Error&&e.message?e.message:'Could not save the name.')}finally{setBusy(false)}}
 return <div className="company-name-card"><span className="company-name-icon"><Building2 size={18}/></span>
  {editing?<form className="company-name-form" onSubmit={e=>{e.preventDefault();void save()}}><label htmlFor="company-name-input">Company name</label><div><input id="company-name-input" value={value} maxLength={100} autoFocus onChange={e=>setValue(e.target.value)} placeholder="e.g. Aditi Stays"/><button type="submit" className="primary" disabled={busy||value.trim().length<2}><Check size={15}/>{busy?'Saving…':'Save'}</button><button type="button" className="outline" disabled={busy} onClick={()=>{setEditing(false);setError('')}}><X size={15}/>Cancel</button></div>{error&&<p className="error" role="alert">{error}</p>}<small>Guests and your team see this name. It replaces “{company.name}”.</small></form>
  :<><div className="company-name-text"><small>Company name</small><b>{company.name}</b>{saved&&<em role="status">Saved</em>}</div><button type="button" className="outline" onClick={()=>{setValue(company.name);setEditing(true)}}><Pencil size={14}/>Change name</button></>}
 </div>
}
