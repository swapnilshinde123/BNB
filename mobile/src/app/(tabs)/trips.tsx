import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { img, money, type Booking } from '@/api';
import { useAuth } from '@/auth';
import { span, stage, STEPS, upcoming, useBookings, useHomeMap } from '@/bookings';
import { SignInCard } from '@/components';
import { colors, solid } from '@/theme';
import { Bell, Btn, Empty, Glass, Pill, Round, Screen, T, Tag, Tap, useEdges } from '@/ui';
import { SkelRows } from '@/anim';

export default function Trips() {
  const e = useEdges();
  const { ready, token } = useAuth();
  const { list, error, reload } = useBookings();
  const homes = useHomeMap();
  const [busy, setBusy] = useState(false);
  const next = list?.filter(upcoming).sort((a, b) => a.check_in.localeCompare(b.check_in)) || [];
  const past = list?.filter((b) => !upcoming(b)) || [];
  const now = next[0];

  const card = (b: Booking) => {
    const s = stage(b);
    const h = homes[b.property_id];
    return (
      <Tap key={b.id} label={`Trip ${b.id}`} onPress={() => router.push({ pathname: '/trip', params: { id: b.id } })}>
        <Glass style={{ marginTop: 12, padding: 22, borderRadius: 34 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Tag label={s.label} kind={s.kind} />
            <T s={13} c={colors.ink2}>{b.id}</T>
          </View>
          <T s={44} lh={50} w={700} ls={-1.5} style={{ marginTop: 14 }}>{span(b.check_in, b.check_out)}</T>
          <T s={15} c={colors.ink2}>{h?.name || 'Your stay'} · {h?.area || 'Pune'} · {b.guests} {b.guests === 1 ? 'guest' : 'guests'}</T>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 16 }}>
            {[1, 2, 3, 4].map((n) => (
              <View key={n} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: n < s.step || s.step === 4 ? colors.green : n === s.step ? colors.amber : colors.line }} />
            ))}
          </View>
          <T s={13} c={colors.ink2} style={{ marginTop: 6 }}>{STEPS}</T>
          {s.action === 'pay' ? (
            <Btn label={s.label === 'Finish payment' ? 'Finish payment' : `Pay ${money(b.total)}`} h={50} s={16} style={{ marginTop: 14 }} onPress={() => (b.gateway_session ? router.push({ pathname: '/book', params: { path: '/my-bookings', title: 'Payment' } }) : router.push({ pathname: '/pay', params: { id: b.id } }))} />
          ) : null}
        </Glass>
      </Tap>
    );
  };

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ paddingTop: e.top + 2, paddingHorizontal: 16, paddingBottom: 130 }}
        showsVerticalScrollIndicator={false}
        refreshControl={token ? <RefreshControl refreshing={busy} onRefresh={async () => { setBusy(true); await reload(); setBusy(false); }} /> : undefined}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T s={32} w={800} ls={-0.8}>Trips</T>
          <Bell />
        </View>
        {!ready ? <SkelRows photo={72} /> : null}
        {ready && !token ? <SignInCard title="Your trips live here" text="Sign in to see your bookings, pay, and get your host’s details." /> : null}
        {token && list === null ? <SkelRows photo={72} /> : null}
        {error ? <T s={14} c={colors.dangerInk} style={{ marginTop: 10 }}>{error}</T> : null}
        {token && list && !list.length ? <Empty title="No trips yet" text="When you book a home, it shows up here with every step." action="Explore homes" onPress={() => router.navigate('/(tabs)')} /> : null}
        {now ? card(now) : null}
        {now ? (
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <Round icon="chat" label="Message host" onPress={() => router.push({ pathname: '/chat', params: { id: now.id } })} />
            <Round icon="pin" label="Directions" onPress={() => Linking.openURL('https://maps.google.com/?q=' + encodeURIComponent(`${homes[now.property_id]?.area || ''}, Pune`))} />
            <Round icon="list" label="Details" onPress={() => router.push({ pathname: '/trip', params: { id: now.id } })} />
          </View>
        ) : null}
        {next.slice(1).map(card)}
        {past.length ? (
          <>
            <View style={{ alignItems: 'center', marginTop: 18, marginBottom: 10 }}>
              <Pill label="Where you’ve been" />
            </View>
            <View style={{ gap: 8 }}>
              {past.map((b) => {
                const h = homes[b.property_id];
                return (
                  <Tap key={b.id} label={h?.name || b.id} onPress={() => router.push({ pathname: '/trip', params: { id: b.id } })} style={[solid, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 24 }]}>
                    <Image alt="" source={img(h?.image, 200)} style={{ width: 54, height: 54, borderRadius: 16, backgroundColor: colors.fill }} contentFit="cover" />
                    <View style={{ flex: 1 }}>
                      <T s={15} w={700} lines={1}>{h?.name || 'Gomzo stay'}</T>
                      <T s={13} c={colors.ink2}>{h?.area ? h.area + ' · ' : ''}{span(b.check_in, b.check_out)} · {stage(b).label}</T>
                    </View>
                    <T s={15} w={700}>{money(b.total)}</T>
                  </Tap>
                );
              })}
            </View>
          </>
        ) : null}
        {token && list?.length ? <T s={13} c={colors.ink2} align="center" style={{ marginTop: 16 }} onPress={() => router.push({ pathname: '/book', params: { path: '/my-bookings', title: 'My bookings' } })}>Open full booking details</T> : null}
      </ScrollView>
    </Screen>
  );
}
