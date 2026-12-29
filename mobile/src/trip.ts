import { useSyncExternalStore } from 'react';

// What the guest is searching for, shared by Search, Dates, Filters, Explore, the home page and Request to book.
export type Search = {
  area: string;
  checkIn: string | null; // YYYY-MM-DD
  checkOut: string | null;
  guests: number;
  children: number;
  min: number;
  max: number;
  bedrooms: 'Any' | '1' | '2' | '3+';
  amenities: string[];
};

const start: Search = { area: '', checkIn: null, checkOut: null, guests: 2, children: 0, min: 0, max: 0, bedrooms: 'Any', amenities: [] };
let state = start;
const subs = new Set<() => void>();

export function setSearch(patch: Partial<Search>) {
  state = { ...state, ...patch };
  subs.forEach((s) => s());
}
export const clearSearch = () => setSearch(start);

export function useSearch() {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => state,
    () => state,
  );
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const nights = (a: string | null, b: string | null) => (a && b ? Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000) : 0);

/** "27–29 Dec", or "30 Dec – 2 Jan" across months. */
export function range(a: string | null, b: string | null) {
  if (!a || !b) return 'Add dates';
  const x = parse(a);
  const y = parse(b);
  return x.getMonth() === y.getMonth() ? `${x.getDate()}–${y.getDate()} ${MON[y.getMonth()]}` : `${x.getDate()} ${MON[x.getMonth()]} – ${y.getDate()} ${MON[y.getMonth()]}`;
}
export const short = (s: string) => {
  const d = parse(s);
  return `${DAY[d.getDay()]} ${d.getDate()}`;
};
export const long = (s: string) => {
  const d = parse(s);
  return `${DAY[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}`;
};
export const monthName = (d: Date) => ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][d.getMonth()] + ' ' + d.getFullYear();

/** Price of a stay the way the design shows it: nights, cleaning, then 5% GST on both. */
export function quote(price: number, n: number, cleaning = 0) {
  const stay = price * n;
  const tax = Math.round((stay + cleaning) * 0.05);
  return { stay, cleaning, tax, total: stay + cleaning + tax };
}
