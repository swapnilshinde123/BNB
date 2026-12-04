import {LOGO_JPEG} from './brand-logo';
// A small, dependency-free PDF writer for Gomzo booking invoices (A4, built-in Helvetica fonts).
const W={
 r:[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],
 b:[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584],
};
type Font='r'|'b';
type RGB=[number,number,number];
const hex=(h:string):RGB=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255) as RGB;
const C={ink:hex('#1f2a24'),muted:hex('#6f7a6b'),label:hex('#8a9285'),line:hex('#dfe3d8'),green:hex('#263f33'),leaf:hex('#2f6b45'),orange:hex('#dd643f'),red:hex('#c4532f'),soft:hex('#f3f5ee'),white:hex('#ffffff')};
/** Keeps text to what the built-in fonts can draw (printable ASCII). */
export const pdfText=(v:unknown)=>String(v??'').normalize('NFKD').replace(/[–—]/g,'-').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/₹/g,'INR ').replace(/\u00b7/g,'-').replace(/[^\x20-\x7e]/g,'').replace(/\(\s*\)/g,'').replace(/\s+/g,' ').trim();
export const textWidth=(s:string,size:number,font:Font='r')=>[...pdfText(s)].reduce((w,ch)=>w+(W[font][ch.charCodeAt(0)-32]??556),0)*size/1000;
const esc=(s:string)=>pdfText(s).replace(/([\\()])/g,'\\$1');
const n=(v:number)=>Number(v.toFixed(2)).toString();

class Page{
 ops:string[]=[];
 logo=false;
 image(x:number,y:number,w:number,h:number){this.logo=true;this.ops.push(`q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(y)} cm /Im1 Do Q`)}
 text(s:string,x:number,y:number,size=10,font:Font='r',color:RGB=C.ink,align:'left'|'right'='left'){const t=pdfText(s);if(!t)return;const at=align==='right'?x-textWidth(t,size,font):x;this.ops.push(`BT ${color.map(n).join(' ')} rg /${font==='b'?'F2':'F1'} ${size} Tf ${n(at)} ${n(y)} Td (${esc(t)}) Tj ET`)}
 line(x1:number,y1:number,x2:number,y2:number,color:RGB=C.line,width=1){this.ops.push(`${color.map(n).join(' ')} RG ${width} w ${n(x1)} ${n(y1)} m ${n(x2)} ${n(y2)} l S`)}
 rect(x:number,y:number,w:number,h:number,fill?:RGB,stroke?:RGB,r=0){
  const k=.5523*r,p=r?`${n(x+r)} ${n(y)} m ${n(x+w-r)} ${n(y)} l ${n(x+w-r+k)} ${n(y)} ${n(x+w)} ${n(y+r-k)} ${n(x+w)} ${n(y+r)} c ${n(x+w)} ${n(y+h-r)} l ${n(x+w)} ${n(y+h-r+k)} ${n(x+w-r+k)} ${n(y+h)} ${n(x+w-r)} ${n(y+h)} c ${n(x+r)} ${n(y+h)} l ${n(x+r-k)} ${n(y+h)} ${n(x)} ${n(y+h-r+k)} ${n(x)} ${n(y+h-r)} c ${n(x)} ${n(y+r)} l ${n(x)} ${n(y+r-k)} ${n(x+r-k)} ${n(y)} ${n(x+r)} ${n(y)} c h`:`${n(x)} ${n(y)} ${n(w)} ${n(h)} re`;
  this.ops.push(`${fill?fill.map(n).join(' ')+' rg ':''}${stroke?stroke.map(n).join(' ')+' RG 1 w ':''}${p} ${fill&&stroke?'B':fill?'f':'S'}`);
 }
 /** Wraps text to a width; returns the y below the last line. */
 para(s:string,x:number,y:number,width:number,size=9,font:Font='r',color:RGB=C.muted,lead=size*1.45){
  let line='';const words=pdfText(s).split(' ');
  for(const w of words){const next=line?line+' '+w:w;if(line&&textWidth(next,size,font)>width){this.text(line,x,y,size,font,color);y-=lead;line=w}else line=next}
  if(line){this.text(line,x,y,size,font,color);y-=lead}return y;
 }
}

