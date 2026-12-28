import { router } from 'expo-router';
import { View } from 'react-native';
import { Icon, type IconName } from '@/icon';
import { colors, solid } from '@/theme';
import { Page, T, Tag, Tap, TopBar } from '@/ui';

const ITEMS: { icon: IconName; title: string; when: string; text: string; go: '/pay' | '/trip' | '/review' | '/(tabs)'; fresh?: boolean }[] = [
  { icon: 'check', title: 'Harsh accepted your request', when: '2m', text: 'Pay by 26 Dec, 6 PM to confirm Casa Visava.', go: '/pay', fresh: true },
  { icon: 'card', title: 'Payment received', when: 'Oct', text: 'Iraya HomeStays is confirmed. See you on 26 Oct!', go: '/trip' },
  { icon: 'star', title: 'How was The Palm House?', when: 'Nov', text: 'Rate your stay and help other guests.', go: '/review' },
  { icon: 'award', title: '20% off your first booking', when: 'Nov', text: 'Code FIRST20 is already applied at checkout.', go: '/(tabs)' },
];

export default function Alerts() {
  return (
    <Page>
      <TopBar title="Notifications" right={<Tag label="1 new" />} />
      <View style={{ gap: 8, marginTop: 16 }}>
        {ITEMS.map((n) => (
          <Tap key={n.title} label={n.title} onPress={() => router.push(n.go)} style={[solid, { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 26 }]}>
            <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: n.fresh ? colors.amber : colors.fill, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={n.icon} size={20} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <T s={15} w={700} style={{ flex: 1 }}>{n.title}</T>
                <T s={13} c={colors.ink2}>{n.when}</T>
              </View>
              <T s={14} c={colors.ink2}>{n.text}</T>
            </View>
          </Tap>
        ))}
      </View>
    </Page>
  );
}
