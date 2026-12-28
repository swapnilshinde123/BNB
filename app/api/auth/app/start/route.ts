import {database,identity} from '@/lib/server';
import {createSession} from '@/app/google-auth';
import {APP_RETURN,CODE_MS,ensureAppLogin,randomCode,sha256Hex,validChallenge} from '@/lib/app-login';

// Opened by the Gomzo app in the phone's browser. Signed out: go through Google sign-in and come back here.
// Signed in: make a new app session and hand a one-time code back to the app.
export async function GET(req:Request){
 const url=new URL(req.url),challenge=url.searchParams.get('challenge');
 if(!validChallenge(challenge))return new Response('Open sign-in from the Gomzo app.',{status:400,headers:{'Cache-Control':'no-store'}});
 const u=await identity();
 if(!u){const back='/api/auth/app/start?challenge='+challenge;return Response.redirect(new URL('/login?return_to='+encodeURIComponent(back),url.origin).toString(),303)}
 await ensureAppLogin();const db=database();
 const token=await createSession(db as any,u),code=randomCode();
 await db.prepare('DELETE FROM app_login_codes WHERE expires_at<?').bind(Date.now()).run();
 await db.prepare('INSERT INTO app_login_codes(code_hash,token,challenge,expires_at) VALUES(?,?,?,?)').bind(await sha256Hex(code),token,challenge,Date.now()+CODE_MS).run();
 return new Response(null,{status:303,headers:{Location:APP_RETURN+'?code='+encodeURIComponent(code),'Cache-Control':'no-store'}});
}
