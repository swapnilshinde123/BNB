import {database,config} from './server';
import {ensureTenancy} from './tenancy';
import {findProperty} from './property-data';
import {invoicePdf,base64,type InvoiceData,type InvoiceLine} from './invoice-pdf';

type Quote={nights?:{date:string;label?:string;amount:number}[];subtotal:number;gst:number;total:number;offer?:{percent:number;discount:number;original:number}};
const ddmmyyyy=(ms:number)=>new Date(ms).toLocaleDateString('en-GB',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Kolkata'});
const nightLabel=(d:string)=>new Date(d+'T12:00:00Z').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
export const invoiceNumber=(bookingId:string,issuedAt:number)=>{const d=new Date(issuedAt+5.5*3600_000);return `GZ-${d.getUTCFullYear()}${String(d.getUTCMonth()+1).padStart(2,'0')}-${bookingId.replace(/^ANG-/,'')}`};
export const invoiceFileName=(bookingId:string)=>`Gomzo-invoice-${bookingId}.pdf`;

/** Price lines for the invoice. Bookings made before price snapshots were stored get one stay line with GST worked back from the total. */
export function invoiceLines(total:number,nights:number,q:Quote|null){
 if(q&&Math.abs(q.total-total)<0.01){
  const lines:InvoiceLine[]=q.nights&&q.nights.length<=7?q.nights.map(n=>({label:'Night of '+nightLabel(n.date),note:n.label&&!/^base/i.test(n.label)?n.label:undefined,amount:n.amount})):[{label:`Stay charges (${nights} night${nights>1?'s':''})`,amount:q.offer?q.offer.original:q.subtotal}];
  if(q.offer&&q.offer.discount>0)lines.push({label:`Gomzo offer (${q.offer.percent}% off)`,amount:q.offer.discount,tone:'discount'});
  return {lines,subtotal:q.subtotal,gst:q.gst};
 }
 const subtotal=Math.round(total/1.05*100)/100,gst=Math.round((total-subtotal)*100)/100;
 return {lines:[{label:`Stay charges (${nights} night${nights>1?'s':''})`,amount:subtotal}] as InvoiceLine[],subtotal,gst};
}

export async function bookingInvoice(bookingId:string){
 await ensureTenancy();const db=database(),c=config();
 const b=await db.prepare('SELECT * FROM bookings WHERE id=?').bind(bookingId).first<any>();
 if(!b||b.status!=='confirmed')return null;
 const [quoteRow,payment,home]=await Promise.all([
  db.prepare('SELECT quote FROM booking_quotes WHERE booking_id=?').bind(b.id).first<{quote:string}>().catch(()=>null),
  db.prepare('SELECT utr,submitted_at FROM booking_payments WHERE booking_id=?').bind(b.id).first<{utr:string;submitted_at:number}>().catch(()=>null),
  findProperty(b.property_id,true),
 ]);
 let quote:Quote|null=null;try{quote=quoteRow?JSON.parse(quoteRow.quote):null}catch{}
 const nights=Math.max(1,Math.round((Date.parse(b.check_out)-Date.parse(b.check_in))/86400000));
 const issuedAt=Date.parse(b.updated_at)||Date.now();
 const price=invoiceLines(Number(b.total),nights,quote);
 const city=(home as any)?.city||'Pune',state=(home as any)?.state||'Maharashtra';
 const data:InvoiceData={
  invoiceNo:invoiceNumber(b.id,issuedAt),bookingId:b.id,issuedOn:ddmmyyyy(issuedAt),placeOfSupply:state,
  home:{name:home?.name||b.property_id,place:[home?.area,city,state].filter(Boolean).join(', ')},
  checkIn:b.check_in,checkOut:b.check_out,nights,guests:Number(b.guests)||1,
  customer:{name:b.name,email:b.email,phone:b.phone},
  ...price,gstLabel:'GST (5%)',total:Number(b.total),
  payment:{mode:'UPI',reference:payment?.utr||undefined,paidOn:payment?.submitted_at?ddmmyyyy(payment.submitted_at):undefined},
  issuer:{name:(c.INVOICE_ISSUER||'Gomzo').trim(),gstin:c.INVOICE_GSTIN?.trim()||undefined,pan:c.INVOICE_PAN?.trim()||undefined,address:c.INVOICE_ADDRESS?.trim()||undefined,email:(c.CONTACT_EMAIL||'').trim()||undefined,website:'www.gomzo.co'},
 };
 return {data,pdf:invoicePdf(data)};
}

export async function invoiceAttachment(bookingId:string){
 const inv=await bookingInvoice(bookingId).catch(e=>{console.error('Invoice build failed',e);return null});
 return inv?{filename:invoiceFileName(bookingId),content:base64(inv.pdf)}:null;
}
