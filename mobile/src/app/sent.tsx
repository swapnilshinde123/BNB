import { router } from 'expo-router';
import { View } from 'react-native';
import { Icon, type IconName } from '@/icon';
import { SAMPLE } from '@/sample';
import { colors } from '@/theme';
import { Btn, Glass, Page, Pill, Solid, T, useEdges } from '@/ui';

export default function Sent() {
  const e = useEdges();
  const h = SAMPLE.trip.host;
  const step = (bg: string, icon: IconName | null, title: string, sub: string, dim?: boolean) => (
    <View key={title} style={{ flexDirection: 'row', gap: 12, paddingBottom: 14 }}>
      <View style={{ width: 32, height: 32, borderRadius: 11, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        {icon ? <Icon name={icon} size={16} color={bg === colors.green ? '#fff' : colors.ink} width={2.2} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <T s={15} w={700} c={dim ? colors.ink2 : colors.ink}>{title}</T>
        <T s={13} c={colors.ink2}>{sub}</T>
      </View>
    </View>
  );
  return (
    <View style={{ flex: 1 }}>
      <Page bottom={120}>
        <Glass style={{ marginTop: 16, paddingVertical: 28, paddingHorizontal: 22, borderRadius: 34, alignItems: 'center' }}>
          <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="check" size={34} color="#fff" width={2.4} />
          </View>
          <T s={28} w={800} ls={-0.6} style={{ marginTop: 16 }}>Request sent!</T>
          <T s={15} lh={22} c={colors.ink2} align="center" style={{ marginTop: 6 }}>Your dates are held. {h} usually replies within an hour.</T>
          <View style={{ marginTop: 12 }}>
            <Pill label={`Ref ${SAMPLE.trip.ref}`} />
          </View>
        </Glass>
        <Solid style={{ marginTop: 12, paddingTop: 18, paddingHorizontal: 18, paddingBottom: 6, borderRadius: 28 }}>
          {step(colors.green, 'check', 'Request sent', `${h} got a notification`)}
          {step(colors.amber, 'chat', `${h} reviews it`, 'We’ll notify you the moment he replies')}
          {step(colors.fill, 'card', 'Pay and you’re in', 'UPI or card, only after he says yes', true)}
        </Solid>
      </Page>
      <View style={{ position: 'absolute', left: 16, right: 16, bottom: e.bottom, flexDirection: 'row', gap: 10 }}>
        <Btn label={`Message ${h}`} kind="solid" h={58} s={16} style={{ flex: 1, paddingHorizontal: 8 }} onPress={() => router.push('/chat')} />
        <Btn label="View trip" h={58} s={16} style={{ flex: 1, paddingHorizontal: 8 }} onPress={() => router.dismissTo('/(tabs)/trips')} />
      </View>
    </View>
  );
}
