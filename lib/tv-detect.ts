import {TV_BRANDS,type TvPlatform} from './tv-guides';
// Works out what kind of TV (or phone/computer) is opening the page, from its browser's user agent.
export type Detected={kind:'tv'|'phone'|'computer';platform:TvPlatform|null;brand:string|null;model:string|null;label:string};
export function detectDevice(ua:string):Detected{
 const u=ua||'',tv=(platform:TvPlatform,brand:string|null,label:string):Detected=>{const b=TV_BRANDS.find(x=>x.id===brand);const m=b?.models.find(x=>x.platform===platform)||b?.models[0];return {kind:'tv',platform,brand,model:m?.id||null,label}};
 if(/AFT[A-Z]|Fire ?TV|AmazonWebAppPlatform|KFTT|Silk\/.*TV/i.test(u))return tv('fire-tv','amazon','Amazon Fire TV');
 if(/Tizen|SMART-TV.*Samsung|SamsungBrowser.*TV/i.test(u))return tv('tizen','samsung','Samsung Smart TV');
 if(/Web0S|webOS|NetCast/i.test(u))return tv('webos','lg','LG Smart TV');
 if(/VIDAA/i.test(u))return tv('vidaa','hisense','Hisense VIDAA TV');
 const android=/Android/i.test(u),tvHint=/\bTV\b|AndroidTV|GoogleTV|Google TV|BRAVIA|MiTV|MIBOX|Chromecast|crkey|SmartTV|Smart-TV|\bSTB\b|Leanback/i.test(u);
 if(android&&tvHint){
  const g=/GoogleTV|Google TV|Chromecast|crkey/i.test(u);
  const brand=/BRAVIA|Sony/i.test(u)?'sony':/MiTV|MIBOX|Xiaomi|Redmi/i.test(u)?'xiaomi':/OnePlus/i.test(u)?'oneplus':/TCL|iFFALCON/i.test(u)?'tcl':/Philips/i.test(u)?'philips':/Hisense/i.test(u)?'hisense':/Chromecast|crkey/i.test(u)?'box':null;
  const name=brand?TV_BRANDS.find(b=>b.id===brand)!.name:'Android TV';
  const plat:TvPlatform=g?'google-tv':brand==='xiaomi'&&/PatchWall/i.test(u)?'patchwall':'android-tv';
  return tv(plat,brand,name+(g?' (Google TV)':' (Android TV)'));
 }
 if(android||/iPhone|iPad|Mobile/i.test(u))return {kind:'phone',platform:null,brand:null,model:null,label:'a phone or tablet'};
 return {kind:'computer',platform:null,brand:null,model:null,label:'a computer'};
}
