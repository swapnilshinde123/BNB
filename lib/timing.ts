import {AsyncLocalStorage} from 'node:async_hooks';
// Per-request database timing, reported in the Server-Timing header of API responses.
export type Timing={n:number;ms:number};
export const timingStore=new AsyncLocalStorage<Timing>();
function timed<T>(p:Promise<T>):Promise<T>{const t=timingStore.getStore();if(!t)return p;const s=Date.now();t.n++;return p.finally(()=>{t.ms+=Date.now()-s})}
function statement(st:any):any{return new Proxy(st,{get(target,key){if(key==='__target')return target;const v=target[key];if(typeof v!=='function')return v;if(key==='bind')return (...a:unknown[])=>statement(v.apply(target,a));if(key==='first'||key==='all'||key==='run'||key==='raw')return (...a:unknown[])=>timed(v.apply(target,a));return v.bind(target)}})}
const wrapped=new WeakMap<object,any>();
export function timedDatabase<T extends object>(db:T):T{let w=wrapped.get(db);if(!w){w=new Proxy(db as any,{get(target,key){const v=target[key];if(typeof v!=='function')return v;if(key==='prepare')return (sql:string)=>statement(v.call(target,sql));if(key==='batch')return (list:any[])=>timed(v.call(target,list.map((s:any)=>s?.__target??s)));return v.bind(target)}});wrapped.set(db,w)}return w}
