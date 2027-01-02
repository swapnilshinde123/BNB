// A small circuit breaker for outside services (map search and the like). After `limit` failures in a row the
// service is skipped for `coolMs`, so a slow or broken provider can't hold every request up to its timeout.
// State lives in this worker's memory: each instance learns on its own, which is enough to shed the load.
type State={fails:number;openUntil:number};
const states=new Map<string,State>();

export function circuitOpen(name:string,now=Date.now()){const s=states.get(name);return !!s&&s.openUntil>now}

/** Runs `run` unless the circuit is open; a thrown error or `failed(result)` counts as a failure. */
export async function guarded<T>(name:string,run:()=>Promise<T>,fallback:T,{limit=3,coolMs=60000,failed=(_:T)=>false}:{limit?:number;coolMs?:number;failed?:(r:T)=>boolean}={}):Promise<T>{
 const now=Date.now(),s=states.get(name)||{fails:0,openUntil:0};
 if(s.openUntil>now)return fallback;
 try{
  const result=await run();
  if(failed(result))throw new Error('failed');
  states.set(name,{fails:0,openUntil:0});
  return result;
 }catch{
  const fails=s.fails+1;
  states.set(name,{fails,openUntil:fails>=limit?now+coolMs:0});
  return fallback;
 }
}

/** For tests: forget every circuit. */
export const resetCircuits=()=>states.clear();
