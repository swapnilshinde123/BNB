import {entrySource,recordOpen} from '../lib/website-opens';
import {locationContext,requestPlace} from '../lib/activity-location';
import {timingStore,type Timing} from '../lib/timing';
import {queueHostSetupReminders} from '../lib/host-setup';
import {queueFirstBookingOffer,queueChristmasGreeting,queueNewYearGreeting} from '../lib/marketing';
import {purgeGuestIds} from "../lib/guest-id";
import {syncDueChannels} from "../lib/channels";
import {drainPlatformEmails} from "../lib/email/platform";
import {drainEmails} from '../lib/email/service';
import {expireHolds} from '../lib/payment-hold';
import {releaseDuePayouts} from '../lib/gateway';
import {syncDueAirbnbReviews} from '../lib/airbnb-reviews';
import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import {origin,isPrivateSurface,publicPages,junkPathRedirect,areaPages} from '../lib/seo';

import {pingIndexNow} from '../lib/indexnow';
import {edgeCacheKey,cacheableResponse,EDGE_CACHE_SECONDS} from '../lib/edge-cache';
import {publicApiRule,cachedPublicApi,withEtag,changesPublicData,bumpDataVersion,dataVersion} from '../lib/api-cache';
import {rejectCrossSiteWrite,protectResponse,overLimit,tooManyRequests,workersDevRedirect} from '../lib/security';

const worker = {
  async scheduled(controller:ScheduledController) {
    if(controller?.cron==='2-59/5 * * * *'){await expireHolds().catch(e=>console.error('Payment hold expiry failed',e));await releaseDuePayouts().catch(e=>console.error('Host payout release failed',e));await queueHostSetupReminders();await queueFirstBookingOffer().catch(e=>console.error('Offer queue failed',e));await queueChristmasGreeting().catch(e=>console.error('Christmas queue failed',e));await queueNewYearGreeting().catch(e=>console.error('New Year queue failed',e));await drainPlatformEmails();return}
    // Cloudflare invokes this even when nobody has the website open.
    const results=await Promise.allSettled([pingIndexNow(),syncDueAirbnbReviews(),expireHolds(),releaseDuePayouts(),drainEmails(),drainPlatformEmails(),purgeGuestIds(),syncDueChannels(),queueHostSetupReminders()]);
    const failure=results.find(r=>r.status==='rejected');if(failure?.status==='rejected')throw failure.reason;
  },
  fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    const url=new URL(request.url);
    if(rejectCrossSiteWrite(request))return protectResponse(Response.json({error:'Request origin not allowed.'},{status:403}),true,url.protocol==='https:');
    const realHost=workersDevRedirect(url,request.method);if(realHost)return Response.redirect(realHost,301);
    const legacyArea=url.pathname.match(/^\/stays\/([a-z0-9-]+)\/?$/)?.[1];
    if(['GET','HEAD'].includes(request.method)&&legacyArea&&legacyArea!=='pune'&&areaPages[legacyArea])return Response.redirect(origin+'/stays/pune/'+legacyArea+url.search,301);
    const junkTarget=['GET','HEAD'].includes(request.method)&&['gomzo.co','www.gomzo.co'].includes(url.hostname)?junkPathRedirect(url.pathname):null;
    if(junkTarget)return Response.redirect(origin+junkTarget,301);
    if(['GET','HEAD'].includes(request.method)&&url.hostname==='gomzo.co'&&(publicPages.includes(url.pathname)||/^\/(stays|rooms|s)\//.test(url.pathname)||['/robots.txt','/sitemap.xml','/llms.txt'].includes(url.pathname))&&!/(aangan_google_session|gomzo_session)=/.test(request.headers.get('cookie')||''))return Response.redirect(origin+url.pathname+url.search,308);
    const run=():Promise<Response>=>{
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    const started=Date.now(),timing:Timing|null=url.pathname.startsWith('/api/')?{n:0,ms:0}:null;
    const response = overLimit(request,env as any).then(limited=>limited?tooManyRequests(url.protocol==='https:'):runWithConnectorBinding(binding, () => timing?timingStore.run(timing,()=>locationContext.run(requestPlace(request),()=>handler.fetch(request, env, ctx))):handler.fetch(request, env, ctx)));
    ctx.waitUntil(Promise.resolve(response).then(() => Promise.allSettled([drainEmails(),drainPlatformEmails(),purgeGuestIds()])).catch(() => console.error('Booking email delivery unavailable')));
    return Promise.resolve(response).then(result=>{
      const privateData=url.pathname.startsWith('/api/')||isPrivateSurface(url.hostname,url.pathname,url.search)||/(?:^|;\s*)(?:gomzo_session|aangan_google_session)=/.test(request.headers.get('cookie')||'');
      // A change to homes, prices or calendars retires every cached public copy.
      if(changesPublicData(request,url,result.status))ctx.waitUntil(bumpDataVersion(env.CACHE_KV));
      result=protectResponse(result,privateData,url.protocol==='https:');
      if(timing){const value=`db;desc="${timing.n} queries";dur=${timing.ms}, app;dur=${Date.now()-started}`;try{result.headers.set('Server-Timing',value)}catch{result=new Response(result.body,result);result.headers.set('Server-Timing',value)}}
      if(!isPrivateSurface(url.hostname,url.pathname,url.search)&&result.status!==404)return result;
      const headers=new Headers(result.headers);headers.set('X-Robots-Tag','noindex, nofollow');
      return new Response(result.body,{status:result.status,statusText:result.statusText,headers});
    });
    };
    const apiRule=publicApiRule(request,url);
    if(apiRule)return cachedPublicApi(request,url,apiRule,env.CACHE_KV,ctx,run);
    const source=entrySource(request);
    const withOpen=(response:Promise<Response>)=>{
      if(source && env.DB)ctx.waitUntil(response.then(result=>{
        if(result.status===200 && result.headers.get('content-type')?.includes('text/html')){
          return recordOpen(env.DB!,source);
        }
      }).catch(()=>console.error('Website open counter unavailable')));
      return response;
    };
    if(url.pathname.startsWith('/api/'))return run().then(r=>withEtag(request,r));
    if(!edgeCacheKey(request,url))return withOpen(run());
    const cache=(caches as any).default as Cache;
    return withOpen(dataVersion(env.CACHE_KV).then(v=>edgeCacheKey(request,url,v)!).then(key=>cache.match(key).catch(()=>undefined).then(hit=>{
      if(hit){const h=new Headers(hit.headers);h.set('Cache-Control','no-cache');h.set('X-Edge-Cache','HIT');return new Response(hit.body,{status:200,headers:h})}
      return run().then(res=>{
        if(cacheableResponse(res)){const store=new Response(res.clone().body,{status:200,headers:new Headers(res.headers)});store.headers.set('Cache-Control','public, max-age='+EDGE_CACHE_SECONDS);ctx.waitUntil(cache.put(key,store).catch(()=>{}))}
        return res;
      });
    })));
  },
};

export default worker;
