import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { whatsapp } from '@/api';
import { useAuth } from '@/auth';
import { span, stage, useBookings, useHomeMap } from '@/bookings';
import { useThreads } from '@/chat';
import { SignInCard } from '@/components';
import { colors, solid } from '@/theme';
import { Bell, Page, Pill, T, Tap } from '@/ui';
import { SkelRows } from '@/anim';

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'now';
  if (m < 60) return m + 'm';
  if (m < 1440) return Math.round(m / 60) + 'h';
  return new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

// One chat per booking with its host, plus Gomzo support.
export default function Inbox() {
  const { ready, token } = useAuth();
  const { list } = useBookings();
  const { threads } = useThreads();
  const homes = useHomeMap();
  const [tab, setTab] = useState<'All' | 'Hosts' | 'Gomzo support'>('All');
  const rows = (list || [])
    .filter((b) => threads?.[b.id]?.last || !['cancelled', 'rejected'].includes(b.status))
    .map((b) => ({ b, s: threads?.[b.id] }))
    .sort((x, y) => (y.s?.last?.created_at || Date.parse(y.b.created_at)) - (x.s?.last?.created_at || Date.parse(x.b.created_at)));
  return (
    <Page bottom={130}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
        <T s={32} w={800} ls={-0.8}>Inbox</T>
        <Bell />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        {(['All', 'Hosts', 'Gomzo support'] as const).map((t) => (
          <Pill key={t} label={t} active={tab === t} onPress={() => setTab(t)} />
        ))}
      </View>
      {ready && !token && tab !== 'Gomzo support' ? <SignInCard title="Chat with your hosts" text="Sign in to message the host of each booking, right here in the app." /> : null}
      {token && list === null && tab !== 'Gomzo support' ? <SkelRows count={4} photo={48} /> : null}
      {token && list && !rows.length && tab === 'Hosts' ? <T s={15} c={colors.ink2} align="center" style={{ marginTop: 20 }}>Book a stay to chat with its host.</T> : null}
      <View style={{ gap: 8, marginTop: 14 }}>
        {tab !== 'Gomzo support'
          ? rows.map(({ b, s }) => {
              const h = homes[b.property_id];
              const host = h?.host?.name?.split(' ')[0] || 'Your host';
              const unread = s?.unread || 0;
              const text = s?.last ? (s.last.side === 'guest' ? 'You: ' : '') + s.last.body : stage(b).label + ' · say hello';
              return (
                <Tap key={b.id} label={`Chat with ${host}${unread ? `, ${unread} new` : ''}`} onPress={() => router.push({ pathname: '/chat', params: { id: b.id } })} style={[solid, { flexDirection: 'row', gap: 12, padding: 12, borderRadius: 26 }]}>
                  <View style={{ width: 50, height: 50, borderRadius: 17, backgroundColor: unread ? colors.amber : colors.fill, alignItems: 'center', justifyContent: 'center' }}>
                    <T s={18} w={800}>{host[0]}</T>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                      <T s={15} w={700} lines={1} style={{ flex: 1 }}>{host}</T>
                      <T s={13} c={unread ? colors.ink : colors.ink2} w={unread ? 700 : 400}>{s?.last ? ago(s.last.created_at) : span(b.check_in, b.check_out)}</T>
                    </View>
                    <T s={14} w={unread ? 700 : 400} c={unread ? colors.ink : colors.ink2} lines={1}>{text}</T>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <T s={13} c={colors.ink2} lines={1} style={{ flex: 1 }}>{h?.name || 'Gomzo stay'} · {span(b.check_in, b.check_out)}</T>
                      {unread ? (
                        <View style={{ minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: 11, backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center' }}>
                          <T s={12} w={800} c="#fff">{unread}</T>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </Tap>
              );
            })
          : null}
        {tab !== 'Hosts' ? (
          <Tap label="Gomzo support on WhatsApp" onPress={() => Linking.openURL(whatsapp('Hi Gomzo, I need help'))} style={[solid, { flexDirection: 'row', gap: 12, padding: 12, borderRadius: 26 }]}>
            <View style={{ width: 50, height: 50, borderRadius: 17, backgroundColor: colors.greenTint, alignItems: 'center', justifyContent: 'center' }}>
              <T s={18} w={800} c={colors.green}>G</T>
            </View>
            <View style={{ flex: 1 }}>
              <T s={15} w={700}>Gomzo support</T>
              <T s={14} c={colors.ink2}>A real person replies, usually within minutes.</T>
              <T s={13} c={colors.ink2}>On WhatsApp</T>
            </View>
          </Tap>
        ) : null}
      </View>
    </Page>
  );
}
