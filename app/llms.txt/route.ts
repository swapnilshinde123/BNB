import {brand} from '@/lib/brand';
import {propertyPath,cityCollections} from '@/lib/seo-paths';
import {cityOf} from '@/lib/location';
import {origin,areaPages,areaPath} from '@/lib/seo';
import {seoHomes,matchingHomes,indexableCollection} from '@/lib/seo-inventory';
import {money} from '@/lib/properties';
import {countLabel} from '@/lib/count-label';
import {POLICY_TEXT} from '@/lib/cancellation';
// llms.txt (llmstxt.org): a plain summary for AI assistants. Built from the live published homes so new homes
// and areas appear without a code change. Prices are "from" rates; the booking quote is the real price.
const link=(name:string,path:string,note:string)=>`- [${name}](${origin}${path}): ${note}`;
export async function GET(){
 let homes:Awaited<ReturnType<typeof seoHomes>>=[];try{homes=await seoHomes()}catch{}
 const areas=Object.entries(areaPages).map(([slug,g])=>({slug,g,list:matchingHomes(homes,slug)})).filter(a=>indexableCollection(a.list));
 const body=`# ${brand.name}
> ${brand.tagline} Official website: [${origin}/](${origin}/) — ${brand.description} Available locations come from the published collection in India.

## About ${brand.name}
Gomzo is an online accommodation discovery and booking platform for travellers, families and work trips. Guests browse published homes, see the exact total for their dates (nightly price plus 5% GST), add guest details and ID, and book. A real host reviews and confirms every stay. Payment is by UPI. Available cities and homes depend on the current published collection.

## Homes
${homes.length?homes.map(p=>link(`${p.name}, ${p.area}`,propertyPath(p),`${p.type||'Home'} in ${p.area}, ${cityOf(p)} for up to ${countLabel(p.guests,'guest')}, from ${money(p.price)}/night plus GST.`)).join('\n'):'- See the live collection on the home page.'}

## Published cities
${cityCollections(homes).map(g=>link(g.city+', '+g.state,g.path,countLabel(g.homes.length,'published home'))).join('\n')}

## Pune areas and collections
${[...(homes.some(p=>cityOf(p).toLowerCase()==='pune')?[link('All Pune stays','/stays/pune','Every published home in Pune.')]:[]),...areas.map(a=>link(a.g.title,areaPath(a.slug),countLabel(a.list.length,'home')+' on Gomzo.'))].join('\n')}

## Guides and help
${[link('Where to stay in Pune','/guides/where-to-stay-in-pune','Neighbourhood guide for short stays.'),link('How booking works','/how-it-works','Booking, host review, payment and confirmation.'),link('Booking FAQs','/faq','Dates, guests, ID, prices, coupons and cancellations.'),link('About Gomzo','/about','The platform, guests and hosts.'),link('List your property','/list-your-property','Host enquiry.'),link('Host plan','/host-plan','Hosting terms and fees.'),link('Contact Gomzo','/contact','Booking and hosting help.'),link('Privacy','/privacy','Personal data information.'),link('Sitemap','/sitemap.xml','Every public URL.'),link('Full information','/llms-full.txt','More detail on booking and pricing.')].join('\n')}

## Key facts
- Check-in 12:00 noon, check-out 10:00 AM (confirm exceptions with the host).
- Prices: nightly rate by date (weekend and festival rates can apply) plus 5% GST, shown before booking.
- Coupons: some homes offer first-stay, weekend or festival coupons; they apply only when the guest taps Apply, one per booking.
- Cancellation: ${POLICY_TEXT}
- Contact: [customer@gomzo.co](mailto:customer@gomzo.co), [contact page](${origin}/contact), [LinkedIn](https://www.linkedin.com/company/gomzo/).

## Accuracy
This file is generated from the live published homes but is not an availability feed. Use the property page and booking quote for current dates and prices. Private accounts, IDs, host dashboards and booking records are not public sources.
`;
 return new Response(body,{headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=3600'}});
}
