import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const src=readFileSync(new URL('../lib/site-switch.ts',import.meta.url),'utf8');
const m=await import('data:text/javascript;base64,'+Buffer.from(ts.transpile(src,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext})).toString('base64'));

test('guest and admin sites pair with each other only',()=>{
 assert.equal(m.siteKind('www.gomzo.co'),'guest');
 assert.equal(m.siteKind('admin.gomzo.co'),'admin');
 assert.equal(m.siblingHost('www.gomzo.co'),'admin.gomzo.co');
 assert.equal(m.siblingHost('gomzo.co'),'admin.gomzo.co');
 assert.equal(m.siblingHost('admin.gomzo.co'),'www.gomzo.co');
 assert.equal(m.siblingHost('aangan-stays-admin.aangan-pune.workers.dev'),'aangan-stays.aangan-pune.workers.dev');
 assert.equal(m.siblingHost('evil.example'),null);
 assert.equal(m.siteKind('localhost:3000'),null);
});

test('switch only lands on a page of the same site',()=>{
 assert.equal(m.safePath('/my-bookings?x=1'),'/my-bookings?x=1');
 for(const bad of ['//evil.com','https://evil.com','/api/auth/google/logout','javascript:alert(1)',null,''])assert.equal(m.safePath(bad),'/');
});
