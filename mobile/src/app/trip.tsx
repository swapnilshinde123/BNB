import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { img, money } from '@/api';
import { dayLong, stage, useBookings, useHomeMap } from '@/bookings';
import { Icon } from '@/icon';
import { colors, solid } from '@/theme';
import { Btn, IconBtn, Loading, Round, Screen, T, Tag, useEdges } from '@/ui';

// One booking, from the guest's own bookings on gomzo.co.
export default function TripDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const e = useEdges();
  const { list } = useBookings();
  const homes = useHomeMap();
  const b = list?.find((x) => x.id === id);
  if (!b)
    return (
      <Screen>
        <View style={{ paddingTop: e.top, paddingHorizontal: 16 }}>
          <IconBtn icon="back" label="Back" onPress={() => router.back()} />
          {list === null ? <Loading /> : <T s={16} c={colors.ink2} style={{ marginTop: 20 }}>This booking isn’t on your account.</T>}
        </View>
      </Screen>
    );
  const h = homes[b.property_id];
  const s = stage(b);
  const open = (title: string) => router.push({ pathname: '/book', params: { path: '/my-bookings', title } });
  const maps = () => Linking.openURL('https://maps.google.com/?q=' + encodeURIComponent(`${h?.area || ''}, Pune`));
  const live = ['pending', 'payment_pending', 'confirmed'].includes(b.status);
  const box = (k: string, big: string, sub: string) => (
    <View style={[solid, { flex: 1, padding: 14, borderRadius: 22 }]}>
      <T s={13} c={colors.ink2}>{k}</T>
      <T s={17} w={700}>{big}</T>
      <T s={13} c={colors.ink2}>{sub}</T>
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: '#efe6cf' }}>
      <View style={{ height: 270, backgroundColor: colors.fill }}>
        {h ? <Image alt={h.name} source={img(h.image, 1000)} style={{ width: '100%', height: '100%' }} contentFit="cover" /> : null}
        <View style={{ position: 'absolute', top: e.top, left: 16 }}>
          <IconBtn icon="back" label="Back" kind="glass" size={46} r={23} onPress={() => router.back()} />
        </View>
      </View>
      <LinearGradient colors={['#f4f6f5', '#efe6cf']} style={{ position: 'absolute', left: 0, right: 0, top: 240, bottom: 0, paddingTop: 22, paddingHorizontal: 16, borderTopLeftRadius: 30, borderTopRightRadius: 30 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Tag label={s.label} kind={s.kind} />
          <T s={13} c={colors.ink2}>{b.id}</T>
        </View>
        <T s={26} w={800} style={{ marginTop: 10 }}>{h?.name || 'Your stay'}</T>
        <T s={14} c={colors.ink2} style={{ marginTop: 2 }}>{s.note}</T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          {box('Check-in', dayLong(b.check_in), 'From 12:00 PM')}
          {box('Check-out', dayLong(b.check_out), 'By 10:00 AM')}
        </View>
        <View style={[solid, { marginTop: 10, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 22, flexDirection: 'row', gap: 12 }]}>
          <Icon name="pin" size={22} />
          <View style={{ flex: 1 }}>
            <T s={15} w={700}>{h?.area ? `${h.area}, Pune` : 'Pune'} · {money(b.total)}</T>
            <T s={13} c={colors.ink2}>Exact address is shared after confirmation · Open in Maps</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <Round icon="chat" label="Message host" onPress={() => router.push({ pathname: '/chat', params: { id: b.id } })} />
          <Round icon="list" label="Receipt and details" onPress={() => open('My bookings')} />
          <Round icon="pin" label="Directions" onPress={maps} />
        </View>
        <View style={{ marginTop: 10, gap: 8 }}>
          {s.action === 'pay' ? <Btn label={s.label === 'Finish payment' ? 'Finish payment' : `Pay ${money(b.total)}`} s={16} onPress={() => (b.gateway_session ? open('Payment') : router.push({ pathname: '/pay', params: { id: b.id } }))} /> : null}
          {live ? <Btn label="Cancel booking" kind="danger" s={16} onPress={() => open('Cancel booking')} /> : <Btn label="Book this home again" kind="solid" s={16} onPress={() => router.push(`/home/${b.property_id}`)} />}
        </View>
        {live ? <T s={13} c={colors.ink2} align="center" style={{ marginTop: 8, marginHorizontal: 6 }}>Free cancellation until 24 hours before check-in. Refunds go back the way you paid.</T> : null}
      </LinearGradient>
    </View>
  );
}
