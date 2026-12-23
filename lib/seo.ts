import {homepageFaqs,homepageReviewedDate} from './homepage-content';
import {brand} from './brand';
import type {Metadata} from 'next';
export const origin=brand.origin;
export const homeTitle='GOMZO | Book Homestays, Vacation Rentals & Short Stays';
export const homeDescription='Discover comfortable homestays, private apartments and memorable short stays with GOMZO. Find your perfect stay in India. Stay a Little. Live a Lot.';
// Area and use-case landing pages, served at /stays/pune/<slug>.
export const areaPages:Record<string,{title:string;area?:string;type?:string;category?:string}>={
 'koregaon-park':{title:'Stays in Koregaon Park, Pune',area:'Koregaon Park'},'viman-nagar':{title:'Stays in Viman Nagar, Pune',area:'Viman Nagar'},'kalyani-nagar':{title:'Stays in Kalyani Nagar, Pune',area:'Kalyani Nagar'},baner:{title:'Stays in Baner, Pune',area:'Baner'},wakad:{title:'Stays in Wakad, Pune',area:'Wakad'},hinjewadi:{title:'Stays in Hinjewadi, Pune',area:'Hinjewadi'},pashan:{title:'Stays in Pashan, Pune',area:'Pashan'},'studio-apartments':{title:'Studio apartments in Pune',type:'Studio'},'1bhk':{title:'1 BHK short stays in Pune',type:'1 BHK'},'2bhk':{title:'2 BHK short stays in Pune',type:'2 BHK'},'family-friendly':{title:'Family-friendly stays in Pune',category:'Family friendly'},'work-friendly':{title:'Work-friendly apartments in Pune',category:'Work-friendly'},'design-led':{title:'Design-led homestays in Pune',category:'Design-led'},'city-views':{title:'Stays with city views in Pune',category:'City views'}
};
export const areaPath=(slug:string)=>'/stays/pune/'+slug;
export const publicPages=['/','/stays/pune','/guides/where-to-stay-in-pune','/list-your-property','/host-plan','/about','/contact','/how-it-works','/faq','/privacy','/terms'];
// Link previews (WhatsApp, LinkedIn, X): a home or area page shows its own photo; other pages show the Gomzo card.
export function pageMetadata(title:string,description:string,path:string,photo?:{url:string;alt:string}):Metadata{const card={url:origin+brand.socialImage,width:1200,height:630,alt:brand.name+' — '+brand.tagline};const image=photo?{url:photo.url,alt:photo.alt}:card;return {title,description,alternates:{canonical:origin+path},openGraph:{type:'website',siteName:brand.name,title,description,url:origin+path,locale:'en_IN',images:[image]},twitter:{card:'summary_large_image',title,description,images:[image.url]}}}
export const privateMetadata:Metadata={robots:{index:false,follow:false}};
export function jsonLd(value:unknown){return JSON.stringify(value).replace(/</g,'\\u003c')}
export function brandSchema(){return {'@context':'https://schema.org','@graph':[{'@type':'Organization','@id':origin+'/#organization',name:brand.name,alternateName:[...brand.alternateNames],url:origin+'/',slogan:brand.tagline,description:brand.description,logo:{'@id':origin+'/#logo'},image:{'@id':origin+'/#logo'},email:brand.email,telephone:brand.telephone,contactPoint:{'@type':'ContactPoint',telephone:brand.telephone,contactType:'customer service',email:brand.email,availableLanguage:['en-IN'],areaServed:'IN'},areaServed:{'@type':'Country',name:brand.country},sameAs:[...brand.profiles]},{'@type':'ImageObject','@id':origin+'/#logo',url:origin+brand.logo,contentUrl:origin+brand.logo,caption:brand.name},{'@type':'WebSite','@id':origin+'/#website',name:brand.name,alternateName:[...brand.alternateNames],url:origin+'/',description:brand.description,publisher:{'@id':origin+'/#organization'},inLanguage:brand.language},{'@type':'Service','@id':origin+'/#accommodation-service',name:'Accommodation discovery and booking requests',serviceType:'Homestays, vacation rentals, private apartments and short stays',provider:{'@id':origin+'/#organization'},areaServed:{'@type':'Country',name:brand.country},url:origin+'/'}]}}
export function breadcrumbs(items:{name:string;path:string}[]){return {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:items.map((i,index)=>({'@type':'ListItem',position:index+1,name:i.name,item:origin+i.path}))}}
// Crawlers sometimes lift fragments out of JS bundles (e.g. "/about:1bcz2a9", "/$", "/&")
// and request them as pages. Send those to the real public page with a permanent redirect.
export function junkPathRedirect(path:string){
  let p=path;try{p=decodeURIComponent(path)}catch{}
  const clean=p.replace(/:[^/]*$/,'').replace(/[$&]+$/,'').replace(/(.)\/+$/,'$1')||'/';
  if(clean===p)return null;
  return publicPages.includes(clean)||/^\/stays\/(pune\/)?[a-z0-9-]+$/.test(clean)?clean:null;
}
export function isPrivateSurface(host:string,path:string,query=''){
 const first=path.split('/')[1];
 return host.startsWith('admin.')||host.includes('stays-admin.')||host.endsWith('.workers.dev')||['api','admin','host','account','checkout','payment','payments','booking','confirmation','s','login','join','investor','analitic','analytics','my-bookings','saved','saved-homes','tv','tv-app','tvscreen'].includes(first)||['section','property','resume','search','checkIn','checkOut','guests','sort','category'].some(key=>new URLSearchParams(query).has(key));
}

export function homepageSchema(){const base=brandSchema();return {'@context':base['@context'],'@graph':[...base['@graph'],{'@type':'WebPage','@id':origin+'/#webpage',url:origin+'/',name:homeTitle,description:homeDescription,inLanguage:brand.language,isPartOf:{'@id':origin+'/#website'},about:{'@id':origin+'/#organization'},author:{'@id':origin+'/#organization'},dateModified:homepageReviewedDate},{'@type':'FAQPage','@id':origin+'/#faq',isPartOf:{'@id':origin+'/#webpage'},mainEntity:homepageFaqs.map(item=>({'@type':'Question',name:item.question,acceptedAnswer:{'@type':'Answer',text:item.answer}}))}]}}

// IndexNow: pages changed since the last ping (by sitemap lastmod), or all of them the first time.
export function changedSince(entries:{path:string;lastmod:string}[],last:string|null){return entries.filter(e=>!last||e.lastmod>=last).map(e=>origin+e.path)}
