import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import ts from 'typescript';
const encode=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
const compile=p=>ts.transpileModule(readFileSync(new URL(p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;
const cache=await import(encode(compile('../lib/api-cache.ts')));
const get=(path,headers={},host='www.gomzo.co')=>[new Request('https://'+host+path,{headers}),new URL('https://'+host+path)];

test('only signed-out public reads are cached, with their own freshness',()=>{
 assert.equal(cache.publicApiRule(...get('/api/properties')).name,'listings');
 assert.equal(cache.publicApiRule(...get('/api/properties?limit=5&cursor=p1')).fresh,60);
 assert.equal(cache.publicApiRule(...get('/api/pricing?propertyId=p1&start=2027-02-01&end=2027-02-03&offer=1')).stale,300);
 const calendar=cache.publicApiRule(...get('/api/bookings?availability=p1'));assert.equal(calendar.fresh,15);assert.equal(calendar.stale,0);
});

test('signed-in, admin, private and write requests are never cached',()=>{
 for(const [path,headers,host] of [
  ['/api/properties',{cookie:'gomzo_session=abc'}],
  ['/api/properties',{cookie:'x=1; aangan_google_session=abc'}],
  ['/api/properties',{authorization:'Bearer abcdefghijklmnopqrstuvwxyz0123456789'}],
  ['/api/properties',{'oai-authenticated-user-email':'a@b.co'}],
  ['/api/properties?admin=1',{}],
  ['/api/pricing?propertyId=p1&admin=1',{}],
  ['/api/bookings',{}],
  ['/api/bookings?availability=p1&id=ANG-1',{}],
  ['/api/messages?booking=ANG-1',{}],
  ['/api/properties',{},'admin.gomzo.co'],
 ])assert.equal(cache.publicApiRule(...get(path,headers,host)),null,path+' '+JSON.stringify(headers));
 assert.equal(cache.publicApiRule(new Request('https://www.gomzo.co/api/properties',{method:'POST'}),new URL('https://www.gomzo.co/api/properties')),null);
});

test('writes that change homes, prices or calendars retire cached copies; reads and failures do not',()=>{
 const req=(m,p)=>[new Request('https://www.gomzo.co'+p,{method:m}),new URL('https://www.gomzo.co'+p)];
 assert.equal(cache.changesPublicData(...req('POST','/api/bookings'),201),true);
 assert.equal(cache.changesPublicData(...req('PUT','/api/pricing'),200),true);
 assert.equal(cache.changesPublicData(...req('PATCH','/api/properties'),200),true);
 assert.equal(cache.changesPublicData(...req('GET','/api/bookings'),200),false);
 assert.equal(cache.changesPublicData(...req('POST','/api/bookings'),409),false);
 assert.equal(cache.changesPublicData(...req('POST','/api/activity'),200),false);
});

test('unchanged reads answer 304 with no body, changed ones send the new body',async()=>{
 const first=await cache.withEtag(new Request('https://www.gomzo.co/api/status'),Response.json({a:1}));
 const tag=first.headers.get('etag');assert.match(tag,/^"[0-9a-f]{24}"$/);assert.deepEqual(await first.json(),{a:1});
 const again=await cache.withEtag(new Request('https://www.gomzo.co/api/status',{headers:{'if-none-match':tag}}),Response.json({a:1}));
 assert.equal(again.status,304);assert.equal(await again.text(),'');
 const changed=await cache.withEtag(new Request('https://www.gomzo.co/api/status',{headers:{'if-none-match':tag}}),Response.json({a:2}));
 assert.equal(changed.status,200);
});

// Booking retries with the same Idempotency-Key return the first answer and make one booking.
test('a resent booking returns the first answer, other users and failures are not replayed',async()=>{
 const sql=new DatabaseSync(':memory:');
 const db={prepare(q){let a=[];return {bind(...v){a=v;return this},async first(){return sql.prepare(q).get(...a)||null},async run(){const r=sql.prepare(q).run(...a);return {meta:{changes:Number(r.changes)}}}}}};
 globalThis.__idemDb=db;
 const {idempotent}=await import(encode(compile('../lib/idempotency.ts').replace(/import .* from ['"]\.\/server['"];?/,'const database=()=>globalThis.__idemDb;')));
 let made=0;const book=async()=>{made++;return Response.json({id:'ANG-'+made},{status:201})};
 const req=(key)=>new Request('https://www.gomzo.co/api/bookings',{method:'POST',headers:{'idempotency-key':key}});
 const a=await idempotent(req('key-aaaaaaaa'),'user-1','booking',book);assert.equal(a.status,201);assert.deepEqual(await a.json(),{id:'ANG-1'});
 const b=await idempotent(req('key-aaaaaaaa'),'user-1','booking',book);assert.equal(b.status,201);assert.equal(b.headers.get('idempotent-replay'),'true');assert.deepEqual(await b.json(),{id:'ANG-1'});
 assert.equal(made,1);
 assert.equal((await idempotent(req('key-aaaaaaaa'),'user-2','booking',book)).status,409);assert.equal(made,1);
 const failing=async()=>Response.json({error:'Rates changed'},{status:409});
 assert.equal((await idempotent(req('key-bbbbbbbb'),'user-1','booking',failing)).status,409);
 const retry=await idempotent(req('key-bbbbbbbb'),'user-1','booking',book);assert.equal(retry.status,201);assert.equal(made,2);
 // No key, or a key that is not safe to store, runs the request normally.
 await idempotent(new Request('https://www.gomzo.co/api/bookings',{method:'POST'}),'user-1','booking',book);assert.equal(made,3);
 await idempotent(req('bad key!'),'user-1','booking',book);assert.equal(made,4);
});
