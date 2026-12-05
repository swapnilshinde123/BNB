import {isPrivateSurface,publicPages,origin} from './seo';
export const analyticsId='G-DTHV6T81QK';
// Only deliberately public routes. Never send query strings, fragments or private/account URLs.
export function analyticsPage(url:URL){
 if(url.origin!==origin||isPrivateSurface(url.hostname,url.pathname,url.search))return null;
 if(!publicPages.includes(url.pathname)&&!/^\/stays\/[a-z0-9-]+(?:\/[a-z0-9-]+)?\/?$/.test(url.pathname)&&!/^\/rooms\/[A-Za-z0-9_-]{1,120}\/?$/.test(url.pathname))return null;
 if(['email','phone','name','token','code','booking','booking_id','return_to','resume'].some(k=>url.searchParams.has(k)))return null;
 return {page_location:origin+url.pathname,page_title:url.pathname==='/'?'GOMZO':'GOMZO · '+url.pathname};
}
export function analyticsReferrer(value:string){try{return new URL(value).origin}catch{return ''}}
