import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const src=ts.transpileModule(readFileSync(new URL('../lib/listing-preview.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;
const L=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
test('reads Airbnb link-preview tags',()=>{
 const html=`<html><head><title>Casa Visava - Condos for Rent in Pune, Maharashtra, India - Airbnb</title>
 <meta property="og:title" content="Condo in Pune · ★5.0 · 1 bedroom · 1 bed · 1 bath"><meta property="og:description" content="Casa Visava"><meta name="description" content="A cozy little escape on the 19th floor, made for slow mornings &amp; city lights.">
 <meta property="og:image" content="https://a0.muscache.com/im/pictures/x.jpg?im_w=720"></head>`;
 const p=L.parseListingPreview(html,'https://www.airbnb.co.in/rooms/123');
 assert.equal(p.name,'Casa Visava');assert.equal(p.city,'Pune');assert.equal(p.state,'Maharashtra');assert.equal(p.rating,'5.0');assert.equal(p.beds,1);assert.equal(p.baths,1);assert.equal(p.type,'1 BHK');assert.equal(p.platform,'Airbnb');
 assert.match(p.description,/slow mornings & city/);assert.match(p.image,/muscache/);
});
test('drops date/type prefix and City suffix',()=>{
 const p=L.parseListingPreview('<title>Casa - Rental units for Rent in Pune City, Maharashtra, India - Airbnb</title><meta name="description" content="1 Dec 2026 · Entire rental unit · Casa Visava where comfort meets the charm of home.">','https://www.airbnb.co.in/rooms/1');
 assert.equal(p.city,'Pune');assert.match(p.description,/^Casa Visava where/);
});
test('studio and allowed hosts',()=>{
 const p=L.parseListingPreview('<title>Loft - Airbnb</title><meta property="og:title" content="Rental unit in Mumbai · Studio · 1 bed · 1.5 baths">','https://airbnb.com/rooms/1');
 assert.equal(p.type,'Studio');assert.equal(p.baths,2);assert.equal(p.city,'Mumbai');
 assert.ok(L.listingHostAllowed('www.airbnb.co.in'));assert.ok(L.listingHostAllowed('www.booking.com'));assert.ok(!L.listingHostAllowed('evil.com'));assert.ok(!L.listingHostAllowed('airbnb.com.evil.com'));assert.ok(L.listingHostAllowed('airbnb.com'));
});
