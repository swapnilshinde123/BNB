import {database} from '@/lib/server';
import {readSessionUser,sessionCookie,sessionToken} from '@/app/google-auth';

function safeNext(v:string|null){if(!v||!v.startsWith('/')||v.startsWith('//')||v.startsWith('/api/'))return '/my-bookings';try{const u=new URL(v,'https://gomzo.local');return u.origin==='https://gomzo.local'?u.pathname+u.search+u.hash:'/my-bookings'}catch{return '/my-bookings'}}
// The app's in-app booking screen opens pages through here with its token in the Authorization header,
// so the page inside the app is signed in as the same guest. Then it continues to the page asked for.
export async function GET(req:Request){
 const url=new URL(req.url),next=safeNext(url.searchParams.get('next')),token=sessionToken(new Headers({authorization:req.headers.get('authorization')||''}));
 const headers=new Headers({Location:new URL(next,url.origin).toString(),'Cache-Control':'no-store'});
 if(token&&await readSessionUser(database() as any,new Headers({authorization:'Bearer '+token})))headers.append('Set-Cookie',sessionCookie(token,url.protocol==='https:'));
 return new Response(null,{status:303,headers});
}
