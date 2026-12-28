import {database,json} from '@/lib/server';
import {readSessionUser} from '@/app/google-auth';
import {ensureAppLogin,sha256Hex,sha256Url} from '@/lib/app-login';

// The app swaps its one-time code and secret for a session token. Each code works once.
export async function POST(req:Request){
 let b:any;try{b=await req.json()}catch{return json({error:'Invalid request.'},400)}
 if(typeof b.code!=='string'||typeof b.verifier!=='string'||b.code.length>64||b.verifier.length<43||b.verifier.length>128)return json({error:'Sign-in expired. Please try again.'},400);
 await ensureAppLogin();const db=database(),hash=await sha256Hex(b.code);
 const row=await db.prepare('SELECT token,challenge,expires_at FROM app_login_codes WHERE code_hash=?').bind(hash).first<{token:string;challenge:string;expires_at:number}>();
 await db.prepare('DELETE FROM app_login_codes WHERE code_hash=?').bind(hash).run();
 if(!row||row.expires_at<Date.now()||await sha256Url(b.verifier)!==row.challenge)return json({error:'Sign-in expired. Please try again.'},400);
 const user=await readSessionUser(db as any,new Headers({authorization:'Bearer '+row.token}));
 if(!user)return json({error:'Sign-in expired. Please try again.'},400);
 return json({token:row.token,user:{name:user.displayName,email:user.email,picture:user.picture||null}});
}
