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

/** The website's live price for these dates: date pricing, offers and 5% GST, same as the booking page. */
export async function getQuote(id: string, start: string, end: string): Promise<Quote> {
  const r = await fetch(`${SITE}/api/pricing?propertyId=${encodeURIComponent(id)}&start=${start}&end=${end}&offer=1`, { headers: { Accept: 'application/json' } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((d as { error?: string }).error || 'Could not load the price. Please try again.');
  return d as Quote;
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
