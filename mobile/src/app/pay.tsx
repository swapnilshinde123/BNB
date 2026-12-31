import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AppState, KeyboardAvoidingView, Platform, View } from 'react-native';
import { money } from '@/api';
import { authed } from '@/auth';
import { span, useBookings, useHomeMap } from '@/bookings';
import { Icon } from '@/icon';
import { QR } from '@/qr';
import { colors, solid } from '@/theme';
import { Btn, Field, Glass, Loading, Page, T, Tag, Tap, TopBar, useEdges } from '@/ui';
import { haptic, SubmitButton } from '@/anim';

// The website's UPI payment, natively: open a UPI app (or scan the QR from another phone), pay the exact
// amount, paste the UTR and tap "Yes, I've paid". The host then checks the money and confirms.
const APPS = [
  { key: 'phonepe', name: 'PhonePe', tint: '#5f259f', scheme: 'phonepe://pay?' },
  { key: 'gpay', name: 'Google Pay', tint: '#1a73e8', scheme: Platform.OS === 'ios' ? 'gpay://upi/pay?' : 'tez://upi/pay?' },
  { key: 'paytm', name: 'Paytm', tint: '#00baf2', scheme: 'paytmmp://pay?' },
  { key: 'other', name: 'Other UPI app', tint: colors.green, scheme: 'upi://pay?' },
] as const;

