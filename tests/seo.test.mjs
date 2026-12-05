import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const encode=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const compile=p=>ts.transpileModule(readFileSync(new URL(p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;
const seoSource=compile('../lib/seo.ts').replace("'./homepage-content'",()=>JSON.stringify(encode(compile('../lib/homepage-content.ts')))).replace("'./brand-links'",()=>JSON.stringify(encode(compile('../lib/brand-links.ts'))));
const seo=await import(encode(seoSource));
test('canonical metadata and brand identity have no fabricated reviews, search action or business address',()=>{
 const m=seo.pageMetadata('About GOMZO','Platform information','/about');assert.equal(m.alternates.canonical,'https://www.gomzo.co/about');assert.equal(m.openGraph.siteName,'Gomzo');assert.equal(m.twitter.card,'summary_large_image');
 const s=JSON.stringify(seo.brandSchema());assert.match(s,/WebSite/);assert.match(s,/Organization/);assert.doesNotMatch(s,/SearchAction|AggregateRating|LocalBusiness|PostalAddress/);assert.match(s,/linkedin\.com/);assert.ok(seo.jsonLd({text:'</script><script>bad</script>'}).includes('\\u003c'));assert.ok(!seo.publicPages.some(p=>/login|^\/host(\/|$)|api|bookings|saved/.test(p)));
});
test('admin, private account surfaces, legacy hosts and internal filter URLs are noindex',()=>{
 for(const [host,path,query] of [['admin.gomzo.co','/',''],['aangan-stays.aangan-pune.workers.dev','/',''],['gomzo.co','/my-bookings',''],['gomzo.co','/api/bookings',''],['gomzo.co','/join','token=x'],['gomzo.co','/','section=community'],['gomzo.co','/','property=p1']])assert.equal(seo.isPrivateSurface(host,path,query),true);
 assert.equal(seo.isPrivateSurface('gomzo.co','/about',''),false);assert.equal(seo.isPrivateSurface('gomzo.co','/','utm_source=test'),false);
});
const inventorySource=compile('../lib/seo-inventory.ts').replace(/^import .*;\n/gm,'');
const inventory=await import(encode('const {areaPages}=await import('+JSON.stringify(encode(seoSource))+');const allProperties=async()=>[];const config=()=>({});'+inventorySource));
test('SEO inventory requires explicit verified IDs, managed real records, publication and company approval',()=>{
 const homes=[{id:'seed',name:'Preview'}, {id:'real',name:'Real Home',managed:true,active:true}, {id:'hidden',managed:true,active:false}, {id:'pending',managed:true,companyId:'c',reviewStatus:'pending',active:true}, {id:'partner',managed:true,companyId:'c',reviewStatus:'approved',active:true}];
 assert.deepEqual(inventory.verifiedHomes(homes,[]),[]);assert.deepEqual(inventory.verifiedHomes(homes,homes.map(h=>h.id)).map(h=>h.id),['real','partner']);assert.equal(inventory.propertySlug(homes[1]),'real-home-real');assert.deepEqual(inventory.liveHomes(homes).map(h=>h.id),['real','partner']);assert.deepEqual(inventory.matchingHomes(homes,'couple-friendly'),[]);assert.deepEqual(inventory.matchingHomes(homes,'monthly'),[]);
});
test('worker indexing headers preserve login callbacks and existing sessions during the www migration',async()=>{
 const source=compile('../worker/index.ts').replace(/import .* from ['"].*['"];?/g,line=>line.includes('lib/seo')?seoSource.replace(/export /g,''):line.includes('fetch-handler')?'const handler={fetch:async(req)=>new Response("ok",{status:new URL(req.url).pathname==="/missing"?404:200})};':line.includes('connector-context')?'const runWithConnectorBinding=(_binding,fn)=>fn();':line.includes('guest-id')?'const purgeGuestIds=async()=>{};':line.includes('lib/security')?compile('../lib/security.ts').replace(/export /g,''):line.includes('email/')?'':'').replace('import.meta.env.DEV','false');
 const {default:worker}=await import(encode('const drainEmails=async()=>{};const drainPlatformEmails=async()=>{};'+source));const ctx={waitUntil(){}};
 const admin=await worker.fetch(new Request('https://admin.gomzo.co/host'),{},ctx);assert.equal(admin.headers.get('x-robots-tag'),'noindex, nofollow');
 const root=await worker.fetch(new Request('https://www.gomzo.co/'),{},ctx);assert.equal(root.status,200);assert.equal(root.headers.get('x-robots-tag'),null);
 for(const path of ['/','/about?utm_source=test','/stays/pune','/robots.txt','/sitemap.xml','/rooms/p1','/s/Pune--Maharashtra/homes']){const redirect=await worker.fetch(new Request('https://gomzo.co'+path),{},ctx);assert.equal(redirect.status,308);assert.equal(redirect.headers.get('location'),'https://www.gomzo.co'+path);}
 const signed=await worker.fetch(new Request('https://gomzo.co/',{headers:{cookie:'aangan_google_session=existing'}}),{},ctx);assert.equal(signed.status,200);
 const callback=await worker.fetch(new Request('https://www.gomzo.co/api/auth/google',{method:'POST'}),{},ctx);assert.equal(callback.status,200);assert.equal(callback.headers.get('x-robots-tag'),'noindex, nofollow');
 for(const [junk,target] of [['/about:1bcz2a9','/about'],['/$','/'],['/&','/'],['/privacy:fyucee','/privacy'],['/stays/pune:pmn2n','/stays/pune'],['/:7nyoau','/']]){const r=await worker.fetch(new Request('https://gomzo.co'+junk),{},ctx);assert.equal(r.status,301,junk);assert.equal(r.headers.get('location'),'https://www.gomzo.co'+target)}
 assert.equal(seo.junkPathRedirect('/about'),null);assert.equal(seo.junkPathRedirect('/api/x:1'),null);assert.equal(seo.junkPathRedirect('/about%3A1bcz2a9'),'/about');
 const legacy=await worker.fetch(new Request('https://gomzo.co/stays/koregaon-park'),{},ctx);assert.equal(legacy.status,301);assert.equal(legacy.headers.get('location'),'https://www.gomzo.co/stays/pune/koregaon-park');
 const hub=await worker.fetch(new Request('https://www.gomzo.co/stays/pune'),{},ctx);assert.equal(hub.status,200);
 assert.equal(seo.junkPathRedirect('/stays/pune/baner:xyz'),'/stays/pune/baner');assert.equal(seo.areaPath('baner'),'/stays/pune/baner');
 const missing=await worker.fetch(new Request('https://gomzo.co/missing'),{},ctx);assert.equal(missing.status,404);assert.equal(missing.headers.get('x-robots-tag'),'noindex, nofollow');
});

test('brand metadata is multi-city while city pages keep accurate local URLs',()=>{
 assert.doesNotMatch(seo.homeTitle,/Pune/);
 assert.doesNotMatch(seo.homeDescription,/starting in|Pune/);
 assert.match(seo.homeDescription,/cities in India/);
 const schema=seo.brandSchema()['@graph'];
 assert.equal(schema.find(x=>x['@type']==='WebSite').description,seo.homeDescription);
 for(const p of ['/contact','/about','/stays/pune/city-views','/stays/pune/family-friendly']){
  assert.equal(seo.pageMetadata('Page','Description',p).alternates.canonical,seo.origin+p);
 }
});
test('renamed property URLs resolve by immutable ID and area collections stay city-specific',()=>{
 const homes=[{id:'p2',name:'Casa Visava',managed:true,active:true,city:'Pune',area:'Baner'}, {id:'other',name:'Other Home',city:'Mumbai',area:'Baner'}];
 assert.equal(inventory.resolvePropertySlug(homes,'the-skyline-studio-p2')?.name,'Casa Visava');
 assert.equal(inventory.propertySlug(inventory.resolvePropertySlug(homes,'the-skyline-studio-p2')),'casa-visava-p2');
 assert.equal(inventory.resolvePropertySlug(homes,'unknown-p20'),undefined);
 assert.deepEqual(inventory.matchingHomes(homes,'baner').map(p=>p.id),['p2']);
});
test('category copy has distinct decision guidance and no assumed amenities',async()=>{
 const {stayCategoryContent:c}=await import(encode(compile('../lib/stay-category-content.ts')));
 assert.notEqual(c['family-friendly'].answer,c['city-views'].answer);
 assert.match(c['family-friendly'].answer,/does not guarantee/);
 assert.match(c['city-views'].answer,/does not promise/);
 for(const v of Object.values(c)){assert.ok(v.answer.split(/\s+/).length>=40);assert.ok(v.choose.length>80)}
});
test('IndexNow sends pages changed since the last ping, or all the first time',()=>{
 const e=[{path:'/',lastmod:'2026-12-05'},{path:'/faq',lastmod:'2026-12-01'}];
 assert.equal(seo.changedSince(e,null).length,2);
 assert.deepEqual(seo.changedSince(e,'2026-12-03'),['https://www.gomzo.co/']);
});
