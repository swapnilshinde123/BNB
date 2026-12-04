// Shared (client-safe) types, colour sets and layouts for the Gomzo TV welcome screen.
export type TvSettings={tagline:string;wifiSsid:string;wifiPassword:string;wifiSecurity:'WPA'|'WEP'|'nopass';hostName:string;hostWhatsapp:string;quietHours:string;houseRules:string[];checkoutSteps:string[];checkInTime:string;checkOutTime:string;colorSet:string;layout:string;showWeather:boolean};
export type ScreenPayload={
 property:{id:string;name:string;type?:string;tag?:string;tagline:string;address:string;checkInTime:string;checkOutTime:string;timezone:string;hostName:string;hostWhatsapp:string;maxGuests:number|null;quietHours:string;houseRules:string[];amenities:string[];checkoutSteps:string[];colorSet:string;layout:string;photoUrls:string[]};
 wifi:{ssid:string;password:string;qr:string}|null;
 stay:{guestName:string|null;checkIn:string;checkOut:string;isCheckoutDay:boolean;source:string}|null;
 nextStay:{checkIn:string}|null;
 weather:Weather|null;
 serverTime:string;
 theme?:{bg:string;panel:string;text:string;muted:string;accent:string};
};
export type Weather={now:{temp:number;symbol:string};days:{date:string;min:number;max:number;symbol:string}[]};
export const TZ='Asia/Kolkata';
export const COLOR_SETS=[
 {id:'navy',name:'Navy & gold',bg:'#0b1730',panel:'#13244a',text:'#f4f6fb',muted:'#a9b7d3',accent:'#f3c06b'},
 {id:'sapphire',name:'Sapphire',bg:'#0a1a3a',panel:'#132a57',text:'#eef4ff',muted:'#9fb5dc',accent:'#6fb6ff'},
 {id:'gomzo',name:'Gomzo green',bg:'#1c2b23',panel:'#26392e',text:'#f6f2e9',muted:'#b9c4b4',accent:'#e98a62'},
 {id:'maroon',name:'Maroon & gold',bg:'#2a0d14',panel:'#3d1520',text:'#fbf3e4',muted:'#d8bfa6',accent:'#e0b354'},
 {id:'midnight',name:'Midnight',bg:'#0b1020',panel:'#151c33',text:'#eef1fb',muted:'#9aa6c8',accent:'#7aa2ff'},
 {id:'teal',name:'Deep teal',bg:'#062a2c',panel:'#0c3c3f',text:'#e8f7f5',muted:'#9cc9c4',accent:'#4fd1c5'},
 {id:'charcoal',name:'Charcoal',bg:'#16171a',panel:'#232428',text:'#f2f2f2',muted:'#a3a3a8',accent:'#ff8a4c'},
 {id:'plum',name:'Plum',bg:'#241030',panel:'#341a45',text:'#f7eefc',muted:'#c7aed6',accent:'#f0a6ff'},
 {id:'espresso',name:'Espresso',bg:'#1f140e',panel:'#2e2017',text:'#f6ece2',muted:'#c9b19c',accent:'#d9a066'},
 {id:'ocean',name:'Ocean',bg:'#06213d',panel:'#0c3157',text:'#e8f2fc',muted:'#9dbcdc',accent:'#5cc8ff'},
];
export const LAYOUTS=[
 {id:'showcase',name:'Showcase',hint:'Photo strip, big welcome, Wi-Fi card, amenities'},
 {id:'classic',name:'Classic',hint:'Greeting left, Wi-Fi & rules right'},
 {id:'spotlight',name:'Spotlight',hint:'Big centred greeting, info strip below'},
 {id:'mirror',name:'Mirror',hint:'Photo left, details right'},
 {id:'photo',name:'Full photo',hint:'Edge-to-edge photo with glass panels'},
 {id:'minimal',name:'Minimal',hint:'Name, dates and Wi-Fi only'},
];
export const DEFAULT_SETTINGS:TvSettings={tagline:'',wifiSsid:'',wifiPassword:'',wifiSecurity:'WPA',hostName:'',hostWhatsapp:'',quietHours:'10 PM – 7 AM',houseRules:['No smoking','No parties','No pets','Switch off AC when you go out'],checkoutSteps:['Switch off the AC, lights and geyser','Leave used towels in the bathroom','Put rubbish in the kitchen bin','Lock the door and return the key as agreed'],checkInTime:'12:00',checkOutTime:'10:00',colorSet:'navy',layout:'showcase',showWeather:true};

