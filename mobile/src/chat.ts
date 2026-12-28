import { useCallback, useEffect, useState } from 'react';
import { authed, useAuth } from '@/auth';

export type ChatMessage = { id: string; booking_id: string; side: 'guest' | 'host'; sender_name: string; body: string; created_at: number };
export type Thread = {
  booking: { id: string; property_id: string; property_name: string; check_in: string; check_out: string; status: string; guest_name: string };
  side: 'guest' | 'host';
  messages: ChatMessage[];
  otherReadAt: number;
};
export type Summary = Record<string, { unread: number; last: ChatMessage | null }>;

/** Unread counts and the last message of every booking chat, refreshed every 15 seconds. */
export function useThreads() {
  const { token } = useAuth();
  const [data, setData] = useState<Summary | null>(null);
  const load = useCallback(async () => {
    if (!token) return;
    const r = await authed('/api/messages?threads=guest').catch(() => null);
    if (r?.ok) setData((await r.json()) as Summary);
  }, [token]);
  useEffect(() => {
    if (!token) return;
    let live = true;
    const tick = () =>
      authed('/api/messages?threads=guest')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => live && d && setData(d as Summary))
        .catch(() => {});
    tick();
    const t = setInterval(tick, 15000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [token]);
  return { threads: token ? data : {}, reload: load };
}

export async function sendMessage(booking: string, body: string) {
  const r = await authed('/api/messages', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ booking, body }) });
  const d = (await r.json().catch(() => ({}))) as { message?: ChatMessage; error?: string };
  if (!r.ok || !d.message) throw new Error(d.error || 'Message not sent. Try again.');
  return d.message;
}
