import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { openSite, whatsapp } from '@/api';
import { SAMPLE } from '@/sample';
import { colors, solid } from '@/theme';
import { Bell, Page, Pill, T, Tap } from '@/ui';
import * as Linking from 'expo-linking';

export default function Inbox() {
  const [tab, setTab] = useState<'All' | 'Hosts' | 'Gomzo support'>('All');
  const rows = SAMPLE.inbox.filter((m) => tab === 'All' || (tab === 'Hosts' ? m.kind === 'host' : m.kind === 'support'));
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
          <Tap
            key={m.who}
            label={m.who}
            onPress={() => (m.kind === 'support' ? Linking.openURL(whatsapp('Hi Gomzo, I need help')) : router.push('/chat'))}
            style={[solid, { flexDirection: 'row', gap: 12, padding: 12, borderRadius: 26 }]}
          >
            <View style={{ width: 50, height: 50, borderRadius: 17, backgroundColor: m.unread ? colors.amber : colors.fill, alignItems: 'center', justifyContent: 'center' }}>
              <T s={18} w={800}>{m.initial}</T>
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T s={15} w={700}>{m.who}</T>
                <T s={13} c={colors.ink2}>{m.when}</T>
              </View>
              <T s={14} w={m.unread ? 700 : 400} c={m.unread ? colors.ink : colors.ink2} lines={1}>{m.text}</T>
              <T s={13} c={colors.ink2}>{m.sub}</T>
            </View>
          </Tap>
        ))}
      </View>
      <T s={13} c={colors.ink2} align="center" style={{ marginTop: 16 }} onPress={() => openSite('/my-bookings')}>
        Sample messages · <T s={13} w={700} c={colors.green} u>Open your bookings</T>
      </T>
    </Page>
  );
}
