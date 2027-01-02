import {database} from './server';
import {origin,changedSince} from './seo';
import {sitemapEntries} from './sitemap';
// IndexNow (Bing, Yandex, Seznam, Naver): once a day, tell the search engines which public pages changed.
// The key is public by design; the same value is served at /<key>.txt.
export const INDEXNOW_KEY='6d41c3581ae94816883932cf10aa1a15';
const DAY=86400000;
export async function pingIndexNow(now=Date.now()){
 try{return await ping(now)}catch(e){
  // Keep the reason where it can be read, then let the cron report it too.
  await database().prepare("INSERT INTO seo_state(key,value,updated_at) VALUES('indexnow_error',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(String((e as Error)?.message||e).slice(0,500),now).run().catch(()=>{});
  throw e;
 }
}
async function ping(now:number){
 const db=database();
 await db.prepare('CREATE TABLE IF NOT EXISTS seo_state(key TEXT PRIMARY KEY,value TEXT NOT NULL,updated_at INTEGER NOT NULL)').run();
 const row=await db.prepare("SELECT value,updated_at FROM seo_state WHERE key='indexnow'").first<{value:string;updated_at:number}>();
 if(row&&now-row.updated_at<DAY)return {skipped:true};
 // After a failure, wait 6 hours before trying again, so a refusal is not repeated every 5 minutes.
 const failed=await db.prepare("SELECT updated_at FROM seo_state WHERE key='indexnow_error'").first<{updated_at:number}>();
 if(failed&&now-failed.updated_at<6*3600000)return {skipped:true};
 const urls=changedSince(await sitemapEntries(),row?.value||null);
 const today=new Date(now+19800000).toISOString().slice(0,10);// India date
 if(urls.length){
  const r=await fetch('https://api.indexnow.org/indexnow',{method:'POST',headers:{'content-type':'application/json; charset=utf-8'},body:JSON.stringify({host:new URL(origin).hostname,key:INDEXNOW_KEY,keyLocation:origin+'/'+INDEXNOW_KEY+'.txt',urlList:urls.slice(0,10000)}),signal:AbortSignal.timeout(10000)});
  if(![200,202].includes(r.status))throw new Error('IndexNow returned '+r.status+': '+(await r.text().catch(()=>'')).slice(0,300));
 }
 await db.batch([db.prepare("INSERT INTO seo_state(key,value,updated_at) VALUES('indexnow',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(today,now),db.prepare("DELETE FROM seo_state WHERE key='indexnow_error'")]);
 return {sent:urls.length};
}
