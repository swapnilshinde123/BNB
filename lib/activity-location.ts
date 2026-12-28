import {AsyncLocalStorage} from 'node:async_hooks';

type Place = {pin:string;city:string; region:string; country:string; lat:number; lng:number};
export const locationContext = new AsyncLocalStorage<Place | null>();

export function requestPlace(request:Request){
  const url = new URL(request.url);
  if (request.method !== 'POST' || url.hostname !== 'www.gomzo.co' ||
      !['/api/activity-map','/api/auth/google'].includes(url.pathname) ||
      request.headers.get('dnt') === '1' ||
      !/(?:^|;\s*)gomzo_metrics=yes(?:;|$)/.test(request.headers.get('cookie') || '')) return null;
  const unknown = {city:'Location unavailable',region:'',country:'',pin:'',lat:0,lng:0};
  const cf = request.cf as {postalCode?:string;city?:string;region?:string;country?:string;latitude?:string;longitude?:string} | undefined;
  if (!cf?.city || !cf.country || !cf.latitude || !cf.longitude) return unknown;
  const lat = Number(cf.latitude), lng = Number(cf.longitude);
  if (!(Math.abs(lat)<=90 && Math.abs(lng)<=180)) return unknown;
  const pin = cf.country==='IN' && /^pune$/i.test(cf.city) && /^41[01]\d{3}$/.test(cf.postalCode || '')
    ? cf.postalCode! : '';
  const precision = pin ? 100 : 10;
  return {pin,city:cf.city, region:cf.region || '', country:cf.country,
    lat:Math.round(lat*precision)/precision, lng:Math.round(lng*precision)/precision};
}
