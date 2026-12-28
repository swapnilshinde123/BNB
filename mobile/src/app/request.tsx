import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { bookPath, getHome, money, openSite, type Home } from '@/api';
import { Icon } from '@/icon';
import { colors, solid } from '@/theme';
import { nights, quote, range, useSearch } from '@/trip';
import { Btn, Glass, Loading, Page, Pill, Steps, T, Tag, Tap, TopBar, useEdges } from '@/ui';

// Search, step 3 of 3: check the price and send the request. Payment and guest details finish on gomzo.co.
export default function Request() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const e = useEdges();
  const s = useSearch();
  const [home, setHome] = useState<Home | null>(null);
  useEffect(() => {
    getHome(id).then((h) => setHome(h ?? null));
  }, [id]);
  const n = nights(s.checkIn, s.checkOut);
  if (home && !n) return <Redirect href={{ pathname: '/dates', params: { home: home.id } }} />;
  if (!home) return <Page><TopBar title="Request to book" /><Loading /></Page>;
  const q = quote(home.price, n, home.cleaningFee || 0);
  const host = home.host?.name?.split(' ')[0] || 'Your host';
  const row = (a: string, b: string) => (
    <View key={a} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9 }}>
      <T s={15}>{a}</T>
      <T s={15}>{b}</T>
    </View>
  );
  const edit = () => router.push({ pathname: '/dates', params: { home: home.id } });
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
          <T s={52} lh={60} w={700} ls={-2} style={{ marginTop: 4 }}>{money(q.total)}</T>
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
        <View style={[solid, { marginTop: 12, paddingVertical: 8, paddingHorizontal: 18, borderRadius: 26 }]}>
          {row(`${money(home.price)} × ${n} ${n === 1 ? 'night' : 'nights'}`, money(q.stay))}
          {q.cleaning ? row('Cleaning fee', money(q.cleaning)) : null}
          {row('Taxes · GST 5%', money(q.tax))}
        </View>
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 22, backgroundColor: 'rgba(232,240,235,0.9)' }}>
          <Icon name="shield" size={22} color={colors.green} />
          <T s={14} lh={20} c={colors.greenInk} style={{ flex: 1 }}>
            <T s={14} lh={20} w={700} c={colors.greenInk}>₹0 now.</T> {host} reviews your request first. Pay only after they say yes.
          </T>
        </View>
      </Page>
      <Btn label="Request to book" h={58} style={{ position: 'absolute', left: 16, right: 16, bottom: e.bottom }} onPress={() => openSite(bookPath(home.id, s.checkIn || undefined, s.checkOut || undefined, s.guests))} />
    </View>
  );
}
