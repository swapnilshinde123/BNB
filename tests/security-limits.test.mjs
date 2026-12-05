import test from 'node:test';import assert from 'node:assert/strict';
const m=await import('../lib/security.ts');
test('rate-limit groups: sign-in and public forms strict, other writes looser, reads and webhooks free',()=>{
 assert.equal(m.limitGroup('GET','/api/auth/google'),'auth');
 assert.equal(m.limitGroup('POST','/api/contact'),'auth');
 assert.equal(m.limitGroup('POST','/api/tv/pair'),'auth');
 assert.equal(m.limitGroup('GET','/api/tv/pair/status'),null,'TV polling is not limited');
 assert.equal(m.limitGroup('GET','/api/host-requests'),null);
 assert.equal(m.limitGroup('PATCH','/api/bookings'),'write');
 assert.equal(m.limitGroup('GET','/api/pricing'),null);
 assert.equal(m.limitGroup('POST','/api/whatsapp'),null);
 assert.equal(m.limitGroup('POST','/api/payments/cashfree'),null);
 assert.equal(m.limitGroup('GET','/rooms/x'),null);
});
test('limiter: blocks when Cloudflare says so, lets people through if it fails',async()=>{
 const req=(p,ip='1.2.3.4')=>new Request('https://www.gomzo.co'+p,{method:'POST',headers:ip?{'cf-connecting-ip':ip}:{}});
 const keys=[];const env={WRITE_LIMIT:{limit:async({key})=>{keys.push(key);return {success:false}}},AUTH_LIMIT:{limit:async()=>{throw Error('down')}}};
 assert.equal(await m.overLimit(req('/api/bookings'),env),true);assert.deepEqual(keys,['write:1.2.3.4']);
 assert.equal(await m.overLimit(req('/api/contact'),env),false,'fails open');
 assert.equal(await m.overLimit(req('/api/bookings'),{}),false,'no binding, no limit');
 const r=m.tooManyRequests(true);assert.equal(r.status,429);assert.equal(r.headers.get('Retry-After'),'60');
});
test('workers.dev pages go to the real domain; API calls stay',()=>{
 assert.equal(m.workersDevRedirect(new URL('https://aangan-stays.aangan-pune.workers.dev/rooms/a?x=1'),'GET'),'https://www.gomzo.co/rooms/a?x=1');
 assert.equal(m.workersDevRedirect(new URL('https://aangan-stays-admin.aangan-pune.workers.dev/'),'GET'),'https://admin.gomzo.co/');
 assert.equal(m.workersDevRedirect(new URL('https://aangan-stays-admin.aangan-pune.workers.dev/api/bookings/email-action?id=1'),'GET'),null);
 assert.equal(m.workersDevRedirect(new URL('https://www.gomzo.co/'),'GET'),null);
});
test('security headers',()=>{
 const h=m.protectResponse(new Response('x'),false,true).headers;
 assert.match(h.get('Strict-Transport-Security'),/includeSubDomains/);
 assert.match(h.get('Content-Security-Policy'),/frame-ancestors 'none'/);
 assert.match(h.get('Permissions-Policy'),/microphone=\(\)/);
 const own=m.protectResponse(new Response('x',{headers:{'Content-Security-Policy':"default-src 'none'"}}),true,true).headers;
 assert.equal(own.get('Content-Security-Policy'),"default-src 'none'",'a route\'s own policy is kept');
});
