import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { View } from 'react-native';
import { openSite } from '@/api';
import { Icon } from '@/icon';
import { SAMPLE } from '@/sample';
import { colors, solid } from '@/theme';
import { Btn, IconBtn, Round, T, Tag, useEdges } from '@/ui';

export default function TripDetail() {
  const e = useEdges();
  const t = SAMPLE.trip;
  const box = (k: string, big: string, sub: string) => (
    <View style={[solid, { flex: 1, padding: 14, borderRadius: 22 }]}>
      <T s={13} c={colors.ink2}>{k}</T>
      <T s={17} w={700}>{big}</T>
      <T s={13} c={colors.ink2}>{sub}</T>
    </View>
  );
  const maps = () => Linking.openURL('https://maps.google.com/?q=' + encodeURIComponent(t.address + ', Pune'));
  return (
    <View style={{ flex: 1, backgroundColor: '#efe6cf' }}>
      <View style={{ height: 270 }}>
        <Image alt="" source={t.photo} style={{ width: '100%', height: '100%' }} contentFit="cover" accessibilityLabel={t.home} />
        <View style={{ position: 'absolute', top: e.top, left: 16 }}>
          <IconBtn icon="back" label="Back" kind="glass" size={46} r={23} onPress={() => router.back()} />
        </View>
      </View>
      <LinearGradient colors={['#f4f6f5', '#efe6cf']} style={{ position: 'absolute', left: 0, right: 0, top: 240, bottom: 0, paddingTop: 22, paddingHorizontal: 16, borderTopLeftRadius: 30, borderTopRightRadius: 30 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Tag label="Confirmed" kind="green" />
          <T s={13} c={colors.ink2}>{t.ref}</T>
        </View>
        <T s={26} w={800} style={{ marginTop: 10 }}>{t.home}</T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          {box('Check-in', t.checkIn, 'From 12:00 PM')}
          {box('Check-out', t.checkOut, 'By 10:00 AM')}
        </View>
        <View style={[solid, { marginTop: 10, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 22, flexDirection: 'row', gap: 12 }]}>
          <Icon name="pin" size={22} />
          <View style={{ flex: 1 }}>
            <T s={15} w={700}>{t.address}</T>
            <T s={13} c={colors.ink2} onPress={maps}>Shown after payment · Open in Maps</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
          <Round icon="chat" label="Chat" onPress={() => router.push('/chat')} />
          <Round icon="list" label="Receipt" onPress={() => openSite('/my-bookings')} />
          <Round icon="pin" label="Directions" onPress={maps} />
        </View>
        <View style={{ marginTop: 10, gap: 8 }}>
          <Btn label="Rate your stay" kind="solid" s={16} icon="star" onPress={() => router.push('/review')} />
          <Btn label="Cancel booking" kind="danger" s={16} onPress={() => openSite('/my-bookings')} />
        </View>
        <T s={13} c={colors.ink2} align="center" style={{ marginTop: 8, marginHorizontal: 6 }}>Free cancellation until Sat, 26 Dec, 12 PM. Full refund to your UPI.</T>
      </LinearGradient>
    </View>
  );
}
