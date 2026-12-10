import {SeoPage,Answer} from '@/components/stays/seo-page';
import {HostEnquiry} from '@/components/stays/host-enquiry';
import {pageMetadata,jsonLd,origin} from '@/lib/seo';
export const metadata=pageMetadata('List Your Property on Gomzo | Become a Host','List your flat, villa or second home on Gomzo. You set the price and dates, review every booking request and confirm guests yourself.','/list-your-property');
const faqs:[string,string][]=[
 ['Who can list a property on Gomzo?','Owners and property managers of furnished homes across cities in India: studios, 1 to 4 BHK apartments, villas and second homes. Send a request below with your details and the number of properties, and the Gomzo team will get in touch to help you set up your listings.'],
 ['How do bookings work for hosts?','Guests send a booking request for their dates. Nothing is confirmed automatically: you review each request, accept or decline it, and the stay is confirmed only after you verify the guest’s payment. Requested dates are held while you decide, so the same nights cannot be double-booked.'],
 ['Do I control my prices and availability?','Yes. You set the nightly rate for each home, and you can raise rates for weekends, festivals and long weekends or set prices for specific dates. You can block dates when the home is not available and pause a listing at any time from the host dashboard.'],
 ['What do I need to get started?','A few good photos of each room, the home’s area, city and full address, the number of guests, bedrooms and bathrooms, the amenities you offer and a short description of what guests will love. The full address stays private and is not shown on the public listing.'],
 ['How do guests find a property in my city?','Guests can search by destination and compare the published homes in that location. Add your correct city, neighbourhood, map location and actual amenities so guests can assess whether the home suits their trip. Published availability depends on approved listings and the dates guests choose.'],
];
export default function ListYourProperty(){return <SeoPage title="List your property on Gomzo" description="Turn your flat, villa or second home into a homestay or short-stay apartment. You stay in control: you set the rates and dates, review every request and confirm guests yourself." path="/list-your-property">
 <HostEnquiry/>
 <Answer question="What does it cost to host on Gomzo?">No monthly fee and no platform fee — you pay ₹100 only when a guest books through Gomzo. Multiple homes are free for your first 6 months and ₹2 lakh insurance for 1 year is included. <a href="/host-plan">See the full host plan</a>.</Answer>
 {faqs.map(([q,a])=><Answer key={q} question={q}>{a}</Answer>)}
 <Answer question="Ready to welcome guests?">Use the <b>List your property</b> button above to send your details. Prefer to talk first? Visit the <a href="/contact">contact page</a>.</Answer>
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd({'@context':'https://schema.org','@type':'FAQPage',url:origin+'/list-your-property',mainEntity:faqs.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))})}}/>
</SeoPage>}
