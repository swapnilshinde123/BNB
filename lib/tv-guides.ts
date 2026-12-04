// Setup guides for the TV in a home: pick the brand and model, get the right steps (app or browser) for that TV.
export type TvPlatform='unsupported'|'aosp'|'google-tv'|'android-tv'|'patchwall'|'fire-tv'|'tizen'|'webos'|'vidaa'|'other';
export const APP_URL='https://www.gomzo.co/downloads/gomzo-tv.apk',SHORT_APP='gomzo.co/tvapp',APP_URL_AOSP='https://www.gomzo.co/downloads/gomzo-tv-aosp.apk',SHORT_APP_AOSP='gomzo.co/tvlite',SCREEN_URL='www.gomzo.co/tv';
// Brands sold in India and the TV systems they ship with. Each brand lists its older systems first.
type M={id:string;name:string;platform:TvPlatform};
const atv=(id:string,name='Android TV models'):M=>({id:id+'-atv',name,platform:'android-tv'});
const gtv=(id:string,name='Google TV models (2022 and newer)'):M=>({id:id+'-gtv',name,platform:'google-tv'});
const fire=(id:string,name='Fire TV Edition models'):M=>({id:id+'-fire',name,platform:'fire-tv'});
const aosp=(id:string,name='Basic smart TV (Android, no Play Store)'):M=>({id:id+'-aosp',name,platform:'aosp'});
const web=(id:string,name:string,platform:TvPlatform):M=>({id:id+'-'+platform,name,platform});
export const TV_BRANDS:{id:string;name:string;models:M[]}[]=[
 {id:'samsung',name:'Samsung',models:[web('ss','Samsung Smart TV (Tizen, 2015 and newer)','tizen'),web('ss-old','Older Samsung Smart TV (Orsay, 2011–2014)','other')]},
 {id:'lg',name:'LG',models:[web('lg','LG Smart TV (webOS, 2014 and newer)','webos'),web('lg-old','Older LG Smart TV (NetCast, before 2014)','other')]},
 {id:'sony',name:'Sony Bravia',models:[atv('sony','Bravia with Android TV (2015–2020)'),gtv('sony','Bravia with Google TV (2021 and newer)'),web('sony-old','Older Bravia (Linux, before 2015)','other')]},
 {id:'xiaomi',name:'Xiaomi / Mi / Redmi',models:[{id:'mi-patchwall',name:'Mi / Redmi TV with PatchWall (Android TV)',platform:'patchwall'},atv('mi','Mi Box / Mi TV Stick'),fire('mi','Redmi Smart Fire TV'),gtv('mi','Xiaomi TV with Google TV (X, A series 2022+)')]},
 {id:'oneplus',name:'OnePlus',models:[atv('op','OnePlus TV Y / U / Q series (Android TV)'),gtv('op','OnePlus TV with Google TV')]},
 {id:'tcl',name:'TCL',models:[atv('tcl','TCL with Android TV'),gtv('tcl','TCL with Google TV')]},
 {id:'iffalcon',name:'iFFALCON',models:[atv('iff'),gtv('iff')]},
 {id:'vu',name:'Vu',models:[atv('vu','Vu with Android TV'),gtv('vu','Vu with Google TV'),aosp('vu','Older Vu smart TV')]},
 {id:'hisense',name:'Hisense',models:[web('hs','Hisense with VIDAA','vidaa'),atv('hs','Hisense with Android TV'),gtv('hs','Hisense with Google TV')]},
 {id:'philips',name:'Philips',models:[aosp('ph','Philips basic smart TV'),atv('ph','Philips with Android TV'),gtv('ph','Philips with Google TV')]},
 {id:'panasonic',name:'Panasonic',models:[web('pan','Panasonic with Firefox OS / My Home Screen','other'),atv('pan','Panasonic with Android TV'),gtv('pan','Panasonic with Google TV')]},
 {id:'toshiba',name:'Toshiba',models:[web('tos','Toshiba with VIDAA','vidaa'),atv('tos'),fire('tos','Toshiba Fire TV Edition')]},
 {id:'sharp',name:'Sharp',models:[atv('sh'),gtv('sh')]},
 {id:'haier',name:'Haier',models:[aosp('hr'),atv('hr'),gtv('hr')]},
 {id:'acer',name:'Acer',models:[atv('acer'),gtv('acer')]},
 {id:'thomson',name:'Thomson',models:[aosp('th'),atv('th'),gtv('th')]},
 {id:'kodak',name:'Kodak',models:[aosp('kd'),atv('kd'),gtv('kd')]},
 {id:'blaupunkt',name:'Blaupunkt',models:[atv('bp'),gtv('bp')]},
 {id:'realme',name:'Realme / Realme TechLife',models:[atv('rm'),gtv('rm')]},
 {id:'motorola',name:'Motorola',models:[atv('mo'),gtv('mo')]},
 {id:'nokia',name:'Nokia',models:[atv('nk'),gtv('nk')]},
 {id:'infinix',name:'Infinix',models:[aosp('inf','Infinix X1 (Linux / basic)'),atv('inf'),gtv('inf')]},
 {id:'lloyd',name:'Lloyd',models:[aosp('ly'),atv('ly'),gtv('ly')]},
 {id:'onida',name:'Onida',models:[aosp('on'),fire('on','Onida Fire TV Edition'),gtv('on')]},
 {id:'bpl',name:'BPL',models:[aosp('bpl'),atv('bpl'),gtv('bpl')]},
 {id:'akai',name:'Akai',models:[aosp('ak'),atv('ak'),gtv('ak')]},
 {id:'skyworth',name:'Skyworth / Coocaa',models:[aosp('sky','Coocaa / Skyworth basic smart TV'),atv('sky'),gtv('sky')]},
 {id:'micromax',name:'Micromax / Intex / Videocon',models:[aosp('mmx','Smart TV (basic Android)'),atv('mmx')]},
 {id:'sansui',name:'Sansui / Croma / Dyanora / Daiwa',models:[aosp('san'),atv('san'),gtv('san')]},
 {id:'westinghouse',name:'Westinghouse / Hyundai / Impex / Wybor / Shinco',models:[aosp('wh'),atv('wh'),gtv('wh')]},
 {id:'amazonbasics',name:'AmazonBasics / JVC / Insignia',models:[fire('amb','Fire TV Edition')]},
 {id:'amazon',name:'Amazon Fire TV Stick / Cube',models:[fire('stick','Fire TV Stick (any generation, Lite, 4K, 4K Max)'),fire('cube','Fire TV Cube')]},
 {id:'google',name:'Google Chromecast / TV Streamer',models:[web('cc-old','Older Chromecast (dongle without remote)','unsupported'),gtv('cc','Chromecast with Google TV / Google TV Streamer')]},
 {id:'box',name:'Set-top / streaming box',models:[atv('airtel','Airtel Xstream Box / Stick'),atv('tataplay','Tata Play Binge+ / Tata Play Android box'),atv('jio','JioTV+ / Jio Set-top box'),atv('shield','NVIDIA Shield TV'),atv('mibox','Mi Box / Mi TV Stick')]},
 {id:'aosp',name:'Unbranded / generic Android TV or box',models:[aosp('aosp','Basic Android (AOSP) smart TV, no Play Store'),aosp('aospbox','Generic Android box (X96, H96, MXQ, T95, Tanix…)')]},
 {id:'apple',name:'Apple TV / Roku',models:[web('apple','Apple TV or Roku','unsupported')]},
 {id:'other',name:'Other smart TV',models:[web('other','Any TV with a web browser','other')]},
];
type Guide={app:boolean;title:string;steps:string[];screensaver:string[];note?:string};
// The app runs on Android 4.4 (KitKat, 2013) and newer: every Android TV / Google TV, Fire OS 5+, AOSP TVs and boxes.
export const MIN_ANDROID='Android 4.4 (2013) or newer';
const installAndroid=(unknown:string):string[]=>[`Allow app installs: ${unknown}`,`Install the free “Downloader” app from the Play Store`,`Open Downloader and type ${SHORT_APP}, then install Gomzo TV`,`Open Gomzo TV. A 6-letter code appears; enter it below under “Connect a TV”`,'Older TV (2015–2018) showing “Update needed”? Open Play Store → Android System WebView → Update'];
export const TV_GUIDES:Record<TvPlatform,Guide>={
 unsupported:{app:false,title:'This device can’t show the welcome screen',steps:['It has no web browser and cannot install Android apps','Plug a Fire TV Stick, Google TV Streamer or any Android TV box into the TV’s HDMI port','Then choose that device here and install the Gomzo TV app on it'],screensaver:['Use the Fire TV / Google TV device’s screensaver setting once it is connected']},
 aosp:{app:true,title:'Install the Gomzo TV app',steps:['Download the AOSP app (made for basic TVs, needs no WebView) on a phone or computer from '+SHORT_APP_AOSP+' and copy gomzo-tv-aosp.apk to a pen drive (these TVs often have no Play Store)','Plug the pen drive into the TV and open it in the File Manager / Media Center app','Select gomzo-tv-aosp.apk and allow “Unknown sources” when asked, then Install','Open Gomzo TV and enter the 6-letter code below under “Connect a TV”','This version draws the screen itself, so it works without Android System WebView and runs on 512 MB RAM','If the TV says “App not installed”: uninstall any older Gomzo TV first (Settings → Apps), make sure the download finished, then install again'],screensaver:['Open Gomzo TV once: it makes itself the screensaver automatically when the TV allows it (most rooted AOSP TVs), and sets the TV to go idle after 10 minutes if it was set to “Never”','Otherwise it opens the screensaver menu once: choose Gomzo TV under Settings → Display → Daydream / Screen saver','Fully automatic on any TV (one time, from a laptop on the same Wi-Fi): adb shell pm grant co.gomzo.tv.aosp android.permission.WRITE_SECURE_SETTINGS','No screensaver menu at all? Leave Gomzo TV open: it keeps the welcome screen on and opens by itself when the TV is switched on'],note:'Works on basic Android 5.0+ TVs without Google services.'},
 'google-tv':{app:true,title:'Install the Gomzo TV app',steps:installAndroid('Settings → System → About → click “Android TV OS build” 7 times to turn on developer mode, then Settings → Apps → Security & restrictions → Unknown sources → allow Downloader'),screensaver:['When Gomzo TV opens the first time, press “Set screensaver” and pick Gomzo TV','If the screensaver list is hidden on your model, run once from a computer: adb shell pm grant co.gomzo.tv android.permission.WRITE_SECURE_SETTINGS — the app then sets itself as screensaver automatically']},
 'android-tv':{app:true,title:'Install the Gomzo TV app',steps:installAndroid('Settings → Device Preferences → Security & restrictions → Unknown sources → allow Downloader'),screensaver:['Settings → Device Preferences → Screen saver → choose Gomzo TV','Set “When to start” to 5 or 10 minutes']},
 patchwall:{app:true,title:'Install the Gomzo TV app',steps:installAndroid('Settings → Device Preferences → Security & restrictions → Unknown sources → allow Downloader (or File Manager)'),screensaver:['Settings → Device Preferences → Screen saver → choose Gomzo TV','On PatchWall, also turn off “PatchWall screen saver” if it is on']},
 'fire-tv':{app:true,title:'Install the Gomzo TV app',steps:['Search for and install “Downloader” from the Amazon Appstore','Settings → My Fire TV → About → click the device name 7 times to show Developer options','Settings → My Fire TV → Developer options → Install unknown apps → turn on Downloader',`Open Downloader, type ${SHORT_APP} and install Gomzo TV`,'Open Gomzo TV and enter the 6-letter code below under “Connect a TV”'],screensaver:['Fire TV does not let other apps be the screensaver. Leave Gomzo TV open: it keeps the screen on and stays on the welcome screen','Optional: Settings → Display & Sounds → Screen saver → Start time → Never'],note:'Works, but the screensaver option is limited by Amazon.'},
 tizen:{app:false,title:'Open the welcome screen in the browser',steps:['Samsung TVs cannot install Android apps, so use the built-in browser','Open the “Internet” app on the TV',`Go to ${SCREEN_URL} and enter the 6-letter code below under “Connect a TV”`,'Bookmark the page so it is one click away'],screensaver:['Samsung does not allow web pages as screensaver. Leave the browser open on the welcome screen','For a real screensaver, plug in a Fire TV Stick or Google TV Streamer and use the app'],note:'No app needed; works in the browser.'},
 webos:{app:false,title:'Open the welcome screen in the browser',steps:['LG TVs cannot install Android apps, so use the built-in browser','Open the “Web Browser” app on the TV',`Go to ${SCREEN_URL} and enter the 6-letter code below under “Connect a TV”`,'Pin the page to the home screen or bookmark it'],screensaver:['LG does not allow web pages as screensaver. Leave the browser open on the welcome screen','For a real screensaver, plug in a Fire TV Stick or Google TV Streamer and use the app'],note:'No app needed; works in the browser.'},
 vidaa:{app:false,title:'Open the welcome screen in the browser',steps:['VIDAA TVs cannot install Android apps, so use the built-in browser',`Open the Browser app and go to ${SCREEN_URL}`,'Enter the 6-letter code below under “Connect a TV”'],screensaver:['Leave the browser open on the welcome screen','For a screensaver, use a Fire TV Stick or Google TV Streamer with the app'],note:'No app needed; works in the browser.'},
 other:{app:false,title:'Open the welcome screen in the browser',steps:['Open the TV’s web browser',`Go to ${SCREEN_URL} and enter the 6-letter code below under “Connect a TV”`,'If your TV runs Android, you can install the app instead from '+SHORT_APP],screensaver:['Leave the browser open on the welcome screen'],note:'Any TV with a browser works.'},
};

// Which APK to offer: basic AOSP TVs get the native-only build.
export const apkFor=(p:TvPlatform|null|undefined)=>p==='aosp'?{url:APP_URL_AOSP,short:SHORT_APP_AOSP}:{url:APP_URL,short:SHORT_APP};
