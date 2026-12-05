'use client';
import {usePathname} from 'next/navigation';
import {brandSchema,homepageSchema,jsonLd,isPrivateSurface,origin} from '@/lib/seo';
export function SiteStructuredData({privateHost}:{privateHost:boolean}){const path=usePathname();if(privateHost||isPrivateSurface('www.gomzo.co',path))return null;return <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(path==='/'?homepageSchema():['/privacy','/host-plan'].includes(path)?{...brandSchema(),'@graph':[...brandSchema()['@graph'],{'@type':'WebPage','@id':origin+path+'#webpage',url:origin+path,name:path==='/privacy'?'Privacy at GOMZO':'GOMZO Host Plan',isPartOf:{'@id':origin+'/#website'},about:{'@id':origin+'/#organization'},inLanguage:'en-IN'}]}:brandSchema())}}/>}
