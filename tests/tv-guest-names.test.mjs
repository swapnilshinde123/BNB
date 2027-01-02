import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import ts from 'typescript';
const load=async(file,prefix='')=>{const src=prefix+readFileSync(new URL('../lib/'+file,import.meta.url),'utf8').replace(/^import .*;$/gm,'');return import('data:text/javascript;base64,'+Buffer.from(ts.transpile(src,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext})).toString('base64'))};

// The Gmail script a host runs: Airbnb confirmation emails -> first name, confirmation code, check-in date.
test('sync script reads Airbnb confirmation emails and nothing else',async()=>{
 const {airbnbSyncScript}=await load('airbnb-sync-script.ts');
 const code=airbnbSyncScript('a'.repeat(64));
 assert.match(code,/gmail|GmailApp/);assert.ok(code.includes("'"+'a'.repeat(64)+"'"));
 const {parse_}=new Function(code+';return {parse_};')();const sent=new Date('2026-11-20T10:00:00Z');
 assert.deepEqual(parse_('Reservation confirmed - Priya Sharma arrives Dec 8','Confirmation code\nHMF4AAHTER',sent),{code:'HMF4AAHTER',name:'Priya',checkIn:'2026-12-08'});
 assert.deepEqual(parse_('Reservation confirmed – Rahul arrives 12 Dec','HME5CQABKH',sent),{code:'HME5CQABKH',name:'Rahul',checkIn:'2026-12-12'});
 assert.equal(parse_('Reservation confirmed - Dev arrives Jan 2','HMAAAAAAAA',new Date('2026-12-28')).checkIn,'2027-01-02');
 assert.equal(parse_('Reservation request - Someone','HMXXXXXXXX',sent),null);
 assert.equal(parse_('Your payout was sent','no code here',sent),null);
});

// Names land on the right stay; "Not available" dates only become a guest stay once they have a name.
test('stays use Airbnb names by code and keep unnamed blocked dates off the TV',async()=>{
 // Dates a few days ahead of today, so this test does not expire.
 const d=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10);const D={'2026-12-04':d(5),'2026-12-06':d(7),'2026-12-08':d(9),'2026-12-09':d(10),'2026-12-10':d(11)};const fix=t=>t.replace(/2026-12-(04|06|08|09|10)/g,m=>D[m]);
 const sql=new DatabaseSync(':memory:');
 sql.exec("CREATE TABLE bookings(id TEXT,property_id TEXT,name TEXT,check_in TEXT,check_out TEXT,status TEXT,source TEXT);CREATE TABLE channel_events(id TEXT,property_id TEXT,platform TEXT,start_date TEXT,end_date TEXT,kind TEXT,reference TEXT DEFAULT '');");
 const db={prepare(q){let a=[];return {bind(...v){a=v;return this},async first(){return sql.prepare(q).get(...a)||null},async all(){return {results:sql.prepare(q).all(...a)}},async run(){return {meta:{changes:Number(sql.prepare(q).run(...a).changes)}}}}},async batch(c){for(const x of c)await x.run()}};
 globalThis.__tv=db;
 const m=await load('tv.ts','const database=()=>globalThis.__tv;const findProperty=async()=>null;const photoUrl=()=>"";const cityOf=()=>"";const COLOR_SETS=[];const LAYOUTS=[];const DEFAULT_SETTINGS={};const TZ="Asia/Kolkata";\n');
 await m.ensureTv();
 sql.exec(fix("INSERT INTO channel_events VALUES('a','p2','airbnb','2026-12-04','2026-12-06','blocked',''),('b','p2','airbnb','2026-12-08','2026-12-10','reservation','HMF4AAHTER'),('c','p9','airbnb','2026-12-08','2026-12-09','reservation','HMOTHER123')"));
 const r=await m.saveAirbnbNames('host@x.com',[{code:'HMF4AAHTER',name:'priya sharma',checkIn:D['2026-12-08']},{code:'HMOTHER123',name:'Mallory'},{code:'bad',name:'X'}],async id=>id==='p2');
 assert.deepEqual(r,{received:3,saved:1,matched:1});
 let list=await m.upcomingStays('p2');
 assert.equal(list.find(s=>s.checkIn===D['2026-12-08']).guestName,'Priya');
 assert.equal(list.find(s=>s.checkIn===D['2026-12-04']).blocked,true);
 const today=list.filter(s=>!s.blocked||s.guestName);assert.equal(m.pickStay(today,D['2026-12-04'],'15:00','11:00'),null);
 sql.exec(fix("INSERT INTO tv_guest_names VALUES('p2','2026-12-04','Aarav',1)"));
 list=(await m.upcomingStays('p2')).filter(s=>!s.blocked||s.guestName);
 assert.equal(m.pickStay(list,D['2026-12-04'],'15:00','11:00').guestName,'Aarav');
});
