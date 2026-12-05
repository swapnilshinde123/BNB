import {money} from '@/lib/properties';
// Host bookings list: where an online (Cashfree) payment's money is.
type G={gateway_status?:string|null;gateway_amount?:number|null;gateway_host_amount?:number|null;gateway_gomzo_amount?:number|null;gateway_fee_amount?:number|null;gateway_gst_amount?:number|null;gateway_charge_amount?:number|null;gateway_vendor?:string|null;gateway_release_at?:number|null;gateway_released_at?:number|null;gateway_release_error?:string|null;gateway_refund_status?:string|null;gateway_refunded_at?:number|null;gateway_refund_error?:string|null;status?:string};
const when=(ms:number)=>new Date(ms).toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'Asia/Kolkata'});
export function PayoutNote({b}:{b:G}){
 const host=Number(b.gateway_host_amount||0),total=Number(b.gateway_amount||0);
 if(b.gateway_refund_error)return <span className="payout-note payout-bad" title={b.gateway_refund_error}>Refund failed · retry from Cashfree</span>;
 if(b.gateway_status==='refunded')return <span className="payout-note">Refunded {money(total)} to guest{b.gateway_refund_status&&b.gateway_refund_status!=='SUCCESS'?' · '+b.gateway_refund_status.toLowerCase():''}</span>;
 if(b.gateway_status!=='paid')return <span className="muted">Reviewed</span>;
 if(!b.gateway_vendor||host<=0)return <span className="payout-note">Paid online · {money(total)} to Gomzo</span>;
 if(b.status!=='confirmed')return <span className="payout-note">Paid online · {money(total)}</span>;
 if(b.gateway_released_at)return <span className="payout-note payout-done" title={b.gateway_release_error||undefined}>{money(host)} paid out to host</span>;
 return <span className="payout-note" title={b.gateway_release_error||`Booking ${money(total)} − Gomzo fee ${money(Number(b.gateway_fee_amount||0))} − GST ${money(Number(b.gateway_gst_amount||0))} − Cashfree ${money(Number(b.gateway_charge_amount||0))}`}>{money(host)} to host after check-out{b.gateway_release_at?' · '+when(b.gateway_release_at):''}</span>;
}
