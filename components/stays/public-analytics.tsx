'use client';
import {useEffect} from 'react';
import {analyticsId,analyticsPage,analyticsReferrer} from '@/lib/analytics';
// Enhanced measurement is OFF for this stream; public page views are explicitly controlled here.
export function PublicAnalytics({privateHost}:{privateHost:boolean}){
 useEffect(()=>{
  const w=window as any,key='ga-disable-'+analyticsId;
  if(privateHost||navigator.doNotTrack==='1'||w.doNotTrack==='1'){w[key]=true;return}
  // Analytics only after the visitor accepts in the cookie notice.
  let consent='';try{consent=localStorage.getItem('gomzo-cookie-consent')||''}catch{}
  if(consent!=='accepted'){w[key]=true;const again=()=>{try{if(localStorage.getItem('gomzo-cookie-consent')==='accepted')location.reload()}catch{}};window.addEventListener('gomzo-cookie-consent',again);return()=>window.removeEventListener('gomzo-cookie-consent',again)}
  let timer:ReturnType<typeof setTimeout>|undefined,lastPage='',waiting=false,disposed=false;
  const current=()=>analyticsPage(new URL(window.location.href));
  const send=()=>{
   timer=undefined;const page=current();if(disposed||!page){w[key]=true;return}
   w[key]=false;if(lastPage===page.page_location)return;
   w.dataLayer=w.dataLayer||[];w.gtag=w.gtag||function(){w.dataLayer.push(arguments)};
   const context={...page,page_referrer:analyticsReferrer(document.referrer),allow_google_signals:false,allow_ad_personalization_signals:false};
   w.gtag('set',context);
   if(!document.getElementById('gomzo-ga4')){
    w.gtag('js',new Date());w.gtag('config',analyticsId,{...context,send_page_view:false});
    const script=document.createElement('script');script.id='gomzo-ga4';script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+analyticsId;document.head.appendChild(script);
   }
   w.gtag('event','page_view',{...context,send_to:analyticsId});lastPage=page.page_location;
  };
  let viewed='';
  function record(event:'view'|'click'){
   try{
    if(disposed || localStorage.getItem('gomzo-cookie-consent')!=='accepted')return;
    void fetch('/api/activity-map',{method:'POST',headers:{'X-Gomzo-Event':event},keepalive:true,referrerPolicy:'origin'}).catch(()=>{});
   }catch{}
  }
  const schedule=()=>{
   if(timer!==undefined)clearTimeout(timer);timer=undefined;
   const page=current();w[key]=!page;
   if(!page){lastPage='';viewed='';return}
   if(viewed!==page.page_location){
    viewed=page.page_location;
    // Let the consent component sync its first-party cookie before the first request.
    queueMicrotask(()=>record('view'));
   }
   // Keep analytics off the critical rendering path.
   if(document.readyState==='complete')timer=setTimeout(send,1500);
   else if(!waiting){waiting=true;window.addEventListener('load',loaded,{once:true})}
  };
  const loaded=()=>{waiting=false;schedule()};
  const wrap=(original:History['pushState']):History['pushState']=>function(this:History,data:any,unused:string,url?:string|URL|null){
   const target=new URL(url==null?window.location.href:String(url),window.location.href);
   w[key]=!analyticsPage(target);const result=original.call(this,data,unused,url);schedule();return result;
  };
  const push=history.pushState,replace=history.replaceState,wrappedPush=wrap(push),wrappedReplace=wrap(replace);
  history.pushState=wrappedPush;history.replaceState=wrappedReplace;
  window.addEventListener('popstate',schedule);schedule();
  const onClick=(event:MouseEvent)=>{
   if(!event.isTrusted || !(event.target instanceof Element) ||
      !event.target.closest('a[href],button,[role="button"]') || !current())return;
   record('click');
  };
  document.addEventListener('click',onClick,true);
  return()=>{document.removeEventListener('click',onClick,true);disposed=true;if(timer!==undefined)clearTimeout(timer);window.removeEventListener('load',loaded);window.removeEventListener('popstate',schedule);if(history.pushState===wrappedPush)history.pushState=push;if(history.replaceState===wrappedReplace)history.replaceState=replace;w[key]=true};
 },[privateHost]);
 return null;
}