export default function Pay() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const e = useEdges();
  const { list, reload } = useBookings();
  const homes = useHomeMap();
  const b = list?.find((x) => x.id === id);
  const [now, setNow] = useState(() => Date.now());
  const [utr, setUtr] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [opened, setOpened] = useState(false);
  const [back, setBack] = useState(false);
  // Server clock minus phone clock, taken when the booking list was fetched, so the timer matches the website.
  const [skew, setSkew] = useState(0);
  const serverNow = b?.server_now;
  useEffect(() => {
    if (serverNow) setTimeout(() => setSkew(serverNow - Date.now()), 0);
  }, [serverNow]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    const sub = AppState.addEventListener('change', (st) => st === 'active' && opened && setBack(true));
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, [opened]);

  const params = useMemo(
    () => (b ? new URLSearchParams({ pa: b.payment_upi || '', pn: b.payment_payee || 'Gomzo', am: Number(b.total).toFixed(2), cu: 'INR', tn: `Gomzo ${b.id}` }).toString() : ''),
    [b],
  );
  if (!b) return <Page><TopBar title="Pay" /><Loading /></Page>;

  const h = homes[b.property_id];
  const clean = utr.replace(/[\s-]/g, '').toUpperCase();
  const utrOk = /^[A-Z0-9]{6,35}$/.test(clean);
  const held = !!b.hold_expires_at;
  const left = held ? Math.max(0, Math.ceil((b.hold_expires_at! - (now + skew)) / 1000)) : 0;
  const sent = !!b.payment_submitted_at || !!b.payment_utr;
  const expired = b.status === 'cancelled' || (held && left === 0 && !sent);

  const post = async (body: Record<string, unknown>) => {
    const r = await authed('/api/bookings/payment', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: b.id, ...body }) });
    return { ok: r.ok, status: r.status, d: (await r.json().catch(() => ({}))) as { error?: string; status?: string } };
  };
  const open = async (scheme: string) => {
    setError('');
    try {
      await Linking.openURL(scheme + params);
      setOpened(true);
    } catch {
      setError('That app isn’t on this phone. Pick another UPI app, or scan the QR from another phone.');
    }
  };
  const paid = async () => {
    if (!utrOk) return setError('Enter the 12-digit UTR / UPI reference number from your payment app.');
    setBusy('paid');
    setError('');
    const r = await post({ paid: true, utr: clean });
    if (r.ok) {
      // The tick shows only after Gomzo has saved the payment reference.
      setBusy('done');
      haptic.success();
      await Promise.all([reload(), new Promise((res) => setTimeout(res, 700))]);
      router.replace({ pathname: '/sent', params: { id: b.id, paid: '1' } });
      return;
    }
    setBusy('');
    haptic.error();
    if (r.status === 410 || /Time ran out|cancel/i.test(r.d.error || '')) {
      await reload();
    } else setError(r.d.error || 'Could not reach Gomzo. Check your internet and try again.');
  };
  const giveUp = async () => {
    setBusy('cancel');
    await post({ action: 'cancel' });
    await reload();
    setBusy('');
    router.dismissTo('/(tabs)/trips');
  };

  if (sent)
    return (
      <Page>
        <TopBar title="Payment" />
        <Glass style={{ marginTop: 16, padding: 24, borderRadius: 32, alignItems: 'center', gap: 8 }}>
          <Icon name="check" size={34} color={colors.green} width={2.4} />
          <T s={22} w={800} align="center">Payment sent</T>
          <T s={15} c={colors.ink2} align="center">Your host is checking it and will confirm your stay.</T>
          <Btn label="View trip" style={{ alignSelf: 'stretch', marginTop: 8 }} onPress={() => router.replace({ pathname: '/trip', params: { id: b.id } })} />
        </Glass>
      </Page>
    );
  if (expired)
    return (
      <Page>
        <TopBar title="Payment" />
        <Glass style={{ marginTop: 16, padding: 24, borderRadius: 32, alignItems: 'center', gap: 8 }}>
          <Icon name="clock" size={34} color={colors.dangerInk} />
          <T s={22} w={800} align="center">Time ran out</T>
          <T s={15} c={colors.ink2} align="center">The dates were freed. If money left your account, message Gomzo support with your UTR and we’ll sort it out.</T>
          <Btn label="Book again" style={{ alignSelf: 'stretch', marginTop: 8 }} onPress={() => router.replace(`/home/${b.property_id}`)} />
        </Glass>
      </Page>
    );

  const mm = Math.floor(left / 60),
    ss = String(left % 60).padStart(2, '0');
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Page bottom={170}>
        <TopBar title="Pay by UPI" right={held ? <Tag label={`${mm}:${ss} left`} kind={left < 60 ? 'dark' : 'amber'} /> : undefined} />
        <Glass style={{ marginTop: 14, padding: 20, borderRadius: 32, alignItems: 'center' }}>
          <T s={14} c={colors.ink2}>Pay exactly</T>
          <T s={48} lh={56} w={700} ls={-1.6}>{money(b.total)}</T>
          <T s={14} c={colors.ink2} align="center">{h?.name || 'Your stay'} · {span(b.check_in, b.check_out)} · {b.id}</T>
          {held ? <T s={13} c={colors.ink2} align="center" style={{ marginTop: 6 }}>Your dates are held while you pay.</T> : null}
        </Glass>
        <T s={13} w={700} c={colors.ink2} style={{ marginTop: 16, marginHorizontal: 6, marginBottom: 8 }}>1 · Pay with a UPI app</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {APPS.map((a) => (
            <Tap key={a.key} label={`Pay with ${a.name}`} onPress={() => open(a.scheme)} style={[solid, { width: '48.5%', flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 22 }]}>
              <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: a.tint, alignItems: 'center', justifyContent: 'center' }}>
                <T s={13} w={800} c="#fff">{a.key === 'other' ? 'UPI' : a.name[0]}</T>
              </View>
              <T s={15} w={700} lines={1} style={{ flex: 1 }}>{a.name}</T>
            </Tap>
          ))}
        </View>
        <View style={[solid, { marginTop: 10, padding: 16, borderRadius: 26, flexDirection: 'row', alignItems: 'center', gap: 14 }]}>
          <View style={{ padding: 6, backgroundColor: '#fff', borderRadius: 14 }}>
            <QR value={'upi://pay?' + params} size={112} label={`QR to pay ${money(b.total)}`} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <T s={13} c={colors.ink2}>Or scan from another phone, or pay this UPI ID</T>
            <T s={15} w={700} lines={1}>{b.payment_upi}</T>
            <T s={13} c={colors.ink2}>{b.payment_payee}</T>
            <T s={14} w={700} c={colors.green} u onPress={() => Clipboard.setStringAsync(b.payment_upi || '').then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy UPI ID'}</T>
          </View>
        </View>
        <T s={13} w={700} c={colors.ink2} style={{ marginTop: 16, marginHorizontal: 6, marginBottom: 8 }}>2 · Paste the UTR from the “payment successful” screen</T>
        <Field label="UTR / UPI reference number" value={utr} onChange={setUtr} placeholder="12-digit number, e.g. 412345678901" keyboardType="default" help="So your host can match your payment" />
        {back && !utrOk ? <T s={13} w={700} c={colors.green} style={{ marginTop: 8 }}>Welcome back! Paste the UTR to finish.</T> : null}
        {error ? <T s={14} c={colors.dangerInk} style={{ marginTop: 10 }}>{error}</T> : null}
        <T s={14} w={700} c={colors.ink2} u align="center" style={{ marginTop: 18 }} onPress={busy ? undefined : giveUp}>{busy === 'cancel' ? 'Cancelling…' : 'Cancel and free the dates'}</T>
      </Page>
      <SubmitButton label="Yes, I’ve paid" icon="check" h={58} state={busy === 'paid' ? 'busy' : busy === 'done' ? 'done' : 'idle'} dim={!utrOk} style={{ position: 'absolute', left: 16, right: 16, bottom: e.bottom }} onPress={paid} />
    </KeyboardAvoidingView>
  );
}
