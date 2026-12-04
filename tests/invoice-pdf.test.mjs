import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import ts from 'typescript';
const logo=readFileSync(new URL('../lib/brand-logo.ts',import.meta.url),'utf8').replace('export const','const');
const src=readFileSync(new URL('../lib/invoice-pdf.ts',import.meta.url),'utf8').replace("import {LOGO_JPEG} from './brand-logo';",logo);
const m=await import('data:text/javascript;base64,'+Buffer.from(ts.transpile(src,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext})).toString('base64'));
export const sample={invoiceNo:'GZ-202612-1A2B3C4D',bookingId:'ANG-1A2B3C4D',issuedOn:'05/12/2026',placeOfSupply:'Maharashtra',home:{name:'Casa Visava',place:'Baner, Pune, Maharashtra'},checkIn:'2026-12-11',checkOut:'2026-12-13',nights:2,guests:2,customer:{name:'Priyá Sharma (प्रिया)',email:'priya@example.com',phone:'+91 98765 43210'},lines:[{label:'Night of Fri, 11 Dec',amount:3200},{label:'Night of Sat, 12 Dec',note:'Weekend',amount:3200},{label:'Gomzo offer (20% off)',amount:1280,tone:'discount'}],subtotal:5120,gst:256,gstLabel:'GST (5%)',total:5376,payment:{mode:'UPI',reference:'412345678901',paidOn:'05/12/2026'},issuer:{name:'Gomzo',email:'customer@gomzo.co',website:'www.gomzo.co'}};
test('invoice is a well-formed one-page PDF with the booking details',()=>{
 const bytes=m.invoicePdf(sample),text=new TextDecoder().decode(bytes);
 assert.ok(text.startsWith('%PDF-1.4'));assert.ok(text.trimEnd().endsWith('%%EOF'));
 const xref=Number(text.match(/startxref\n(\d+)/)[1]);assert.equal(text.slice(xref,xref+4),'xref');
 for(const s of ['ANG-1A2B3C4D','GZ-202612-1A2B3C4D','CASA VISAVA','INR 5,376.00','412345678901','Priya Sharma','PAID'])assert.ok(text.includes(s),s);
 assert.ok(!/[^\x00-\x7f]/.test(text),'only ASCII in the file');
 assert.ok(!text.includes('TAX INVOICE'),'no tax invoice title without a GSTIN');
 assert.ok(text.includes('/Im1 Do')&&text.includes('/DCTDecode'),'the Gomzo logo is embedded');
 if(process.env.INVOICE_OUT)writeFileSync(process.env.INVOICE_OUT,bytes);
});
test('text helpers keep to drawable characters',()=>{
 assert.equal(m.pdfText('₹5,120 · Pune – Baner'),'INR 5,120 - Pune - Baner');
 assert.ok(m.textWidth('Gomzo',10)>20);
 assert.equal(m.base64(new Uint8Array([104,105])),'aGk=');
});
