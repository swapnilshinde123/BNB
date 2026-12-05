import {money} from '@/lib/properties';
// Host bookings list: where an online (Cashfree) payment's money is, and every amount Gomzo kept back.
type G={gateway_status?:string|null;gateway_amount?:number|null;gateway_host_amount?:number|null;gateway_gomzo_amount?:number|null;gateway_fee_amount?:number|null;gateway_fee_gst_amount?:number|null;gateway_gst_amount?:number|null;gateway_charge_amount?:number|null;gateway_vendor?:string|null;gateway_release_at?:number|null;gateway_released_at?:number|null;gateway_release_error?:string|null;gateway_refund_status?:string|null;gateway_refunded_at?:number|null;gateway_refund_error?:string|null;status?:string};
const when=(ms:number)=>new Date(ms).toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'Asia/Kolkata'});

/** The deductions from one booking, line by line, as the host sees them. */
export function PayoutBreakdown({b}:{b:G}){
 const total=Number(b.gateway_amount||0),rows:[string,number][]=[
  ['Gomzo service fee',Number(b.gateway_fee_amount||0)],
  ['GST on Gomzo service fee (18%)',Number(b.gateway_fee_gst_amount||0)],
  ['Booking GST (5%, Gomzo files it)',Number(b.gateway_gst_amount||0)],
  ['Payment charges (Cashfree)',Number(b.gateway_charge_amount||0)],
 ];
 return <dl className="payout-breakdown">
  <div><dt>Guest paid</dt><dd>{money(total)}</dd></div>
  {rows.filter(([,v])=>v>0).map(([k,v])=><div key={k}><dt>− {k}</dt><dd>{money(v)}</dd></div>)}
  <div className="payout-breakdown-you"><dt>You get</dt><dd>{money(Number(b.gateway_host_amount||0))}</dd></div>
 </dl>;
}

export function PayoutNote({b}:{b:G}){
 const host=Number(b.gateway_host_amount||0),total=Number(b.gateway_amount||0);
 if(b.gateway_refund_error)return <span className="payout-note payout-bad" title={b.gateway_refund_error}>Refund failed · retry from Cashfree</span>;
 if(b.gateway_status==='refunded')return <span className="payout-note">Refunded {money(total)} to guest{b.gateway_refund_status&&b.gateway_refund_status!=='SUCCESS'?' · '+b.gateway_refund_status.toLowerCase():''}</span>;
 if(b.gateway_status!=='paid')return <span className="muted">Reviewed</span>;
 if(!b.gateway_vendor||host<=0)return <span className="payout-note">Paid online · {money(total)} to Gomzo</span>;
 const label=b.status!=='confirmed'?`Paid online · you get ${money(host)}`:b.gateway_released_at?`${money(host)} paid out to you`:`${money(host)} to you after check-out${b.gateway_release_at?' · '+when(b.gateway_release_at):''}`;
 return <details className="payout-details"><summary className={'payout-note'+(b.gateway_released_at?' payout-done':'')} title={b.gateway_release_error||undefined}>{label}</summary><PayoutBreakdown b={b}/></details>;
}
