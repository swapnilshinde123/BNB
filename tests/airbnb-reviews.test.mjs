import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const src=readFileSync(new URL('../lib/airbnb-reviews.ts',import.meta.url),'utf8').replace("import {database} from './server';","const database=()=>{throw Error('no db')};");
const m=await import('data:text/javascript;base64,'+Buffer.from(ts.transpile(src,{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext})).toString('base64'));
test('room id from listing and calendar links',()=>{
 assert.equal(m.airbnbRoomId('https://www.airbnb.co.in/rooms/1774785393538086808?source_impression_id=x'),'1774785393538086808');
 assert.equal(m.airbnbRoomId('https://www.airbnb.co.in/calendar/ical/1774785393538086808.ics?s=abc'),'1774785393538086808');
 assert.equal(m.airbnbRoomId('https://www.airbnb.com/rooms/plus/123456'),'123456');
 assert.equal(m.airbnbRoomId('https://example.com/rooms/1'),'');
});
test('reads reviews, rating and count from the JSON in an Airbnb page',()=>{
 const state={niobeMinimalClientData:[['StaysPdpSections:x',{data:{presentation:{stayProductDetailPage:{sections:{sections:[
  {sectionComponentType:'REVIEWS_DEFAULT',section:{overallCount:128,overallRating:4.93,reviews:[
   {__typename:'PdpReviewForP3',id:'r1',comments:'Lovely stay!<br/>Very clean &amp; calm.',localizedDate:'November 2026',createdAt:'2026-11-20T10:00:00Z',rating:5,reviewer:{firstName:'Neha'}},
   {__typename:'PdpReviewForP3',id:'r2',comments:'Good location',localizedDate:'',createdAt:'2026-10-02T10:00:00Z',rating:4,reviewer:{firstName:'Aditya'}},
   {id:'r1',comments:'Lovely stay!',rating:5,reviewer:{firstName:'Neha'}},
   {id:'x',comments:'no reviewer',rating:5},
  ]}}]}}}}}]]};
 const html=`<html><script id="data-deferred-state-0" type="application/json">${JSON.stringify(state)}</script><script type="application/json">{bad json</script></html>`;
 const p=m.parseAirbnbPage(html);
 assert.equal(p.rating,4.93);assert.equal(p.count,128);
 assert.equal(p.reviews.length,2);
 assert.deepEqual(p.reviews[0],{extId:'r1',name:'Neha',rating:5,text:'Lovely stay!\nVery clean & calm.',month:'November 2026',createdAt:'2026-11-20T10:00:00Z'});
 assert.equal(p.reviews[1].month,'October 2026');
 assert.deepEqual(m.parseAirbnbPage('<html>blocked</html>'),{rating:null,count:null,reviews:[]});
});
