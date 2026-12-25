import {database} from './server';
// Full HD copies of uploaded home photos, for TV screens. The site keeps its small copies (fast pages); each HD copy is
// stored once, keyed by a hash of the small copy, so it follows that photo wherever it moves in the gallery.
let ready=false;
export async function ensurePhotoHd(){if(ready)return;await database().prepare('CREATE TABLE IF NOT EXISTS photo_hd(key TEXT PRIMARY KEY,data TEXT NOT NULL,created_by TEXT NOT NULL,created_at INTEGER NOT NULL)').run();ready=true}
export async function photoKey(small:string){const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(small));return [...new Uint8Array(d)].slice(0,16).map(b=>b.toString(16).padStart(2,'0')).join('')}
export async function hdFor(small:string){try{await ensurePhotoHd();return (await database().prepare('SELECT data FROM photo_hd WHERE key=?').bind(await photoKey(small)).first<{data:string}>())?.data||null}catch{return null}}
