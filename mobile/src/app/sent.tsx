import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { CheckDraw, haptic, Sparks, staggerDelay } from '@/anim';
import { span, stage, useBookings, useHomeMap } from '@/bookings';
import { Icon, type IconName } from '@/icon';
import { colors } from '@/theme';
import { Btn, Glass, Loading, Page, Pill, Solid, T, useEdges } from '@/ui';

// After a booking request or a payment: what happens next, in the website's steps.
export default function Sent() {
  const { id, paid } = useLocalSearchParams<{ id: string; paid?: string }>();
  const e = useEdges();
  const { list } = useBookings();
  const homes = useHomeMap();
  const b = list?.find((x) => x.id === id);
  const still = useReducedMotion();
  const ready = !!b;
  useEffect(() => {
    if (ready) haptic.success();
  }, [ready]);
  const enter = (i: number) => (still ? undefined : FadeInDown.delay(staggerDelay(i, 420)).springify().damping(18));
  if (!b) return <Page><Loading /></Page>;
  const h = homes[b.property_id];
  const host = h?.host?.name?.split(' ')[0] || 'Your host';
  const isPaid = !!paid || !!b.payment_utr;
  const step = (bg: string, icon: IconName, title: string, sub: string, dim?: boolean, i = 0) => (
    <Animated.View entering={enter(i + 4)} key={title} style={{ flexDirection: 'row', gap: 12, paddingBottom: 14 }}>
      <View style={{ width: 32, height: 32, borderRadius: 11, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={16} color={bg === colors.green ? '#fff' : colors.ink} width={2.2} />
      </View>
      <View style={{ flex: 1 }}>
        <T s={15} w={700} c={dim ? colors.ink2 : colors.ink}>{title}</T>
        <T s={13} c={colors.ink2}>{sub}</T>
      </View>
    </Animated.View>
  );
  return (
    <View style={{ flex: 1 }}>
      <Page bottom={120}>
        <Glass style={{ marginTop: 16, paddingVertical: 28, paddingHorizontal: 22, borderRadius: 34, alignItems: 'center' }}>
          <View style={{ width: 84, height: 84, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Done">
            <CheckDraw size={84} color={colors.green} />
            <Sparks />
          </View>
          <Animated.View entering={enter(0)}>
            <T s={28} w={800} ls={-0.6} align="center" style={{ marginTop: 16 }}>{isPaid ? 'Payment sent!' : 'Request sent!'}</T>
          </Animated.View>
          <Animated.View entering={enter(1)}>
            <T s={15} lh={22} c={colors.ink2} align="center" style={{ marginTop: 6 }}>
              {isPaid ? `${host} is checking your payment and will confirm your stay.` : `Your dates are held. ${host} usually replies within an hour.`}
            </T>
          </Animated.View>
          <Animated.View entering={enter(2)} style={{ marginTop: 12 }}>
            <Pill label={`${h?.name || 'Stay'} · ${span(b.check_in, b.check_out)}`} />
          </Animated.View>
          <Animated.View entering={enter(3)} style={{ marginTop: 8 }}>
            <T s={13} w={700} c={colors.ink2}>Booking ID {b.id}</T>
          </Animated.View>
        </Glass>
        <Solid style={{ marginTop: 12, paddingTop: 18, paddingHorizontal: 18, paddingBottom: 6, borderRadius: 28 }}>
          {isPaid ? (
            <>
              {step(colors.green, 'check', 'Booked and paid', `${host} got a notification`, false, 0)}
              {step(colors.amber, 'card', `${host} checks the payment`, 'You’ll get an email and an update in Trips', false, 1)}
              {step(colors.fill, 'home', 'Confirmed', 'Address and check-in details come with it', true, 2)}
            </>
          ) : (
            <>
              {step(colors.green, 'check', 'Request sent', `${host} got a notification`, false, 0)}
              {step(colors.amber, 'chat', `${host} reviews it`, 'We’ll tell you the moment they reply', false, 1)}
              {step(colors.fill, 'card', 'Pay and you’re in', 'UPI, only after they say yes', true, 2)}
            </>
          )}
        </Solid>
        <T s={13} c={colors.ink2} align="center" style={{ marginTop: 10 }}>Status now: {stage(b).label}</T>
      </Page>
      <View style={{ position: 'absolute', left: 16, right: 16, bottom: e.bottom, flexDirection: 'row', gap: 10 }}>
        <Btn label={`Message ${host}`} kind="solid" h={58} s={16} style={{ flex: 1, paddingHorizontal: 8 }} onPress={() => router.push({ pathname: '/chat', params: { id: b.id } })} />
        <Btn label="View trip" h={58} s={16} style={{ flex: 1, paddingHorizontal: 8 }} onPress={() => router.dismissTo('/(tabs)/trips')} />
      </View>
    </View>
  );
}