function documentBytes(page:Page,title:string){
 const stream=page.ops.join('\n');
 const objects=[
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 4 0 R /F2 5 0 R >>${page.logo?' /XObject << /Im1 8 0 R >>':''} >> /Contents 6 0 R >>`,
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
  `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  `<< /Title (${esc(title)}) /Author (Gomzo) /Producer (Gomzo) >>`,
 ];
 if(page.logo){const hexData=Array.from(atob(LOGO_JPEG.base64),c=>c.charCodeAt(0).toString(16).padStart(2,'0')).join('')+'>';objects.push(`<< /Type /XObject /Subtype /Image /Width ${LOGO_JPEG.width} /Height ${LOGO_JPEG.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /DCTDecode] /Length ${hexData.length} >>\nstream\n${hexData}\nendstream`)}
 let out='%PDF-1.4\n';const offsets:number[]=[];
 objects.forEach((o,i)=>{offsets.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`});
 const xref=out.length;
 out+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n${offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size ${objects.length+1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
 return new TextEncoder().encode(out);
}

export type InvoiceLine={label:string;note?:string;amount:number;tone?:'discount'|'muted'};
export type InvoiceData={
 invoiceNo:string;bookingId:string;issuedOn:string;placeOfSupply:string;
 home:{name:string;place:string};checkIn:string;checkOut:string;nights:number;guests:number;
 customer:{name:string;email:string;phone:string};
 lines:InvoiceLine[];subtotal:number;gst:number;gstLabel:string;total:number;
 payment:{mode:string;reference?:string;paidOn?:string};
 issuer:{name:string;gstin?:string;pan?:string;address?:string;email?:string;website:string};
};
export const inr=(v:number)=>'INR '+v.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const longDate=(d:string)=>new Date(d+'T12:00:00Z').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});

export function invoicePdf(d:InvoiceData){
 const p=new Page(),L=48,R=547,taxInvoice=!!d.issuer.gstin;
 // Header: title on the left, Gomzo wordmark on the right.
 p.rect(0,826,595.28,16,C.green);
 p.text(taxInvoice?'TAX INVOICE':'INVOICE',L,778,20,'b',C.ink);
 p.text('Booking invoice and payment receipt',L,762,9,'r',C.muted);
 const logoW=132,logoH=logoW*LOGO_JPEG.height/LOGO_JPEG.width;p.image(R-logoW,800-logoH,logoW,logoH);
 p.text('Homestays you will love',R,756,8,'r',C.label,'right');
 p.rect(R-58,728,58,20,hex('#e3eedf'),undefined,10);p.text('PAID',R-29-textWidth('PAID',9,'b')/2,734.5,9,'b',C.leaf);
 // Booking facts in two columns.
 const facts:[string,string][]=[['BOOKING ID',d.bookingId],['INVOICE NO.',d.invoiceNo],['INVOICE DATE',d.issuedOn],['DOCUMENT TYPE','Invoice'],['PLACE OF SUPPLY',d.placeOfSupply],['PAYMENT',d.payment.mode+(d.payment.paidOn?', paid '+d.payment.paidOn:'')]];
 facts.forEach(([k,v],i)=>{const x=L+(i%2)*190,y=728-Math.floor(i/2)*38;p.text(k,x,y,7.5,'b',C.label);p.text(v,x,y-13,10,'r',C.ink)});
 let y=728-3*38+8;
 if(d.payment.reference){p.text('UPI REFERENCE (UTR)',L+380,728-38,7.5,'b',C.label);p.text(d.payment.reference,L+380,728-51,10,'r',C.ink)}
 p.line(L,y,R,y,C.ink,1.2);y-=26;
 // Stay.
 const home=d.home.name.toUpperCase();p.text(home,L,y,11.5,'b',C.ink);p.text(', '+d.home.place.toUpperCase(),L+textWidth(home,11.5,'b'),y,9.5,'r',C.muted);y-=16;
 p.text(`${longDate(d.checkIn)}  to  ${longDate(d.checkOut)}    |    ${d.nights} night${d.nights>1?'s':''}    |    ${d.guests} guest${d.guests>1?'s':''}`,L,y,9.5,'r',C.muted);y-=13;
 p.text('Check-in from 12:00 PM    |    Check-out by 10:00 AM',L,y,8.5,'r',C.label);y-=28;
 p.text('CUSTOMER NAME',L,y,7.5,'b',C.label);p.text('CONTACT',L+250,y,7.5,'b',C.label);y-=14;
 p.text(d.customer.name,L,y,11,'b',C.ink);p.text(d.customer.email,L+250,y,9.5,'r',C.ink);y-=13;p.text(d.customer.phone,L+250,y,9.5,'r',C.ink);y-=24;
 // Payment breakup box.
 const rows=d.lines.length,boxTop=y,rowH=19;
 const boxH=40+rows*rowH+18+22+22+30+60;
 p.rect(L,boxTop-boxH,R-L,boxH,C.white,C.line,8);
 p.rect(L+.5,boxTop-34,R-L-1,33.5,C.soft,undefined,0);p.line(L,boxTop-34,R,boxTop-34);
 p.text('PAYMENT BREAKUP',L+18,boxTop-21,9,'b',C.ink);
 y=boxTop-56;
 for(const l of d.lines){const col=l.tone==='discount'?C.red:l.tone==='muted'?C.muted:C.ink;p.text(l.label,L+18,y,9.5,l.tone==='discount'?'b':'r',col);if(l.note)p.text(l.note,L+18+textWidth(l.label,9.5,l.tone==='discount'?'b':'r')+8,y,8.5,'r',C.label);p.text((l.tone==='discount'?'- ':'')+inr(Math.abs(l.amount)),R-18,y,9.5,l.tone==='discount'?'b':'r',col,'right');y-=rowH}
 y-=2;p.line(L+18,y+10,R-18,y+10);y-=8;
 p.text('Accommodation charges',L+18,y,9.5,'r',C.ink);p.text(inr(d.subtotal),R-18,y,9.5,'r',C.ink,'right');y-=22;
 p.text(d.gstLabel,L+18,y,9.5,'r',C.ink);p.text(inr(d.gst),R-18,y,9.5,'r',C.ink,'right');y-=14;
 p.line(L+18,y,R-18,y);y-=24;
 p.text('Total Booking Amount',L+18,y,12,'b',C.ink);p.text(inr(d.total),R-18,y,12,'b',C.ink,'right');y-=24;
 p.text('Amount Paid',L+18,y,10,'b',C.leaf);p.text(inr(d.total),R-18,y,10,'b',C.leaf,'right');
 p.line(L,boxTop-boxH+30,R,boxTop-boxH+30);
 const note='This is a computer generated invoice and does not require a signature or stamp.';
 p.text(note,(L+R)/2-textWidth(note,8.5)/2,boxTop-boxH+12,8.5,'r',C.muted);
 y=boxTop-boxH-22;
 y=p.para('Amounts are in Indian Rupees. Your stay is confirmed: please carry the original of the ID you shared at booking for check-in. Need help? Reply to your booking email'+(d.issuer.email?' or write to '+d.issuer.email:'')+'.',L,y,R-L,8.5,'r',C.muted);
 y-=14;
 p.text('Invoice issued by '+d.issuer.name,L,y,10.5,'b',C.ink);y-=24;
 const legal:[string,string][]=[...(d.issuer.gstin?[['GSTIN',d.issuer.gstin] as [string,string]]:[]),...(d.issuer.pan?[['PAN',d.issuer.pan] as [string,string]]:[]),...(d.issuer.gstin?[['SAC','996311'] as [string,string]]:[]),['SERVICE','Accommodation booking']];
 legal.forEach(([k,v],i)=>{const x=L+(i%3)*170,yy=y-Math.floor(i/3)*34;p.text(k,x,yy,7.5,'b',C.label);p.text(v.trim(),x,yy-13,9.5,'r',C.ink)});
 y-=Math.ceil(legal.length/3)*34+4;
 if(d.issuer.address){p.text('ADDRESS',L,y,7.5,'b',C.label);y=p.para(d.issuer.address,L,y-13,300,9,'r',C.ink)}
 // Footer.
 p.line(L,62,R,62);
 p.text('Thank you for booking with Gomzo.',L,44,9,'b',C.green);
 p.text(d.issuer.website+(d.issuer.email?'    |    '+d.issuer.email:''),R,44,8.5,'r',C.muted,'right');
 return documentBytes(p,`Gomzo invoice ${d.invoiceNo}`);
}

export function base64(bytes:Uint8Array){let s='';for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(s)}
