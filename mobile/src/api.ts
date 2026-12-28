import * as WebBrowser from 'expo-web-browser';

// Everything comes from the live Gomzo website, so the app always shows the same homes, prices and photos.
export const SITE = 'https://www.gomzo.co';
export const WHATSAPP = '917410546696';
export const INSTAGRAM = 'https://www.instagram.com/gomzo.co/';
export const whatsapp = (text: string) => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;

export type Home = {
  id: string;
  name: string;
  area: string;
  city?: string;
  type: string;
  guests: number;
  beds: number;
  baths: number;
  price: number;
  rating: string;
  reviews: number;
  tag: string;
  category: string;
  image: string;
  photos: string[];
  description: string;
  amenities?: string[];
  cleaningFee?: number;
  offerPercent?: number;
  offerTitle?: string;
  host?: { name: string; picture: string | null; since: number | null } | null;
};

/** Photo address the app can load: site photos, full web addresses, or Unsplash ids like the website uses. */
export function img(src: string | undefined, width = 900) {
  if (!src) return undefined;
  if (src.startsWith('data:image/') || /^https?:\/\//.test(src)) return src;
  if (src.startsWith('/')) return SITE + src;
  return `https://images.unsplash.com/${src}?auto=format&fit=crop&w=${width}&q=85`;
}

export const money = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');

let cache: { at: number; homes: Home[] } | null = null;

/** All bookable homes, cached for a minute so moving between screens is instant. */
export async function getHomes(force = false): Promise<Home[]> {
  if (!force && cache && Date.now() - cache.at < 60_000) return cache.homes;
  const r = await fetch(SITE + '/api/properties', { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('Could not load homes. Check your internet and try again.');
  const data = (await r.json()) as Home[];
  const homes = data.filter((h) => h && h.id && h.name);
  cache = { at: Date.now(), homes };
  return homes;
}

export async function getHome(id: string) {
  const homes = await getHomes();
  return homes.find((h) => h.id === id);
}

/** Nights already taken for a home (YYYY-MM-DD), to grey them out in the calendar. */
export async function getTakenNights(id: string): Promise<Set<string>> {
  try {
    const r = await fetch(SITE + '/api/bookings?availability=' + encodeURIComponent(id));
    if (!r.ok) return new Set();
    const rows = (await r.json()) as { date: string }[];
    return new Set(rows.map((x) => x.date));
  } catch {
    return new Set();
  }
}

/**
 * Booking, sign-in and trips run on gomzo.co in a secure in-app browser, so payments, guest IDs and Google sign-in
 * work exactly as on the website. The guest comes back to the app when they close it.
 */
export function openSite(path: string) {
  return WebBrowser.openBrowserAsync(SITE + path, {
    toolbarColor: '#F7F4EC',
    controlsColor: '#244C3C',
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
  });
}

export function bookPath(id: string, checkIn?: string, checkOut?: string, guests?: number) {
  const q = new URLSearchParams();
  if (checkIn) q.set('checkin', checkIn);
  if (checkOut) q.set('checkout', checkOut);
  if (guests) q.set('guests', String(guests));
  const s = q.toString();
  return '/rooms/' + encodeURIComponent(id) + (s ? '?' + s : '');
}
