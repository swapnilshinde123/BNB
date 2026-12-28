import {analyticsPage} from './analytics';

export function entrySource(request:Request){
  const headers=request.headers;
  if(request.method!=='GET'||!analyticsPage(new URL(request.url)))return null;
  const dest=headers.get('sec-fetch-dest');
  if(dest ? dest!=='document' : !headers.get('accept')?.includes('text/html'))return null;
  if(headers.get('sec-fetch-site')==='same-origin' ||
    /prefetch|prerender/i.test([headers.get('purpose'),headers.get('sec-purpose')].join(' ')) ||
    /bot|crawler|spider|headless|preview|lighthouse/i.test(headers.get('user-agent')||''))return null;
  const ref=headers.get('referer');
  if(!ref)return 'direct';
  try{
    const host=new URL(ref).hostname;
    if(host==='gomzo.co'||host.endsWith('.gomzo.co'))return null;
    return /^(www\.)?google\.(com|co\.in|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host) ? 'google' : 'other';
  }catch{return 'direct'}
}

const day=()=>Math.floor((Date.now()+19800000)/86400000);
let ready=false;
async function ensureOpens(db:D1Database){
  if(ready)return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS website_opens(
    day INTEGER, source TEXT, hits INTEGER NOT NULL, PRIMARY KEY(day,source))`).run();
  ready=true;
}

export async function recordOpen(db:D1Database,source:string){
  await ensureOpens(db);
  await db.prepare(`INSERT INTO website_opens VALUES(?,?,1)
    ON CONFLICT(day,source) DO UPDATE SET hits=hits+1`).bind(day(),source).run();
}

export async function openTotals(db:D1Database){
  await ensureOpens(db);
  const start=day()-29;
  await db.prepare('DELETE FROM website_opens WHERE day<?').bind(start).run();
  const {results}=await db.prepare('SELECT source,sum(hits) hits FROM website_opens WHERE day>=? GROUP BY source')
    .bind(start).all<{source:string;hits:number}>();
  return Object.fromEntries(results.map(row=>[row.source,row.hits]));
}
