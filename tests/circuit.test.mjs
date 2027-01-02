import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const src=ts.transpileModule(readFileSync(new URL('../lib/circuit.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;
const {guarded,circuitOpen,resetCircuits}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));

test('a service that keeps failing is skipped for a while, then tried again',async()=>{
 resetCircuits();let calls=0;const bad=async()=>{calls++;throw new Error('down')};
 for(let i=0;i<3;i++)assert.deepEqual(await guarded('maps',bad,[],{limit:3,coolMs:50}),[]);
 assert.equal(calls,3);assert.equal(circuitOpen('maps'),true);
 assert.deepEqual(await guarded('maps',bad,[],{limit:3,coolMs:50}),[]);
 assert.equal(calls,3,'an open circuit does not call the service');
 await new Promise(r=>setTimeout(r,60));
 assert.equal(await guarded('maps',async()=>'ok','x',{limit:3,coolMs:50}),'ok');
 assert.equal(circuitOpen('maps'),false);
});

test('a bad answer counts as a failure, a good one resets the count',async()=>{
 resetCircuits();const failed=r=>r.status>=500;
 await guarded('p',async()=>({status:503}),null,{limit:2,failed});
 await guarded('p',async()=>({status:200}),null,{limit:2,failed});
 await guarded('p',async()=>({status:503}),null,{limit:2,failed});
 assert.equal(circuitOpen('p'),false,'failures must be in a row');
 assert.equal(await guarded('p',async()=>({status:503}),'fallback',{limit:2,failed}),'fallback');
 assert.equal(circuitOpen('p'),true);
 assert.equal(circuitOpen('other'),false,'each service has its own circuit');
});
