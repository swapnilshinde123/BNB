import {SeoPage,Answer} from '@/components/stays/seo-page';
import {pageMetadata,areaPages,areaPath} from '@/lib/seo';
import {seoHomes} from '@/lib/seo-inventory';
import {money} from '@/lib/properties';
export const metadata=pageMetadata('About Gomzo | Host-confirmed homestays in Pune','Gomzo (G-O-M-Z-O) is an online platform for host-confirmed homestays and short-stay apartments, starting in Pune. Learn how it works and who it is for.','/about');
export default async function About(){
 const homes=await seoHomes();
 const areas=[...new Set(homes.map(h=>h.area))];
 const areaLinks=Object.keys(areaPages).filter(k=>areaPages[k].area&&areas.includes(areaPages[k].area!));
 const from=homes.length?money(Math.min(...homes.map(h=>h.price))):'';
 return <SeoPage title="About Gomzo" description="Gomzo is an online platform for booking homestays and short-stay apartments in India, starting in Pune. Stay a little. Live a lot." path="/about">
  <Answer question="What is Gomzo?">Gomzo (spelt G-O-M-Z-O, and pronounced “gom-zo”) is a website for finding and booking homestays and short-stay apartments. Every home on Gomzo is run by a real host, and every booking starts as a request: you send it for free, the host reviews it, and you pay only after the host says yes. Gomzo is not related to “gonzo” journalism or the Muppets character.</Answer>
  <Answer question="Where does Gomzo have homes?">Gomzo started in Pune, Maharashtra. {homes.length?<>Today you can book {homes.length} home{homes.length>1?'s':''} in {areaLinks.map((k,i)=><span key={k}>{i?(i===areaLinks.length-1?' and ':', '):''}<a href={areaPath(k)}>{areaPages[k].area}</a></span>)}{from?<>, from {from} a night</>:null}.</>:'New homes are being added.'} More neighbourhoods and cities will follow as new hosts join. <a href="/stays/pune">See all stays in Pune</a>.</Answer>
  <Answer question="How is Gomzo different?">On many booking sites you pay upfront. On Gomzo, sending a request costs ₹0 and a host confirms it before you pay, so you never pay for a stay that the host has not agreed to. You pay by UPI, you see the full price including 5% GST before you send a request, and once you have booked you can message your host directly on WhatsApp.</Answer>
  <Answer question="Who is Gomzo for?">Gomzo is for people who want a home of their own for a few nights rather than a hotel room: work trips, families visiting the city, couples on a weekend away, and people moving to Pune who need a place while they look for something longer. Stays can be from one night up to 90 nights.</Answer>
  <Answer question="Who are the hosts?">Hosts are local home owners and small hospitality companies. They list their homes on Gomzo, set their own prices and dates, review every booking request and confirm guests themselves. New host companies are approved by the Gomzo team before their homes go live. <a href="/list-your-property">List your property on Gomzo</a>.</Answer>
  <Answer question="How can I contact Gomzo?">Write to <a href="mailto:customer@gomzo.co">customer@gomzo.co</a> or use the <a href="/contact">contact page</a>. A real person from the Gomzo team replies.</Answer>
  <p><a href="/how-it-works">See how booking works</a> · <a href="/faq">Booking FAQs</a></p>
 </SeoPage>}
