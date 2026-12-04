import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const source=readFileSync(new URL('../lib/email/templates.ts',import.meta.url),'utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ES2022}}).outputText;
const {bookingEmail,emailHtml,connectionTestEmail}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const b={id:'GOM-DEMO-1234',name:'Example guest',email:'guest@example.com',phone:'+919000000000',property_id:'demo',property_name:'Example home',check_in:'2026-12-10',check_out:'2026-12-12',guests:2,total:7350,status:'pending',upi:'example@upi',utr:'123456789012'};
test('all booking updates preserve booking details and separate host actions from guest links',()=>{
 for(const kind of ['admin-request','payment-submitted','guest-request','payment-pending','confirmed','rejected','cancelled']){
  const m=bookingEmail(b,kind);
  for(const value of [b.id,b.property_name,b.check_in,b.check_out,'7,350.00'])assert.ok(m.text.includes(value),kind+': '+value);
  assert.equal(m.html.includes('email-action'),kind==='admin-request');
  assert.equal(m.html.includes('Guest phone'),['admin-request','payment-submitted'].includes(kind));
 }
});
test('a submitted UTR is described as awaiting verification, not verified payment',()=>{
 const m=bookingEmail(b,'payment-submitted');
 assert.ok(m.text.includes('verification pending'));
 assert.ok(!m.html.includes('A guest has paid.'));
 assert.ok(bookingEmail(b,'confirmed').text.includes('your stay at'));assert.ok(bookingEmail(b,'confirmed').text.includes('invoice'));
});
test('message text and action URLs cannot inject executable HTML',()=>{
 const m=emailHtml({eyebrow:'<img src=x>',title:'<script>alert(1)</script>',intro:'<b>Not markup</b>',rows:[['Name','<img onerror=alert(1)>']],buttons:[{label:'<svg onload=alert(1)>',url:'javascript:alert(1)'}]});
 assert.ok(!m.includes('<script>'));assert.ok(!m.includes('<svg'));assert.ok(!m.includes('javascript:'));
 assert.ok(m.includes('&lt;script&gt;'));assert.ok(m.includes('&lt;img'));
 assert.ok(m.includes('href="https://www.gomzo.co"'));
});
test('long values preserve their complete text while gaining wrap opportunities',()=>{
 const value='LongUnbrokenReference'.repeat(20);
 const m=emailHtml({eyebrow:'Gomzo',title:'Details',intro:'Example',rows:[['Reference',value]]});
 assert.ok(m.includes('<wbr>'));assert.ok(m.replaceAll('<wbr>','').includes(value));
});
test('connection-test messages use the same full email document without booking actions',()=>{
 const m=connectionTestEmail();
 assert.ok(m.html.startsWith('<!doctype html>'));
 assert.ok(m.text.includes('No booking was created or changed.'));
 assert.ok(!m.html.includes('email-action'));
});
