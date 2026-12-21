export type BookingMail = {id:string;name:string;email:string;phone:string;property_id:string;property_name:string;check_in:string;check_out:string;guests:number;total:number;status:string;upi?:string;utr?:string;previous_status?:string;note?:string};
export type MailKind = 'admin-request'|'payment-submitted'|'guest-request'|'payment-pending'|'confirmed'|'rejected'|'cancelled';
/** Emails addressed to the host rather than the guest. */
export const hostMailKinds=['admin-request','payment-submitted'];
export const guestOrigin='https://www.gomzo.co';
export const adminOrigin='https://admin.gomzo.co';
/** 12 PM IST the day before check-in: the end of free cancellation (see lib/cancellation.ts). */
export function freeUntil(checkIn:string){return new Date(Date.parse(checkIn+'T12:00:00+05:30')-86400000).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',hour12:true})}
export function escapeHtml(value:unknown){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))}
export function reviewPath(id:string,action:string){return '/api/bookings/email-action?'+new URLSearchParams({id,action})}
export function bookingEmail(b:BookingMail,kind:MailKind){
 const admin=hostMailKinds.includes(kind),upi=b.upi===undefined?'swapnil69011@ybl':b.upi,paidNow=kind==='guest-request'&&b.status==='payment_pending',first=String(b.name||'').trim().split(/\s+/)[0]||'there';
 const titles:Record<MailKind,string>={'admin-request':'A new stay request, ready for your review.','payment-submitted':'A guest submitted payment details.','guest-request':paidNow?'Payment received. Your host is reviewing it.':'Your stay request is with us.','payment-pending':'Your booking payment is pending.','confirmed':'Your Gomzo stay is confirmed. 🎉','rejected':'An update on your stay request.','cancelled':b.previous_status&&b.previous_status!=='pending'?'Your booking is cancelled.':'Your booking request was cancelled.'};
 const descriptions:Record<MailKind,string>={'admin-request':'Review the guest details below, then accept or reject this request. Your approved Google host account is required.','payment-submitted':'The guest marked this booking as paid by UPI. Check that the exact amount reached your UPI account (and the UTR, if they shared one) and review the guest ID, then tap Mark paid in your bookings to confirm the stay.','guest-request':paidNow?`Hi ${first}, thank you for booking with Gomzo! Your host is now checking your UPI payment and your ID. As soon as they approve, you will get your booking confirmation with the invoice.`:'We have received your request. Your booking is pending until your host confirms it.','payment-pending':`Your booking request has been accepted and your payment is pending. Pay the exact amount shown below with the UPI QR in My bookings, then tap Mark as paid and enter your UPI transaction ID (UTR). Once your host verifies the payment, you will receive a booking confirmation email. UPI ID: ${upi}.`,'confirmed':`Hi ${first}, great news! Your host has verified your payment and ID, and your stay at ${b.property_name} is confirmed. Your invoice is attached to this email as a PDF. Free cancellation until ${freeUntil(b.check_in)} (24 hours before check-in). We can’t wait to welcome you.`,'rejected':'Your host could not accept this request. These dates are no longer held for you. You can explore another home or choose different dates.','cancelled':(b.previous_status&&b.previous_status!=='pending'?`Your booking at ${b.property_name} is cancelled and the dates are released.`:'This pending request has been cancelled and its dates released.')+(b.note?' '+b.note:'')};
 const subject=kind==='admin-request'?`New booking request · ${b.id}`:kind==='payment-submitted'?`Payment submitted · ${b.id}`:kind==='guest-request'?(paidNow?`Booking payment received · ${b.id}`:`Booking request received · ${b.id}`):kind==='confirmed'?`Booking confirmed · ${b.property_name} · ${b.id}`:kind==='payment-pending'?`Payment pending · ${b.id}`:`Booking ${kind} · ${b.id}`;
 const status=kind==='payment-submitted'?'Payment submitted · verification pending':admin?'Waiting for your review':kind==='guest-request'?(paidNow?'Paid · host reviewing payment & ID':'Pending host approval'):kind==='confirmed'?'Confirmed · paid':kind==='payment-pending'?'Payment pending':kind[0].toUpperCase()+kind.slice(1);
 const rows=[['Booking reference',b.id],['Guest',b.name],['Home',b.property_name],['Check-in',b.check_in],['Check-out',b.check_out],['Guests',String(b.guests)],['Exact amount',new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:2,maximumFractionDigits:2}).format(b.total)],['Status',status],...(kind==='payment-pending'&&upi?[['UPI ID',upi]]:[]),...(kind==='payment-submitted'&&b.utr?[['UTR / UPI reference',b.utr]]:[]),...(admin?[['Guest email',b.email],['Guest phone',b.phone]]:[])];
 const buttons=kind==='payment-submitted'?[['Review payment & mark paid',adminOrigin+'/host?section=bookings']]:admin?[['Accept & request payment',adminOrigin+reviewPath(b.id,'payment_pending')],['Reject booking',adminOrigin+reviewPath(b.id,'rejected')]]:kind==='confirmed'?[['View my booking',guestOrigin+'/my-bookings'],['Download invoice (PDF)',guestOrigin+'/api/bookings/invoice?id='+encodeURIComponent(b.id)]]:[[kind==='payment-pending'?'View booking & pay':'View my bookings',guestOrigin+'/my-bookings']];
 const text=[titles[kind],descriptions[kind],...rows.map(([k,v])=>`${k}: ${v}`),...(kind==='confirmed'||kind==='payment-submitted'||paidNow?[]:['This email is not a payment receipt.']),...buttons.map(([label,url])=>`${label}: ${url}`)].join('\n\n');
 const html=emailHtml({eyebrow:admin?(kind==='payment-submitted'?'Gomzo · Payment review':'Gomzo · Booking request'):'Gomzo · Your stay',title:titles[kind],intro:descriptions[kind],rows:rows as [string,string][],buttons:buttons.map(([label,url],i)=>({label,url,secondary:i>0})),notes:[...(kind==='confirmed'?['Your invoice (PDF) is attached. Please carry the original of the ID you shared for check-in.']:[]),...(kind!=='confirmed'&&kind!=='payment-submitted'&&!paidNow?['This email is not a payment receipt.']:[]),admin?'Sign in with your approved Google host account to act on this request.':'Questions? Reply to this email for booking support.'],preheader:`${titles[kind]} ${b.property_name} · ${b.check_in} to ${b.check_out}`});
 return {subject,text,html};
}

