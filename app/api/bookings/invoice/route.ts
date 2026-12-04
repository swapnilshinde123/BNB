import {database,identity,json} from '@/lib/server';
import {canManageBooking,ensureTenancy} from '@/lib/tenancy';
import {bookingInvoice,invoiceFileName} from '@/lib/invoice';
// The PDF invoice of a confirmed booking, for the guest who booked it or the home's host.
export async function GET(req:Request){
 const u=await identity();if(!u)return json({error:'Please sign in to download your invoice.'},401);
 const id=new URL(req.url).searchParams.get('id')||'';
 if(!/^ANG-[A-F0-9]{8}$/.test(id))return json({error:'Booking not found.'},404);
 await ensureTenancy();
 const row=await database().prepare('SELECT user_id,email FROM bookings WHERE id=?').bind(id).first<{user_id:string;email:string}>();
 if(!row||!(row.user_id===u.userId||String(row.email).toLowerCase()===u.email.toLowerCase()||await canManageBooking(id)))return json({error:'Booking not found.'},404);
 const inv=await bookingInvoice(id);
 if(!inv)return json({error:'The invoice is ready once your host confirms the booking.'},409);
 return new Response(inv.pdf,{headers:{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="${invoiceFileName(id)}"`,'Cache-Control':'private, no-store'}});
}
