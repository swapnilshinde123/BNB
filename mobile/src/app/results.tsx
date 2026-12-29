import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, ScrollView, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeInDown, FadeOut, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, ZoomIn } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { getHomes, img, money, type Home } from '@/api';
import { favourite, matches, ratingText } from '@/filter';
import { Icon } from '@/icon';
import { ListingCard } from '@/motion';
import { colors, glass } from '@/theme';
import { nights, range, useSearch } from '@/trip';
import { Empty, IconBtn, Loading, T, Tag, useEdges } from '@/ui';

// A stable spot for each home on the drawn map, from its id.
function spot(id: string) {
  let n = 0;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return { x: 0.1 + ((n % 1000) / 1000) * 0.66, y: 0.16 + (((n >> 10) % 1000) / 1000) * 0.26 };
}
const spring = { damping: 22, stiffness: 210, mass: 0.9 };

// Search results like the design video: price pins on a map and a sheet of homes that you drag up
// into a full list or down to see the map. Tapping a pin brings that home to the front.
export default function Results() {
  const e = useEdges();
  const still = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const s = useSearch();
  const n = nights(s.checkIn, s.checkOut);
  const [homes, setHomes] = useState<Home[] | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => {
    getHomes()
      .then(setHomes)
      .catch(() => setHomes([]));
  }, []);
  const list = useMemo(() => (homes ? matches(homes, s) : []), [homes, s]);
  const picked = list.find((h) => h.id === sel);

  const FULL = e.top + 74;
  const HALF = Math.round(height * 0.46);
  const PEEK = height - (e.bottom + 92);
  const y = useSharedValue(HALF);
  const start = useSharedValue(HALF);
  const to = (v: number) => {
    'worklet';
    y.set(still ? v : withSpring(v, spring));
  };
  const pan = usePanGesture({
    activeOffsetY: [-6, 6],
    onBegin: () => {
      'worklet';
      start.set(y.value);
    },
    onUpdate: (ev) => {
      'worklet';
      y.set(Math.min(PEEK + 30, Math.max(FULL - 30, start.value + ev.translationY)));
    },
    onDeactivate: (ev) => {
      'worklet';
      const v = y.value + ev.velocityY * 0.18;
      const pts = [FULL, HALF, PEEK];
      let best = pts[0];
      for (const p of pts) if (Math.abs(p - v) < Math.abs(best - v)) best = p;
      to(best);
    },
  });
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const mapPill = useAnimatedStyle(() => ({ display: y.value < FULL + 60 ? 'flex' : 'none', opacity: interpolate(y.value, [FULL, FULL + 80], [1, 0], 'clamp'), transform: [{ translateY: interpolate(y.value, [FULL, FULL + 80], [0, 30], 'clamp') }] }));
  const mapFade = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [FULL, HALF], [0.35, 1], 'clamp') }));

  const pick = (id: string) => {
    setSel(id === sel ? null : id);
    to(PEEK);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.map }}>
      <Animated.View style={[StyleSheet.absoluteFill, mapFade]}>
        <Svg width={width} height={height} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice">
          <Rect width={390} height={844} fill={colors.map} />
          <Path d="M0 120 C 90 160 140 90 230 140 S 360 210 400 170" stroke="#cfe0ec" strokeWidth={30} fill="none" />
          <Path d="M250 260 h120 v90 h-120z M30 300 h90 v70 h-90z" fill="#d6e6cf" />
          <Path d="M40 0 L120 844 M0 420 L390 330 M250 0 L330 844 M0 250 L390 240" stroke="#fff" strokeWidth={9} fill="none" />
          <Path d="M0 560 L390 640" stroke="#f3e2b5" strokeWidth={12} />
        </Svg>
        <Pressable accessibilityLabel="Map" style={StyleSheet.absoluteFill} onPress={() => setSel(null)} />
        {list.map((h, i) => {
          const p = spot(h.id);
          const on = h.id === sel;
          return (
            <Animated.View key={h.id} entering={still ? undefined : ZoomIn.delay(150 + i * 60).springify().damping(12)} style={{ position: 'absolute', left: p.x * width, top: p.y * height + e.top, zIndex: on ? 3 : 1 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${h.name}, ${money(n ? h.price * n : h.price)}`}
                onPress={() => pick(h.id)}
                style={{ paddingVertical: on ? 9 : 7, paddingHorizontal: on ? 14 : 12, borderRadius: 18, backgroundColor: on ? colors.green : '#fff', boxShadow: '0px 4px 12px rgba(0,0,0,0.18)', transform: [{ scale: on ? 1.12 : 1 }] }}
              >
                <T s={13} w={800} c={on ? '#fff' : colors.ink}>{money(n ? h.price * n : h.price)}</T>
              </Pressable>
            </Animated.View>
          );
        })}
      </Animated.View>

      <Animated.View entering={still ? undefined : FadeInDown.springify().damping(18)} style={[glass, { position: 'absolute', left: 16, right: 16, top: e.top - 8, zIndex: 5, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 6, borderRadius: 30, backgroundColor: 'rgba(255,255,255,0.9)' }]}>
        <IconBtn icon="back" label="Back" size={46} r={23} onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} />
        <Pressable accessibilityRole="button" accessibilityLabel="Change search" onPress={() => router.push('/search')} style={{ flex: 1, alignItems: 'center' }}>
          <T s={15} w={800} lines={1}>Homes in {s.area || 'Pune'}</T>
          <T s={13} c={colors.ink2} lines={1}>{[s.checkIn ? range(s.checkIn, s.checkOut) : 'Any week', `${s.guests} ${s.guests === 1 ? 'guest' : 'guests'}`].join(' · ')}</T>
        </Pressable>
        <IconBtn icon="filter" label="Filters" size={46} r={23} onPress={() => router.push('/filters')} />
      </Animated.View>

      {picked ? (
        <Animated.View key={picked.id} entering={still ? undefined : FadeInDown.springify().damping(16)} exiting={still ? undefined : FadeOut.duration(150)} style={{ position: 'absolute', left: 16, right: 16, bottom: e.bottom + 104, zIndex: 4 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={picked.name} onPress={() => router.push(`/home/${picked.id}`)} style={[glass, { flexDirection: 'row', gap: 12, padding: 10, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.94)' }]}>
            <Image alt="" source={img(picked.image, 400)} style={{ width: 104, height: 92, borderRadius: 18 }} contentFit="cover" />
            <View style={{ flex: 1, justifyContent: 'center', gap: 2 }}>
              {favourite(picked) ? <Tag label={favourite(picked)} /> : null}
              <T s={16} w={700} lines={1} style={{ marginTop: 4 }}>{picked.name}</T>
              <T s={13} c={colors.ink2}>{picked.area} · {ratingText(picked)}</T>
              <T s={15} w={800}>
                {money(n ? picked.price * n : picked.price)} <T s={13} w={500} c={colors.ink2}>{n ? `for ${n} ${n === 1 ? 'night' : 'nights'}` : 'night'}</T>
              </T>
            </View>
          </Pressable>
        </Animated.View>
      ) : null}

      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height, zIndex: 3, borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: '#fbfaf7', boxShadow: '0px -8px 30px rgba(40,60,70,0.14)' }, sheet]}>
        <GestureDetector gesture={pan}>
          <View accessibilityRole="adjustable" accessibilityLabel="Drag to see more homes or the map" accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(ev) => to(ev.nativeEvent.actionName === 'increment' ? FULL : PEEK)} style={{ paddingTop: 10, paddingBottom: 14, alignItems: 'center' }}>
            <View style={{ width: 42, height: 5, borderRadius: 3, backgroundColor: 'rgba(29,33,31,0.22)' }} />
            <T s={15} w={800} style={{ marginTop: 12 }}>{homes ? `${list.length} ${list.length === 1 ? 'home' : 'homes'}${s.area ? ' in ' + s.area : ''}` : 'Finding homes…'}</T>
            <T s={12.5} c={colors.ink2}>{n ? `Total for ${n} ${n === 1 ? 'night' : 'nights'}, before GST` : 'Prices per night, before GST'}</T>
          </View>
        </GestureDetector>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: FULL + e.bottom + 40 }} showsVerticalScrollIndicator={false}>
          {!homes ? <Loading /> : null}
          {homes && !list.length ? <Empty title="No homes match" text="Try other dates, fewer filters or another area." action="Change search" onPress={() => router.push('/search')} /> : null}
          {list.map((h, i) => (
            <Animated.View key={h.id} entering={still ? undefined : FadeInDown.delay(80 + i * 70).springify().damping(18)}>
              <ListingCard h={h} n={n} width={width - 32} />
            </Animated.View>
          ))}
        </ScrollView>
      </Animated.View>

      <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', alignSelf: 'center', bottom: e.bottom + 8, zIndex: 6 }, mapPill]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Show map" onPress={() => to(PEEK)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 20, borderRadius: 23, backgroundColor: colors.ink, boxShadow: '0px 8px 20px rgba(0,0,0,0.22)' }}>
          <T s={15} w={700} c="#fff">Map</T>
          <Icon name="map" size={18} color="#fff" />
        </Pressable>
      </Animated.View>
    </View>
  );
}
