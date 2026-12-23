import {pageMetadata} from '@/lib/seo';
import {brand} from '@/lib/brand';

export const metadata=pageMetadata('Terms of use · Gomzo','The rules for using Gomzo as a guest or a host: booking requests, payments, cancellations, house rules and your responsibilities.','/terms');

const S=({h,children}:{h:string;children:React.ReactNode})=><div><h2>{h}</h2>{children}</div>;

export default function TermsPage(){
 return <main style={{maxWidth:780,margin:'0 auto',padding:'64px 24px 96px',lineHeight:1.8}}>
  <a href="/" style={{display:'inline-block',marginBottom:36,fontWeight:700}}>← Gomzo</a>
  <span className="eyebrow">THE RULES, IN PLAIN WORDS</span>
  <h1 style={{fontSize:'clamp(32px,6vw,48px)',margin:'16px 0'}}>Terms of use.</h1>
  <p style={{marginBottom:32}}>Updated 23 December 2026. These terms apply when you browse Gomzo, request or make a booking, or list a home. By using Gomzo you agree to them. Please also read our <a href="/privacy">Privacy notice</a>.</p>
  <section style={{display:'grid',gap:24}}>
   <S h="What Gomzo is"><p>Gomzo is a platform that helps guests find homestays and short-stay apartments and send booking requests to the hosts who manage them. Unless a home is marked as run by Gomzo, the stay is provided by the host, and the host is responsible for the home, its condition and the stay itself.</p></S>
   <S h="Your account"><p>You sign in with Google. Keep your account secure and give accurate details, including your name and WhatsApp number. You must be at least 18 years old to book. We may suspend accounts that are misused, give false details or break these terms.</p></S>
   <S h="Booking requests and confirmation"><p>Sending a request does not confirm a booking. The host reviews each request and may accept or decline it. Once accepted, you pay the amount shown. Your booking is confirmed only after payment is received and verified, and you will see this in My bookings. Prices are shown per night with GST and any fees listed before you pay.</p></S>
   <S h="Payments"><p>Online payments are processed by our payment partner. Gomzo does not see or store your full card or UPI details. Where a host asks for payment by UPI or bank transfer, pay only the exact amount shown in your booking, and only to the details shown on Gomzo.</p></S>
   <S h="Cancellations and refunds"><p>Unless the listing says otherwise, you can cancel for free until 24 hours before check-in. After that, the payment may not be refundable. If a host declines or cancels a paid booking, you get a full refund. Online refunds are returned to the original payment method, usually within a few working days.</p></S>
   <S h="Guest ID and house rules"><p>Hosts may ask for a valid government ID before check-in, as Indian law requires for short stays. Follow the house rules, the guest count you booked and the check-in and check-out times. You are responsible for damage you or your guests cause during the stay.</p></S>
   <S h="Hosts"><p>Hosts must have the right to rent their home, keep listing details, photos, prices and availability accurate, follow local laws and registration rules, and treat every guest fairly. Hosts must not ask guests to pay outside Gomzo for bookings made on Gomzo. Gomzo may review, pause or remove listings that break these terms.</p></S>
   <S h="Reviews and content"><p>Reviews must be honest and about a real stay. Do not post anything false, abusive or private about another person. You keep ownership of what you upload, and you let Gomzo show it on the platform to run the service.</p></S>
   <S h="What you must not do"><p>Do not misuse Gomzo: no fake bookings or listings, spam, scraping, attempts to break security, or using Gomzo for anything illegal.</p></S>
   <S h="Our responsibility"><p>We work to keep Gomzo accurate and available, but we cannot promise it will always be error-free. To the extent the law allows, Gomzo is not responsible for a host's home or conduct, or for indirect losses. Nothing in these terms limits rights you have under Indian consumer law.</p></S>
   <S h="Changes and contact"><p>We may update these terms. The date at the top shows the latest version. These terms are governed by the laws of India, with courts in Pune having jurisdiction. Questions? Email <a href={'mailto:'+brand.email}>{brand.email}</a> or message us on WhatsApp at {brand.whatsappLabel}.</p></S>
  </section>
 </main>;
}