export function connectionTestEmail(){
 const subject='Gomzo booking emails — connection test';
 const intro='Your customer email connection is working. No booking was created or changed.';
 return {subject,text:intro,html:emailHtml({eyebrow:'Gomzo · Email connection',title:'Your booking emails are connected.',intro,notes:['This is a connection test for the platform owner.']})};
}

export type EmailButton = {label:string;url:string;secondary?:boolean};
export type EmailParts = {
 eyebrow:string;title:string;intro:string;rows?:[string,string][];
 buttons?:EmailButton[];notes?:string[];preheader?:string;
};
const font="Arial,Helvetica,sans-serif";
const esc=(value:unknown)=>escapeHtml(value);
// Add break opportunities for long references even when a mail client strips CSS.
const readable=(value:unknown)=>esc(value).replace(/[^\s<>&;]{24,}/g,token=>token.match(/.{1,20}/g)!.join('<wbr>'));
const emailLink=(value:string)=>{try{const u=new URL(value);return u.protocol==='https:'?u.href:guestOrigin}catch{return guestOrigin}};

export function emailHtml(p:EmailParts){
 const rows=(p.rows||[]).map(([key,value])=>`<tr class="gz-row"><td class="gz-k" width="38%" align="left" valign="top" style="width:38%;padding:13px 12px 13px 0;border-bottom:1px solid #e7e9e2;font-size:14px;line-height:21px;font-weight:400;color:#57665c;word-wrap:break-word;overflow-wrap:anywhere">${readable(key)}</td><td class="gz-v" width="62%" align="right" valign="top" style="width:62%;padding:13px 0;border-bottom:1px solid #e7e9e2;font-size:15px;line-height:22px;font-weight:700;color:#263f33;word-wrap:break-word;overflow-wrap:anywhere;word-break:break-word">${readable(value)}</td></tr>`).join('');
 const buttons=(p.buttons||[]).map(b=>`<tr><td style="padding:0 0 12px"><table role="presentation" width="100%" cellpadding="14" cellspacing="0" border="0" style="width:100%;border-collapse:separate;table-layout:fixed"><tr><td align="center" height="24" bgcolor="${b.secondary?'#f8eee8':'#263f33'}" style="background-color:${b.secondary?'#f8eee8':'#263f33'};border:1px solid ${b.secondary?'#e7d3c6':'#263f33'};border-radius:12px;mso-padding-alt:14px 20px"><a class="gz-btn" href="${esc(emailLink(b.url))}" style="display:block;padding:14px 20px;font-family:${font};font-size:16px;line-height:24px;font-weight:700;text-align:center;text-decoration:none;color:${b.secondary?'#87472f':'#ffffff'};word-wrap:break-word;overflow-wrap:anywhere;mso-padding-alt:0"><font color="${b.secondary?'#87472f':'#ffffff'}" face="Arial,Helvetica,sans-serif"><b>${readable(b.label)}</b></font></a></td></tr></table></td></tr>`).join('');
 const notes=(p.notes||[]).map(n=>`<p style="margin:0 0 10px;font-size:14px;line-height:22px;color:#57665c;word-wrap:break-word;overflow-wrap:anywhere">${readable(n)}</p>`).join('');
 return `<!doctype html><html lang="en" xmlns="http://www.w3.org/1999/xhtml"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-apple-disable-message-reformatting"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>${esc(p.title)}</title>
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings xmlns:o="urn:schemas-microsoft-com:office:office"><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><![endif]-->
<style>
body,table,td,th,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
table,td,th{mso-table-lspace:0pt;mso-table-rspace:0pt}
a[x-apple-data-detectors]{color:inherit!important;text-decoration:none!important}
@media only screen and (max-width:620px){
 .gz-outer{padding:16px 8px!important}
 .gz-card{border-radius:16px!important}
 .gz-header{padding:22px 20px!important}
 .gz-pad{padding:26px 20px 18px!important}
 .gz-footer{padding:20px!important}
 .gz-title{font-size:25px!important;line-height:32px!important}
 .gz-row th,.gz-row td{display:block!important;width:auto!important;text-align:left!important}
 .gz-k{padding:12px 0 2px!important;border-bottom:0!important}
 .gz-v{padding:0 0 12px!important}
}
</style></head><body style="margin:0;padding:0;width:100%;background-color:#f8f6ef;font-family:${font};color:#263f33">
<div aria-hidden="true" style="display:none!important;visibility:hidden;mso-hide:all;font-size:1px;line-height:1px;max-height:0;max-width:0;overflow:hidden;opacity:0">${esc(p.preheader||p.intro)}</div>
<table role="presentation" width="100%" cellpadding="16" cellspacing="0" border="0" bgcolor="#f8f6ef" style="width:100%;border-collapse:collapse;background-color:#f8f6ef;table-layout:fixed"><tr><td class="gz-outer" align="center" style="padding:32px 16px">
<!--[if mso]><table role="presentation" align="center" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" class="gz-card" width="100%" cellpadding="28" cellspacing="0" border="0" bgcolor="#ffffff" align="center" style="width:100%;max-width:600px;table-layout:fixed;border:1px solid #e2e6dc;border-radius:20px;border-collapse:separate;background-color:#ffffff;font-family:${font}">
<tr><td class="gz-header" bgcolor="#f8f6ef" style="padding:24px 32px;border-bottom:1px solid #e2e6dc;border-radius:20px 20px 0 0;background-color:#f8f6ef"><a href="${guestOrigin}/" style="display:inline-block;text-decoration:none"><img src="${guestOrigin}/brand/gomzo-email-logo.png" width="132" height="34" alt="Gomzo" style="display:block;width:132px;height:34px;border:0;outline:none;color:#263f33;font-size:24px;font-weight:700"></a></td></tr>
<tr><td class="gz-pad" style="padding:32px 32px 22px;word-wrap:break-word;overflow-wrap:anywhere">
<p style="margin:0 0 12px;font-size:12px;line-height:18px;letter-spacing:1px;font-weight:700;color:#87472f;text-transform:uppercase">${readable(p.eyebrow)}</p>
<h1 class="gz-title" style="margin:0 0 16px;font-size:28px;line-height:36px;font-weight:700;color:#263f33;word-wrap:break-word;overflow-wrap:anywhere">${readable(p.title)}</h1>
<p style="margin:0 0 22px;font-size:16px;line-height:26px;color:#415448;word-wrap:break-word;overflow-wrap:anywhere">${readable(p.intro)}</p>
${rows?`<table role="presentation" aria-label="Message details" width="100%" cellpadding="10" cellspacing="0" border="0" style="width:100%;table-layout:fixed;border-collapse:collapse;margin:0 0 24px">${rows}</table>`:''}
${buttons?`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;table-layout:fixed;border-collapse:collapse">${buttons}</table>`:''}
${notes}</td></tr>
<tr><td class="gz-footer" style="padding:20px 32px 24px;border-top:1px solid #e2e6dc;border-radius:0 0 20px 20px;font-size:13px;line-height:21px;color:#57665c;word-wrap:break-word;overflow-wrap:anywhere">
<p style="margin:0 0 8px;font-weight:700;color:#263f33">Gomzo · Thoughtful stays with a real host</p>
<p style="margin:0 0 8px"><a href="${guestOrigin}/" style="color:#415448;text-decoration:underline">www.gomzo.co</a></p>
<p style="margin:0">Need help? Reply to this email or contact <a href="mailto:customer@gomzo.co" style="color:#415448;text-decoration:underline">customer@gomzo.co</a>.<br>WhatsApp: <a href="https://wa.me/917410546696" style="color:#415448;text-decoration:underline">+91 74105 46696</a></p>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}
