import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { bookPath, getHome, getQuote, money, type Home, type Quote } from '@/api';
import { signIn, useAuth } from '@/auth';
import { Icon } from '@/icon';
import { colors, solid } from '@/theme';
import { nights, range, useSearch } from '@/trip';
import { Btn, Glass, Loading, Page, Pill, Steps, T, Tag, Tap, TopBar, useEdges } from '@/ui';

// Step 3 of 3: the website's live price for these dates, then the website's own booking and payment pages.
export default function Request() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const e = useEdges();
  const s = useSearch();
  const { token } = useAuth();
  const [home, setHome] = useState<Home | null>(null);
  const [q, setQ] = useState<Quote | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const n = nights(s.checkIn, s.checkOut);
  useEffect(() => {
    getHome(id).then((h) => setHome(h ?? null));
    if (s.checkIn && s.checkOut)
      getQuote(id, s.checkIn, s.checkOut)
        .then(setQ)
        .catch((x: Error) => setError(x.message));
  }, [id, s.checkIn, s.checkOut]);
  if (!n) return <Redirect href={{ pathname: '/dates', params: { home: id } }} />;
  if (!home || (!q && !error)) return <Page><TopBar title="Request to book" /><Loading /></Page>;

  const payNow = !!q?.payable;
  const host = home.host?.name?.split(' ')[0] || 'Your host';
  const nightTotal = q ? q.nights.reduce((t, x) => t + x.amount, 0) : 0;
  const row = (a: string, b: string) => (
    <View key={a} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9 }}>
      <T s={15}>{a}</T>
      <T s={15}>{b}</T>
    </View>
  );
  const edit = () => router.push({ pathname: '/dates', params: { home: home.id } });
  const go = async () => {
    setBusy(true);
    try {
      if (!token && !(await signIn())) return;
      router.push({ pathname: '/book', params: { path: bookPath(home.id, s.checkIn, s.checkOut, s.guests), title: payNow ? 'Book and pay' : 'Request to book' } });
    } catch (x) {
      setError((x as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ flex: 1 }}>
      <Page bottom={120}>
        <TopBar title="Request to book" />
        <Steps step={3} label="Step 3 of 3 · Check and send" />
        <Glass style={{ marginTop: 12, padding: 20, borderRadius: 34, alignItems: 'center' }}>
          <T s={14} c={colors.ink2}>Total for {n} {n === 1 ? 'night' : 'nights'}</T>
          <View style={{ marginTop: 6 }}>
            <Tag label="incl. 5% GST" />
          </View>
          <T s={52} lh={60} w={700} ls={-2} style={{ marginTop: 4 }}>{q ? money(q.total) : '—'}</T>
          <View style={{ marginTop: 8 }}>
            <Pill label={`${home.name} · ${range(s.checkIn, s.checkOut)}`} />
          </View>
        </Glass>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          {[
            ['Dates', range(s.checkIn, s.checkOut)],
            ['Guests', `${s.guests} ${s.guests === 1 ? 'guest' : 'guests'}`],
          ].map(([k, v]) => (
            <Tap key={k} label={`Edit ${k}`} onPress={edit} style={[solid, { flex: 1, padding: 16, borderRadius: 26 }]}>
              <T s={13} c={colors.ink2}>{k}</T>
              <T s={16} w={700} style={{ marginTop: 2 }}>{v}</T>
              <T s={13} w={700} u>Edit</T>
            </Tap>
          ))}
        </View>
        {q ? (
          <View style={[solid, { marginTop: 12, paddingVertical: 8, paddingHorizontal: 18, borderRadius: 26 }]}>
            {row(`${n} ${n === 1 ? 'night' : 'nights'}`, money(q.offer ? q.offer.original : nightTotal))}
            {q.offer ? row(`Offer −${q.offer.percent}%`, '−' + money(q.offer.discount)) : null}
            {row('Taxes · GST 5%', money(q.gst))}
          </View>
        ) : null}
        {error ? <T s={14} c={colors.dangerInk} style={{ marginTop: 12 }}>{error}</T> : null}
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 22, backgroundColor: 'rgba(232,240,235,0.9)' }}>
          <Icon name="shield" size={22} color={colors.green} />
          <T s={14} lh={20} c={colors.greenInk} style={{ flex: 1 }}>
            {payNow ? (
              <>
                <T s={14} lh={20} w={700} c={colors.greenInk}>Pay now to hold these dates.</T> UPI or card. {host} checks your payment and ID, then confirms. Free cancellation until 24 hours before check-in.
              </>
            ) : (
              <>
                <T s={14} lh={20} w={700} c={colors.greenInk}>₹0 now.</T> {host} reviews your request first. Pay only after they say yes.
              </>
            )}
          </T>
        </View>
        <T s={13} c={colors.ink2} style={{ marginTop: 10, marginHorizontal: 4 }}>Next: your name, phone and guest details, then {payNow ? 'payment' : 'send the request'}.</T>
      </Page>
      <Btn label={payNow ? 'Continue to pay' : 'Request to book'} h={58} busy={busy} style={{ position: 'absolute', left: 16, right: 16, bottom: e.bottom }} onPress={go} />
    </View>
  );
}
