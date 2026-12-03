import {ArrowRight,ArrowUpRight} from 'lucide-react';
import {breadcrumbs,jsonLd,origin} from '@/lib/seo';
import {ContactButton} from './contact-dialog';
import './seo-page.css';
const LINKS:[string,string][]=[['/','Explore stays'],['/stays/pune','Stays in Pune'],['/guides/where-to-stay-in-pune','Where to stay in Pune'],['/list-your-property','List your property'],['/how-it-works','How booking works'],['/about','About Gomzo'],['/contact','Contact Gomzo'],['/faq','Booking FAQs'],['/privacy','Privacy']];
export function SeoPage({title,description,path,children,crumbs=[],bare=false}:{title:string;description:string;path:string;children:React.ReactNode;crumbs?:{name:string;path:string}[];bare?:boolean}){return <div className="sp-page">
 <header className="sp-header"><a className="sp-brand" href="/" aria-label="Gomzo home"><img src="/brand/gomzo-wordmark.png" alt="Gomzo" width={240} height={61}/></a><nav aria-label="Main"><a href="/" className={path.startsWith('/stays')?'active':''}>Find a stay</a><a href="/how-it-works" className={path==='/how-it-works'?'active':''}>How it works</a><a href="/faq" className={path==='/faq'?'active':''}>FAQs</a><a href="/contact" className={path==='/contact'?'active':''}>Contact</a></nav><a className="sp-header-cta" href="/">Explore stays <ArrowUpRight size={15}/></a></header>
 <main className="sp-main">
  {!bare&&<div className="sp-hero"><nav aria-label="Breadcrumb" className="sp-crumbs"><a href="/">Gomzo</a><span>/</span>{crumbs.map(c=><span key={c.path} className="sp-crumb"><a href={c.path}>{c.name}</a><span>/</span></span>)}<span aria-current="page">{title}</span></nav><h1>{title}</h1><p className="sp-lead">{description}</p></div>}
  <div className="sp-body">{children}</div>
 </main>
 <section className="sp-cta"><div><span className="sp-eyebrow">READY WHEN YOU ARE</span><h2>Find a home that <em>feels right.</em></h2><p>Discover host-confirmed homes across cities. Browse published locations and request your dates before payment.</p></div><div className="sp-cta-actions"><a className="sp-btn light" href="/">Explore stays <ArrowRight size={16}/></a><ContactButton className="sp-btn ghost">Contact us</ContactButton></div></section>
 <footer className="sp-footer"><nav aria-label="Learn about Gomzo">{LINKS.filter(([url])=>url!==path).map(([url,label])=><a key={url} href={url}>{label}</a>)}</nav><small>© {new Date().getFullYear()} Gomzo · Thoughtful homes. Personal hospitality.</small></footer>
 <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd({'@context':'https://schema.org','@graph':[{'@type':path==='/contact'?'ContactPage':path==='/about'?'AboutPage':path.startsWith('/stays')?'CollectionPage':'WebPage','@id':origin+path+'#webpage',url:origin+path,name:title,description,isPartOf:{'@id':origin+'/#website'},about:{'@id':origin+'/#organization'},breadcrumb:{'@id':origin+path+'#breadcrumb'}},{...breadcrumbs([{name:'Gomzo',path:'/'},...crumbs,{name:title,path}]),'@id':origin+path+'#breadcrumb'}]})}}/>
 </div>}
export function Answer({question,children}:{question:string;children:React.ReactNode}){return <section className="sp-answer"><h2>{question}</h2><p>{children}</p></section>}
