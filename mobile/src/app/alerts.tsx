import { router } from 'expo-router';
import { View } from 'react-native';
import { useAuth } from '@/auth';
import { span, stage, useBookings, useHomeMap } from '@/bookings';
import { SignInCard } from '@/components';
import { Icon, type IconName } from '@/icon';
import { colors, solid } from '@/theme';
import { Empty, Page, T, Tag, Tap, TopBar } from '@/ui';
import { SkelRows } from '@/anim';

const ICON: Record<string, IconName> = { pending: 'trips', payment_pending: 'card', confirmed: 'check', rejected: 'close', cancelled: 'close' };

// Updates on the guest's bookings, newest first.
export default function Alerts() {
  const { ready, token } = useAuth();
  const { list } = useBookings();
  const homes = useHomeMap();
  const rows = [...(list || [])].sort((a, b) => String(b.updated_at || b.created_at).localeCompare(String(a.updated_at || a.created_at)));
  const due = rows.filter((b) => stage(b).action === 'pay').length;
  return (
    <Page>
      <TopBar title="Notifications" right={due ? <Tag label={`${due} new`} /> : undefined} />
      {ready && !token ? <SignInCard title="Booking updates" text="Sign in to see when your host replies and when it’s time to pay." /> : null}
      {token && list === null ? <SkelRows count={4} photo={40} /> : null}
      {token && list && !list.length ? <Empty title="Nothing yet" text="Updates about your bookings will show up here." /> : null}
      <View style={{ gap: 8, marginTop: 16 }}>
        {rows.map((b) => {
          const s = stage(b);
          const h = homes[b.property_id];
          return (
            <Tap key={b.id} label={s.label} onPress={() => router.push({ pathname: '/trip', params: { id: b.id } })} style={[solid, { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 26 }]}>
              <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: s.action === 'pay' ? colors.amber : colors.fill, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={ICON[b.status] || 'bell'} size={20} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                  <T s={15} w={700} style={{ flex: 1 }}>{s.label} · {h?.name || b.id}</T>
                  <T s={13} c={colors.ink2}>{span(b.check_in, b.check_out)}</T>
                </View>
                <T s={14} c={colors.ink2}>{s.note}</T>
              </View>
            </Tap>
          );
        })}
      </View>
    </Page>
  );
}
