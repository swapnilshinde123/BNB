import AsyncStorage from '@react-native-async-storage/async-storage';
import * as WebBrowser from 'expo-web-browser';
import { memo, once, request } from '@/net';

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

// Homes: the last list is kept on the phone and shown at once, then refreshed in the background.
// The server's ETag lets an unchanged list come back as an empty 304.
const HOMES_KEY = 'gomzo.homes.v1';
let cache: { at: number; homes: Home[]; etag?: string } | null = null;
let restored = false;

async function restore() {
  if (restored) return;
  restored = true;
  try {
    const raw = await AsyncStorage.getItem(HOMES_KEY);
    const saved = raw ? (JSON.parse(raw) as { homes: Home[]; etag?: string }) : null;
    if (!cache && saved?.homes?.length) cache = { at: 0, homes: saved.homes, etag: saved.etag };
  } catch {}
}

function refreshHomes(): Promise<Home[]> {
  return once('homes', async () => {
    const r = await request(SITE + '/api/properties', { headers: { Accept: 'application/json', ...(cache?.etag ? { 'If-None-Match': cache.etag } : {}) } });
    if (r.status === 304 && cache) {
      cache = { ...cache, at: Date.now() };
      return cache.homes;
    }
    if (!r.ok) throw new Error('Could not load homes. Check your internet and try again.');
    const data = (await r.json()) as Home[];
    const homes = data.filter((h) => h && h.id && h.name);
    cache = { at: Date.now(), homes, etag: r.headers.get('etag') || undefined };
    AsyncStorage.setItem(HOMES_KEY, JSON.stringify({ homes, etag: cache.etag })).catch(() => {});
    return homes;
  });
}

/** All bookable homes. Fresh for a minute; an older copy is returned at once while a new one loads. */
export async function getHomes(force = false): Promise<Home[]> {
  await restore();
  if (!force && cache && Date.now() - cache.at < 60_000) return cache.homes;
  if (!force && cache?.homes.length) {
    refreshHomes().catch(() => {});
    return cache.homes;
  }
  return refreshHomes();
}

export async function getHome(id: string) {
  const homes = await getHomes();
  return homes.find((h) => h.id === id);
}

const nightsMemo = memo<Set<string>>(15_000);
/** Nights already taken for a home (YYYY-MM-DD), to grey them out in the calendar. */
export function getTakenNights(id: string): Promise<Set<string>> {
  return nightsMemo('nights:' + id, async () => {
    const r = await request(SITE + '/api/bookings?availability=' + encodeURIComponent(id));
    if (!r.ok) return new Set<string>();
    const rows = (await r.json()) as { date: string }[];
    return new Set(rows.map((x) => x.date));
  }).catch(() => new Set<string>());
}

/** Opens a gomzo.co page in the phone's browser (help pages, terms, hosting). */
export function openSite(path: string) {
  return WebBrowser.openBrowserAsync(SITE + path, {
    toolbarColor: '#e4ecf1',
    controlsColor: '#244c3d',
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
  });
}

/** The website's own booking page for a home, with the dates and guests already filled in. */
export function bookPath(id: string, checkIn?: string | null, checkOut?: string | null, guests?: number) {
  const q = new URLSearchParams();
  if (checkIn) q.set('check_in', checkIn);
  if (checkOut) q.set('check_out', checkOut);
  if (guests) q.set('guests', String(guests));
  const s = q.toString();
  return '/rooms/' + encodeURIComponent(id) + (s ? '?' + s : '');
}

export type Quote = {
  nights: { date: string; amount: number }[];
  subtotal: number;
  gst: number;
  total: number;
  payable?: boolean;
  idRequired?: boolean;
  version: number;
  offer?: { percent: number; discount: number; original: number };
};

const quoteMemo = memo<Quote>(30_000);
/** The website's live price for these dates: date pricing, offers and 5% GST, same as the booking page.
 * Kept for 30 seconds for showing; the booking itself is always priced again by the server. */
export function getQuote(id: string, start: string, end: string): Promise<Quote> {
  const url = `${SITE}/api/pricing?propertyId=${encodeURIComponent(id)}&start=${start}&end=${end}&offer=1`;
  return quoteMemo(url, async () => {
    const r = await request(url, { headers: { Accept: 'application/json' } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error((d as { error?: string }).error || 'Could not load the price. Please try again.');
    return d as Quote;
  });
}

export type Booking = {
  id: string;
  property_id: string;
  check_in: string;
  check_out: string;
  guests: number;
  total: number;
  status: 'pending' | 'payment_pending' | 'confirmed' | 'rejected' | 'cancelled' | string;
  created_at: string;
  updated_at?: string;
  payment_utr?: string | null;
  gateway_status?: string | null;
  hold_expires_at?: number | null;
  resolution_reason?: string | null;
  host_whatsapp?: string;
  payment_upi?: string | null;
  payment_payee?: string | null;
  payment_submitted_at?: number | null;
  gateway_session?: string | null;
  server_now?: number;
};
