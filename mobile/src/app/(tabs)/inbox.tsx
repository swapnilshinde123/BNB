import * as Linking from 'expo-linking';
import { useState } from 'react';
import { View } from 'react-native';
import { whatsapp } from '@/api';
import { useAuth } from '@/auth';
import { hostChat, span, stage, upcoming, useBookings, useHomeMap } from '@/bookings';
import { colors, solid } from '@/theme';
import { Bell, Page, Pill, T, Tap } from '@/ui';

type Row = { key: string; who: string; initial: string; when: string; text: string; sub: string; kind: 'host' | 'support'; hot: boolean; url: string };

// Chats run on WhatsApp: one with each booking's host, and Gomzo support.
export default function Inbox() {
  const { token } = useAuth();
  const { list } = useBookings();
  const homes = useHomeMap();
  const [tab, setTab] = useState<'All' | 'Hosts' | 'Gomzo support'>('All');
  const hosts: Row[] = (list || [])
    .filter((b) => b.status !== 'cancelled' && b.status !== 'rejected')
    .map((b) => {
      const h = homes[b.property_id];
      const host = h?.host?.name?.split(' ')[0] || 'Your host';
      return { key: b.id, who: host, initial: host[0], when: span(b.check_in, b.check_out), text: stage(b).label, sub: h?.name || b.id, kind: 'host', hot: upcoming(b), url: hostChat(b) };
    });
  const support: Row = { key: 'support', who: 'Gomzo support', initial: 'G', when: '', text: 'A real person replies, usually within minutes.', sub: 'Help on WhatsApp', kind: 'support', hot: false, url: whatsapp('Hi Gomzo, I need help') };
  const rows = [...hosts, support].filter((m) => tab === 'All' || (tab === 'Hosts' ? m.kind === 'host' : m.kind === 'support'));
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
      <View style={{ gap: 8, marginTop: 14 }}>
        {rows.map((m) => (
          <Tap key={m.key} label={m.who} onPress={() => Linking.openURL(m.url)} style={[solid, { flexDirection: 'row', gap: 12, padding: 12, borderRadius: 26 }]}>
            <View style={{ width: 50, height: 50, borderRadius: 17, backgroundColor: m.hot ? colors.amber : colors.fill, alignItems: 'center', justifyContent: 'center' }}>
              <T s={18} w={800}>{m.initial}</T>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T s={15} w={700}>{m.who}</T>
                <T s={13} c={colors.ink2}>{m.when}</T>
              </View>
              <T s={14} w={m.hot ? 700 : 400} c={m.hot ? colors.ink : colors.ink2} lines={1}>{m.text}</T>
              <T s={13} c={colors.ink2}>{m.sub}</T>
            </View>
          </Tap>
        ))}
      </View>
      {!token && tab !== 'Gomzo support' ? <T s={13} c={colors.ink2} align="center" style={{ marginTop: 16 }}>Sign in to chat with the hosts of your bookings.</T> : null}
    </Page>
  );
}
