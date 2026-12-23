import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
const root=resolve(import.meta.dirname,'..'),out=resolve(root,'.tmp/sheet-import');mkdirSync(out,{recursive:true});
writeFileSync(out+'/s.mjs',ts.transpileModule(readFileSync(root+'/lib/sheet-import.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText);
const m=await import(pathToFileURL(out+'/s.mjs').href);
const homes=[{id:'p2',name:'Casa Visava'},{id:'p1',name:'The Palm House'}];
test('the sample Excel file becomes entries on their dates',async()=>{
 const rows=await m.xlsxRows(new Uint8Array(readFileSync(root+'/public/samples/gomzo-accounts-sample.xlsx')));
 const e=m.toEntries(rows,homes,[]);
 assert.equal(e.length,6);assert.equal(e.filter(x=>x.problem).length,0);
 assert.deepEqual([e[0].date,e[0].propertyId,e[0].kind,e[0].category,e[0].amount],['2026-12-01','p2','expense','Electricity',385000]);
 assert.equal(e[5].kind,'income');assert.equal(e[5].propertyId,'p1');
});
test('rows already added are skipped and bad rows explained',()=>{
 const rows=[['Date','Property','Type','Category','Amount','Note'],['03/12/2026','Casa Visava','Expense','Internet','999','Airtel fibre'],['31/02/2026','Casa Visava','Expense','Water','10',''],['04/12/2026','Nowhere','Income','Airbnb','100',''],['05/12/2026','Casa Visava','Gift','Other','100','']];
 const e=m.toEntries(rows,homes,[{propertyId:'p2',kind:'expense',category:'Internet',amount:99900,date:'2026-12-03',note:'Airtel fibre'}]);
 assert.equal(e[0].duplicate,true);assert.match(e[1].problem,/Date/);assert.match(e[2].problem,/Nowhere/);assert.match(e[3].problem,/Income or Expense/);
});
test('CSV, Indian dates and rupee amounts',()=>{
 assert.equal(m.toEntries(m.csvRows(readFileSync(root+'/public/samples/gomzo-accounts-sample.csv','utf8')),homes,[]).filter(x=>!x.problem).length,6);
 assert.deepEqual(['24/12/2026','2026-12-24','24 Dec 2026','Dec 24, 2026',46380].map(m.readDate),Array(5).fill('2026-12-24'));
 assert.deepEqual(['₹1,500.50','Rs. 200','(300)'].map(m.readAmount),[150050,20000,30000]);assert.ok(Number.isNaN(m.readAmount('abc')));
});
