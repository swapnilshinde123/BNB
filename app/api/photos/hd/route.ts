import {database,identity,json} from '@/lib/server';
import {hostAccess,sameOrigin} from '@/lib/tenancy';
import {ensurePhotoHd,photoKey} from '@/lib/photo-hd';
const DATA=/^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/=]+$/;
// A host uploads the Full HD copy of a photo right after choosing it; the small copy is saved with the home as before.
export async function POST(req:Request){
 if(!sameOrigin(req))return json({error:'Bad origin.'},403);
 const user=await identity();if(!user)return json({error:'Sign in first.'},401);
 const access=await hostAccess();if(access.role==='guest')return json({error:'Host access required.'},403);
 let b:any;try{b=await req.json()}catch{return json({error:'Bad request.'},400)}
 const small=b?.small,hd=b?.hd;
 if(typeof small!=='string'||small.length>200_000||!DATA.test(small)||typeof hd!=='string'||hd.length>1_400_000||!DATA.test(hd))return json({error:'Photo not accepted.'},400);
 await ensurePhotoHd();
 await database().prepare('INSERT OR REPLACE INTO photo_hd(key,data,created_by,created_at) VALUES(?,?,?,?)').bind(await photoKey(small),hd,access.email||user.email,Date.now()).run();
 return json({ok:true});
}
