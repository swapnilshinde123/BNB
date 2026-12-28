import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { wordmark } from '@/assets';
import { welcomed } from '@/saved';
import { colors, font } from '@/theme';
import { Screen } from '@/ui';

// Splash: a warm sun rises behind the Gomzo logo, two soft rings spread from it like a doorway glow,
// then the words arrive. With Reduce Motion on, everything is simply shown in place.
const ease = Easing.bezier(0.22, 1, 0.36, 1);

function Ring({ p, delay }: { p: SharedValue<number>; delay: number }) {
  const s = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (p.value - delay) / (1 - delay)));
    return { opacity: interpolate(t, [0, 0.15, 1], [0, 0.55, 0]), transform: [{ scale: interpolate(t, [0, 1], [0.4, 2.4]) }] };
  });
  return <Animated.View pointerEvents="none" style={[styles.ring, s]} />;
}

function Dot({ i, wave }: { i: number; wave: SharedValue<number> }) {
  const s = useAnimatedStyle(() => {
    const t = (wave.value + (2 - i) / 3) % 1;
    const up = Math.sin(t * Math.PI * 2);
    return { opacity: 0.35 + 0.65 * Math.max(0, up), transform: [{ translateY: -4 * Math.max(0, up) }] };
  });
  return <Animated.View style={[styles.dot, s]} />;
}

export default function Splash() {
  const still = useReducedMotion();
  const sun = useSharedValue(still ? 1 : 0);
  const logo = useSharedValue(still ? 1 : 0);
  const rings = useSharedValue(still ? 0 : 0);
  const words = useSharedValue(still ? 1 : 0);
  const wave = useSharedValue(0);

  const go = () => welcomed().then((seen) => router.replace(seen ? '/(tabs)' : '/welcome'));

  useEffect(() => {
    if (!still) {
      sun.set(withTiming(1, { duration: 1100, easing: ease }));
      logo.set(withDelay(250, withSpring(1, { damping: 14, stiffness: 120, mass: 0.9 })));
      rings.set(withDelay(500, withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) })));
      words.set(withDelay(750, withTiming(1, { duration: 650, easing: ease })));
      wave.set(withRepeat(withSequence(withTiming(1, { duration: 900, easing: Easing.linear }), withTiming(0, { duration: 0 })), -1));
    }
    const t = setTimeout(go, still ? 1200 : 2300);
    return () => clearTimeout(t);
    // Runs once on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const glow = useAnimatedStyle(() => ({
    opacity: interpolate(sun.value, [0, 1], [0, 1]),
    transform: [{ translateY: interpolate(sun.value, [0, 1], [140, 0]) }, { scale: interpolate(sun.value, [0, 1], [0.5, 1]) }],
  }));
  const mark = useAnimatedStyle(() => ({
    opacity: interpolate(logo.value, [0, 0.4, 1], [0, 1, 1]),
    transform: [{ translateY: interpolate(logo.value, [0, 1], [22, 0]) }, { scale: interpolate(logo.value, [0, 1], [0.82, 1]) }],
  }));
  const line1 = useAnimatedStyle(() => ({ opacity: words.value, transform: [{ translateY: interpolate(words.value, [0, 1], [12, 0]) }] }));
  const line2 = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (words.value - 0.35) / 0.65));
    return { opacity: t, transform: [{ translateY: interpolate(t, [0, 1], [10, 0]) }] };
  });

  return (
    <Screen>
      <Pressable accessibilityLabel="Gomzo, loading" onPress={go} style={styles.center}>
        <View style={styles.stage}>
          <Animated.View pointerEvents="none" style={[styles.sun, glow]} />
          <Ring p={rings} delay={0} />
          <Ring p={rings} delay={0.3} />
          <Animated.Image source={wordmark} style={[styles.logo, mark]} resizeMode="contain" accessibilityIgnoresInvertColors />
        </View>
        <Animated.Text style={[styles.title, line1]}>A little escape.</Animated.Text>
        <Animated.Text style={[styles.sub, line2]}>A lot like home.</Animated.Text>
      </Pressable>
      <View style={styles.dots}>
        {[0, 1, 2].map((i) => (still ? <View key={i} style={[styles.dot, { opacity: 1 - i * 0.3 }]} /> : <Dot key={i} i={i} wave={wave} />))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stage: { width: 260, height: 160, alignItems: 'center', justifyContent: 'center' },
  sun: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(245,199,94,0.35)',
    boxShadow: '0px 0px 90px 60px rgba(245,199,94,0.45)',
  },
  ring: { position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 1.5, borderColor: 'rgba(221,100,63,0.55)' },
  logo: { width: 200, height: 52 },
  title: { marginTop: 18, fontFamily: font[700], fontSize: 21, lineHeight: 27, letterSpacing: -0.3, color: colors.ink },
  sub: { marginTop: 4, fontFamily: font[400], fontSize: 17, lineHeight: 22, color: colors.ink2 },
  dots: { position: 'absolute', left: 0, right: 0, bottom: 64, flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green },
});
