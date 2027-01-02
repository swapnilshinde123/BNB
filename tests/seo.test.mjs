import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import ts from 'typescript';
const encode=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const compile=p=>ts.transpileModule(readFileSync(new URL(p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;
const embedded=new Map();
function embed(path){const file=fileURLToPath(new URL(path,import.meta.url));return embedFile(file)}
function embedFile(file){if(embedded.has(file))return embedded.get(file);const output=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;const linked=output.replace(/from (['"])(\.[^'"]+)\1/g,(_m,_q,p)=>'from '+JSON.stringify(embedFile(resolve(dirname(file),p+'.ts'))));const uri=encode(linked);embedded.set(file,uri);return uri}
const seoSource=Buffer.from(embed('../lib/seo.ts').split(',')[1],'base64').toString();
const seo=await import(encode(seoSource));
test('canonical metadata and brand identity have no fabricated reviews, search action or business address',()=>{
 const m=seo.pageMetadata('About GOMZO','Platform information','/about');assert.equal(m.alternates.canonical,'https://www.gomzo.co/about');assert.equal(m.openGraph.siteName,'GOMZO');assert.equal(m.twitter.card,'summary_large_image');
 const s=JSON.stringify(seo.brandSchema());assert.match(s,/WebSite/);assert.match(s,/Organization/);assert.doesNotMatch(s,/SearchAction|AggregateRating|LocalBusiness|PostalAddress/);assert.match(s,/linkedin\.com/);assert.ok(seo.jsonLd({text:'</script><script>bad</script>'}).includes('\\u003c'));assert.ok(!seo.publicPages.some(p=>/login|^\/host(\/|$)|api|bookings|saved/.test(p)));
});
test('admin, private account surfaces, legacy hosts and internal filter URLs are noindex',()=>{
 for(const [host,path,query] of [['admin.gomzo.co','/',''],['aangan-stays.aangan-pune.workers.dev','/',''],['gomzo.co','/my-bookings',''],['gomzo.co','/api/bookings',''],['gomzo.co','/join','token=x'],['gomzo.co','/','section=community'],['gomzo.co','/','property=p1']])assert.equal(seo.isPrivateSurface(host,path,query),true);
 assert.equal(seo.isPrivateSurface('gomzo.co','/about',''),false);assert.equal(seo.isPrivateSurface('gomzo.co','/','utm_source=test'),false);
});
const inventorySource=compile('../lib/seo-inventory.ts').replace(/^import .*;\n/gm,'');
const inventory=await import(encode('const {homeSlug}=await import('+JSON.stringify(embed('../lib/seo-paths.ts'))+');const {areaPages}=await import('+JSON.stringify(encode(seoSource))+');const allProperties=async()=>[];const config=()=>({});'+inventorySource));
test('SEO inventory requires explicit verified IDs, managed real records, publication and company approval',()=>{
 const homes=[{id:'seed',name:'Preview'}, {id:'real',name:'Real Home',managed:true,active:true}, {id:'hidden',managed:true,active:false}, {id:'pending',managed:true,companyId:'c',reviewStatus:'pending',active:true}, {id:'partner',managed:true,companyId:'c',reviewStatus:'approved',active:true}];
 assert.deepEqual(inventory.verifiedHomes(homes,[]),[]);assert.deepEqual(inventory.verifiedHomes(homes,homes.map(h=>h.id)).map(h=>h.id),['real','partner']);assert.equal(inventory.propertySlug(homes[1]),'real-home-real');assert.deepEqual(inventory.liveHomes(homes).map(h=>h.id),['real','partner']);assert.deepEqual(inventory.matchingHomes(homes,'couple-friendly'),[]);assert.deepEqual(inventory.matchingHomes(homes,'monthly'),[]);
});
test('worker indexing headers preserve login callbacks and existing sessions during the www migration',async()=>{
 const source=compile('../worker/index.ts').replace(/import .* from ['"].*['"];?/g,line=>line.includes('lib/seo')?seoSource.replace(/export /g,''):line.includes('fetch-handler')?'const handler={fetch:async(req)=>new Response("ok",{status:new URL(req.url).pathname==="/missing"?404:200})};':line.includes('connector-context')?'const runWithConnectorBinding=(_binding,fn)=>fn();':line.includes('guest-id')?'const purgeGuestIds=async()=>{};':line.includes('website-opens')?'const entrySource=()=>null;const recordOpen=async()=>{};':line.includes('activity-location')?'const locationContext={run:(_p,fn)=>fn()};const requestPlace=()=>null;':line.includes('lib/timing')?'const timingStore={run:(_t,fn)=>fn(),getStore:()=>undefined};':line.includes('api-cache')?'const publicApiRule=()=>null;const cachedPublicApi=async()=>null;const withEtag=async(_r,x)=>x;const changesPublicData=()=>false;const bumpDataVersion=async()=>{};const dataVersion=async()=>"0";':line.includes('edge-cache')?compile('../lib/edge-cache.ts').replace(/export /g,''):line.includes('lib/security')?compile('../lib/security.ts').replace(/export /g,''):line.includes('email/')?'':'').replace('import.meta.env.DEV','false');
 const {default:worker}=await import(encode('globalThis.caches??={default:{match:async()=>undefined,put:async()=>{}}};const drainEmails=async()=>{};const drainPlatformEmails=async()=>{};'+source));const ctx={waitUntil(){}};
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
 assert.match(seo.homeDescription,/India/);
 const schema=seo.brandSchema()['@graph'];
 assert.equal(schema.find(x=>x['@type']==='WebSite').description,'GOMZO is a homestay and vacation rental booking platform offering private apartments and memorable short stays.');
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

test('official brand identity is consistent without guessed spellings or fake organization details',()=>{
 const graph=seo.homepageSchema()['@graph'],org=graph.find(n=>n['@type']==='Organization'),site=graph.find(n=>n['@type']==='WebSite');
 assert.equal(site.name,'GOMZO');assert.deepEqual(site.alternateName,['Gomzo','Gomzo.co']);
 assert.equal(site.publisher['@id'],org['@id']);assert.equal(org.slogan,'Stay a Little. Live a Lot.');
 assert.equal(org.email,'customer@gomzo.co');assert.equal(org.address,undefined);assert.equal(org.founder,undefined);
 assert.equal(site.inLanguage,'en-IN');assert.equal(new Set(graph.map(n=>n['@id'])).size,graph.length);
 assert.equal(seo.homeTitle,'GOMZO | Book Homestays, Vacation Rentals & Short Stays');
 for(const path of ['/account','/checkout','/payment','/payments','/confirmation','/admin','/tv-app','/tvscreen','/s/Pune/homes'])assert.equal(seo.isPrivateSurface('www.gomzo.co',path),true);
});
test('shared brand schema is in the initial head once and private routes omit it',()=>{
 const layout=readFileSync(new URL('../app/layout.tsx',import.meta.url),'utf8'),component=readFileSync(new URL('../components/stays/site-structured-data.tsx',import.meta.url),'utf8');
 assert.equal((layout.match(/<SiteStructuredData /g)||[]).length,1);
 assert.ok(layout.indexOf('<SiteStructuredData ')>layout.indexOf('<head>'));assert.ok(layout.indexOf('<SiteStructuredData ')<layout.indexOf('</head>'));
 assert.match(component,/isPrivateSurface\('www.gomzo.co',path\)/);
});
test('future city and property canonical URLs are generated from real location, preserving Pune URLs',async()=>{
 const paths=await import(embed('../lib/seo-paths.ts'));
 const pune={id:'p1',name:'One Home',area:'Baner',city:'Pune',state:'Maharashtra'},mumbai={...pune,id:'m1',city:'Mumbai'};
 assert.equal(paths.propertyPath(pune),'/stays/pune/one-home-p1');
 assert.equal(paths.propertyPath(mumbai),'/stays/mumbai-maharashtra/one-home-m1');
 assert.deepEqual(paths.cityCollections([]),[]);assert.equal(paths.cityCollections([pune,mumbai]).length,2);
 assert.equal(paths.cityCollections([pune,pune]).length,1);
});
test('rental schema uses only public facts and does not claim availability or unverified ratings',async()=>{
 const {propertySchema}=await import(embed('../lib/property-schema.ts'));
 const p={id:'p1',name:'One Home',area:'Baner',city:'Pune',state:'Maharashtra',type:'Studio',description:'Real home',price:2500,guests:2,beds:1,baths:1,lat:18.5,lng:73.8,photos:['https://example.com/home.jpg'],image:'https://example.com/home.jpg',amenities:['Wi-Fi'],address:'PRIVATE STREET',email:'private@example.com',rating:'5',reviews:100};
 const s=propertySchema(p),raw=JSON.stringify(s);
 assert.equal(s.geo['@type'],'GeoCoordinates');assert.equal(s.priceRange,'INR 2500 per night (base rate)');assert.equal(s.makesOffer,undefined);assert.equal(s.checkinTime,'12:00:00+05:30');assert.equal(s.checkoutTime,'10:00:00+05:30');assert.equal(s.containsPlace.occupancy.value,2);
 assert.equal(s.url,seo.origin+'/stays/pune/one-home-p1');
 assert.equal(s.mainEntityOfPage['@id'],s.url+'#webpage');
 assert.doesNotMatch(raw,/PRIVATE STREET|private@example|aggregateRating|reviewCount|InStock/);
 assert.equal(propertySchema({...p,lat:NaN}).geo,undefined);
 assert.equal(propertySchema({...p,price:NaN}).priceRange,undefined);assert.doesNotMatch(raw,/makesOffer|priceSpecification|UnitPriceSpecification/);
});

test('sitemap and machine-readable summaries use actual city URLs and no empty location entries',async()=>{
 const paths=await import(embed('../lib/seo-paths.ts'));
 const homes=[{id:'p1',name:'Pune Home',area:'Baner',city:'Pune',state:'Maharashtra',version:'2026-12-05',image:'https://example.com/p.jpg'},{id:'m1',name:'Mumbai Home',area:'Bandra',city:'Mumbai',state:'Maharashtra',version:'2026-12-05',image:'https://example.com/m.jpg'}];
 const inventoryUri=encode('export const seoHomes=async()=>'+JSON.stringify(homes)+';export const propertySlug='+paths.homeSlug.toString()+';export const areaPages={};export const matchingHomes=()=>[];export const indexableCollection=l=>l.length>=3;');
 const deps={'@/lib/seo':encode(seoSource),'@/lib/seo-inventory':inventoryUri,'@/lib/seo-paths':embed('../lib/seo-paths.ts'),'@/lib/homepage-content':embed('../lib/homepage-content.ts'),'@/lib/photo-url':embed('../lib/photo-url.ts')};
 const sitemapOutput=compile('../lib/sitemap.ts').replace(/from ['"]([^'"]+)['"]/g,(m,p)=>deps[p]?'from '+JSON.stringify(deps[p]):m);deps['@/lib/sitemap']=encode(sitemapOutput);deps['@/lib/email/templates']=encode("export const escapeHtml=v=>String(v??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'})[c]);");
 const output=compile('../app/sitemap.xml/route.ts').replace(/from ['"]([^'"]+)['"]/g,(m,p)=>deps[p]?'from '+JSON.stringify(deps[p]):m);
 const route=await import(encode(output)),response=await route.GET(),xml=await response.text();
 assert.equal(response.status,200);assert.match(xml,/<loc>https:\/\/www.gomzo.co\/stays\/mumbai-maharashtra<\/loc>/);
 assert.ok(xml.includes(paths.propertyPath(homes[1])));assert.ok(!xml.includes('/stays/pune/mumbai-home-m1'));
 assert.equal((xml.match(/<loc>https:\/\/www.gomzo.co\/stays\/pune<\/loc>/g)||[]).length,1);
 const llms=readFileSync(new URL('../app/llms.txt/route.ts',import.meta.url),'utf8');
 assert.ok(llms.includes('propertyPath(p)'));assert.ok(llms.includes('cityOf(p)'));
});

test('IndexNow sends pages changed since the last ping, or all the first time',()=>{
 const e=[{path:'/',lastmod:'2026-12-05'},{path:'/faq',lastmod:'2026-12-01'}];
 assert.equal(seo.changedSince(e,null).length,2);
 assert.deepEqual(seo.changedSince(e,'2026-12-03'),['https://www.gomzo.co/']);
});
