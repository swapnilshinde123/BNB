import { useCallback, useEffect, useState } from 'react';
import { getHomes, type Booking, type Home } from '@/api';
import { authed, useAuth } from '@/auth';

/** The signed-in guest's bookings from gomzo.co (same list as My bookings on the website). */
export function useBookings() {
  const { token } = useAuth();
  const [list, setList] = useState<Booking[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!token) return setList([]);
    try {
      setError('');
      const r = await authed('/api/bookings');
      if (!r.ok) throw new Error('Could not load your trips. Pull down to try again.');
      setList((await r.json()) as Booking[]);
    } catch (x) {
      setError((x as Error).message);
      setList((l) => l ?? []);
    }
  }, [token]);
  useEffect(() => {
    let live = true;
    if (!token) return;
    authed('/api/bookings')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('Could not load your trips. Pull down to try again.'))))
      .then((d) => live && setList(d as Booking[]))
      .catch((x: Error) => live && (setError(x.message), setList((l) => l ?? [])));
    return () => {
      live = false;
    };
  }, [token]);
  return { list: token ? list : [], error, reload: load };
}

export type Stage = { label: string; kind: 'amber' | 'green' | 'white' | 'dark'; step: number; note: string; action?: 'pay' | 'none' };

/** What a booking status means for the guest, in the website's own words and steps. */
export function stage(b: Booking, now = Date.now()): Stage {
  const paid = !!b.payment_utr || b.gateway_status === 'paid';
  if (b.status === 'pending') return { label: 'Waiting for host', kind: 'amber', step: 1, note: 'Your host is reviewing your request. Pay only after they accept.' };
  if (b.status === 'payment_pending' && paid) return { label: 'Host checking payment', kind: 'amber', step: 3, note: 'Payment sent. Your host is checking it and your ID, then confirms.' };
  if (b.status === 'payment_pending') {
    const held = b.hold_expires_at && b.hold_expires_at > now;
    return { label: held ? 'Finish payment' : 'Pay due', kind: 'amber', step: 2, note: held ? 'Your dates are held for a few minutes. Finish paying to send this booking.' : 'Your host accepted. Pay to confirm your stay.', action: 'pay' };
  }
  if (b.status === 'confirmed') return { label: 'Confirmed', kind: 'green', step: 4, note: 'You’re all set. Your host shares the exact address and check-in details.' };
  if (b.status === 'rejected') return { label: 'Not accepted', kind: 'white', step: 0, note: b.resolution_reason || 'The host could not accept these dates. Any payment is refunded.' };
  if (b.status === 'cancelled') return { label: 'Cancelled', kind: 'white', step: 0, note: b.resolution_reason || 'This booking was cancelled.' };
  return { label: b.status, kind: 'white', step: 0, note: '' };
}

export const STEPS = 'Requested · Host approved · Payment · Confirmed';
export const upcoming = (b: Booking) => ['pending', 'payment_pending', 'confirmed'].includes(b.status) && b.check_out >= new Date().toISOString().slice(0, 10);

/** Homes by id, for names and photos on trips. */
export function useHomeMap() {
  const [map, setMap] = useState<Record<string, Home>>({});
  useEffect(() => {
    getHomes()
      .then((hs) => setMap(Object.fromEntries(hs.map((h) => [h.id, h]))))
      .catch(() => {});
  }, []);
  return map;
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const d = (s: string) => new Date(s + 'T00:00:00');
export const dayLong = (s: string) => `${DAY[d(s).getDay()]}, ${d(s).getDate()} ${MON[d(s).getMonth()]}`;
export function span(a: string, b: string) {
  const x = d(a), y = d(b);
  return x.getMonth() === y.getMonth() ? `${x.getDate()}–${y.getDate()} ${MON[y.getMonth()]}` : `${x.getDate()} ${MON[x.getMonth()]} – ${y.getDate()} ${MON[y.getMonth()]}`;
}

/** WhatsApp chat with this booking's host, or Gomzo support when the host has no number. */
export function hostChat(b: Booking) {
  const n = (b.host_whatsapp || '').replace(/\D/g, '');
  const text = encodeURIComponent('Hi, about my Gomzo booking ' + b.id);
  return n ? `https://wa.me/${n}?text=${text}` : `https://wa.me/917410546696?text=${text}`;
}
