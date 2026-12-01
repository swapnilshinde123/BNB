import {pageMetadata} from '@/lib/seo';
import {hostPlanMarkup} from './markup';
import {streetSvg} from './street';
import {HostPlanJoin} from './join';
import './host-plan.css';
export const metadata=pageMetadata('Gomzo Host Plan: No Monthly Fee, ₹100 per Booking | List Your Home in Pune','Host on Gomzo with no monthly or platform fee. Pay ₹100 only when a guest books through Gomzo, add multiple homes free for 6 months, and manage every platform in one calendar.','/host-plan');
export default function HostPlanPage(){
 const html=hostPlanMarkup.replace('<svg id="street" viewBox="0 0 1200 170" preserveAspectRatio="xMidYMax slice"></svg>','<svg id="street" viewBox="0 0 1200 170" preserveAspectRatio="xMidYMax slice">'+streetSvg()+'</svg>');
 return <><main className="hp" dangerouslySetInnerHTML={{__html:html}}/><HostPlanJoin/></>}
