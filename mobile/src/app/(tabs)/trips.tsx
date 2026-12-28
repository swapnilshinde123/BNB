import { Image } from 'expo-image';
import { router } from 'expo-router';
import { View } from 'react-native';
import { openSite } from '@/api';
import { SAMPLE } from '@/sample';
import { colors, solid } from '@/theme';
import { Bell, Glass, Page, Pill, Round, T, Tag, Tap } from '@/ui';

export default function Trips() {
  const t = SAMPLE.trip;
  return (
    <Page bottom={130}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T s={32} w={800} ls={-0.8}>Trips</T>
        <Bell />
      </View>
      <T s={13} c={colors.ink2} onPress={() => openSite('/my-bookings')}>
        Sample trip · <T s={13} w={700} c={colors.green} u>See your bookings</T>
      </T>
      <Glass style={{ marginTop: 12, padding: 22, borderRadius: 34 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Tag label="Waiting for host" />
          <T s={13} c={colors.ink2}>{t.ref}</T>
        </View>
        <T s={44} lh={50} w={700} ls={-1.5} style={{ marginTop: 14 }}>{t.dates}</T>
        <T s={15} c={colors.ink2}>{t.home} · {t.area} · {t.guests} guests</T>
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 16 }}>
          {[colors.green, colors.amber, colors.line, colors.line].map((c, i) => (
            <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: c }} />
          ))}
        </View>
        <T s={13} c={colors.ink2} style={{ marginTop: 6 }}>Sent · Host reviewing · Pay · Confirmed</T>
      </Glass>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <Round icon="chat" label="Chat" onPress={() => router.push('/chat')} />
        <Round icon="pin" label="Directions" onPress={() => router.push('/trip')} />
        <Round icon="list" label="Details" onPress={() => router.push('/trip')} />
      </View>
      <View style={{ alignItems: 'center', marginTop: 18, marginBottom: 10 }}>
        <Pill label="Where you’ve been" />
      </View>
      <View style={{ gap: 8 }}>
        {SAMPLE.past.map((p) => (
          <Tap key={p.home} label={p.home} onPress={() => router.push('/review')} style={[solid, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 24 }]}>
            <Image alt="" source={p.photo} style={{ width: 54, height: 54, borderRadius: 16 }} contentFit="cover" />
            <View style={{ flex: 1 }}>
              <T s={15} w={700}>{p.home}</T>
              <T s={13} c={colors.ink2}>{p.where}</T>
            </View>
            <T s={15} w={700}>{p.price}</T>
          </Tap>
        ))}
      </View>
    </Page>
  );
}
