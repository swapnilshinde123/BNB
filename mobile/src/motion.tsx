import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { img, money, type Home } from '@/api';
import { favourite } from '@/filter';
import { Icon } from '@/icon';
import { useSaved } from '@/saved';
import { colors, glass } from '@/theme';
import { monthName, parse, ymd } from '@/trip';
import { T, Tag } from '@/ui';

/** A pressable that dips slightly while held, like the cards in the design video. */
export function PressScale({ children, onPress, style, label, scale = 0.97 }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; label?: string; scale?: number }) {
  const still = useReducedMotion();
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onPressIn={() => !still && s.set(withSpring(scale, { damping: 18, stiffness: 320 }))} onPressOut={() => s.set(withSpring(1, { damping: 14, stiffness: 260 }))}>
      <Animated.View style={[style, a]}>{children}</Animated.View>
    </Pressable>
  );
}

function Heart({ id, size = 36 }: { id: string; size?: number }) {
  const { isSaved, toggle } = useSaved();
  const on = isSaved(id);
  const pop = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={on ? 'Remove from saved' : 'Save'}
      onPress={() => {
        pop.set(withSpring(1.25, { damping: 6, stiffness: 400 }, () => pop.set(withSpring(1))));
        toggle(id);
      }}
      hitSlop={8}
      style={{ position: 'absolute', top: 10, right: 10, width: size, height: size, borderRadius: size / 2, backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View style={a}>
        <Icon name="heart" size={size * 0.52} color={on ? '#d8452f' : colors.ink} fill={on ? '#d8452f' : 'none'} />
      </Animated.View>
    </Pressable>
  );
}

/** Small card for the horizontal rows on Explore. */
export function MiniCard({ h, n }: { h: Home; n: number }) {
  const tag = favourite(h);
  return (
    <PressScale label={h.name} onPress={() => router.push(`/home/${h.id}`)} style={{ width: 168 }}>
      <View style={{ height: 160, borderRadius: 22, overflow: 'hidden', backgroundColor: colors.fill }}>
        <Image alt={h.name} source={img(h.image, 500)} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={200} />
        {tag ? (
          <View style={{ position: 'absolute', top: 10, left: 10 }}>
            <Tag label={tag} kind="white" />
          </View>
        ) : null}
        <Heart id={h.id} size={32} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6, marginTop: 8, marginHorizontal: 2 }}>
        <T s={14} w={700} lines={1} style={{ flex: 1 }}>{h.name}</T>
        {Number(h.rating) > 0 ? <T s={13} w={600}>★ {h.rating}</T> : null}
      </View>
      <T s={13} c={colors.ink2} style={{ marginHorizontal: 2 }} lines={1}>
        {n ? `${money(h.price * n)} for ${n} ${n === 1 ? 'night' : 'nights'}` : `${money(h.price)} night`} · {h.area}
      </T>
    </PressScale>
  );
}

/** Big listing card with a swipeable photo strip and page dots, for the results sheet. */
export function ListingCard({ h, n, width }: { h: Home; n: number; width: number }) {
  const [page, setPage] = useState(0);
  const photos = useMemo(() => [h.image, ...(h.photos || [])].filter((p, i, a) => p && a.indexOf(p) === i).slice(0, 6), [h]);
  const tag = favourite(h);
  return (
    <View style={{ marginBottom: 22 }}>
      <View style={{ height: width * 0.72, borderRadius: 26, overflow: 'hidden', backgroundColor: colors.fill }}>
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
          {photos.map((p, i) => (
            <Pressable key={i} accessibilityLabel={`${h.name}, photo ${i + 1} of ${photos.length}`} onPress={() => router.push(`/home/${h.id}`)}>
              <Image alt="" source={img(p, 1000)} style={{ width, height: width * 0.72 }} contentFit="cover" transition={200} />
            </Pressable>
          ))}
        </ScrollView>
        {tag ? (
          <View style={{ position: 'absolute', top: 12, left: 12 }}>
            <Tag label={tag} kind="white" />
          </View>
        ) : null}
        <Heart id={h.id} />
        {photos.length > 1 ? (
          <View style={{ position: 'absolute', bottom: 10, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 5 }} pointerEvents="none">
            {photos.map((_, i) => (
              <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: i === page ? '#fff' : 'rgba(255,255,255,0.55)' }} />
            ))}
          </View>
        ) : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${h.name}`} onPress={() => router.push(`/home/${h.id}`)} style={{ marginTop: 10, marginHorizontal: 2 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <T s={16} w={700} lines={1} style={{ flex: 1 }}>{h.name}</T>
          <T s={14} w={600}>{Number(h.rating) > 0 ? `★ ${h.rating}` : '★ New'}</T>
        </View>
        <T s={14} c={colors.ink2} lines={1}>{[h.type || 'Entire home', h.area, `${h.beds || 1} bedroom`].filter(Boolean).join(' · ')}</T>
        <T s={15} style={{ marginTop: 2 }}>
          <T s={15} w={800}>{money(n ? h.price * n : h.price)}</T>
          <T s={14} c={colors.ink2}>{n ? ` for ${n} ${n === 1 ? 'night' : 'nights'}` : ' night'}</T>
        </T>
      </Pressable>
    </View>
  );
}

/** − count + stepper, used in Who. */
export function Stepper({ value, min = 0, max = 16, onChange, label }: { value: number; min?: number; max?: number; onChange: (v: number) => void; label: string }) {
  const btn = (d: -1 | 1) => {
    const off = d < 0 ? value <= min : value >= max;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={(d < 0 ? 'Fewer ' : 'More ') + label}
        disabled={off}
        onPress={() => onChange(value + d)}
        style={{ width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: off ? colors.line2 : 'rgba(29,33,31,0.35)', alignItems: 'center', justifyContent: 'center', opacity: off ? 0.45 : 1 }}
      >
        <T s={18} c={off ? colors.ink3 : colors.ink}>{d < 0 ? '−' : '+'}</T>
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {btn(-1)}
      <T s={16} w={700} align="center" style={{ minWidth: 20 }}>{value}</T>
      {btn(1)}
    </View>
  );
}

/** Range calendar showing several months one under another; taken nights are struck out. */
export function RangeCalendar({ a, b, onChange, months = 6, taken }: { a: string | null; b: string | null; onChange: (a: string | null, b: string | null) => void; months?: number; taken?: Set<string> }) {
  const today = ymd(new Date());
  const list = useMemo(() => {
    const n = new Date();
    return Array.from({ length: months }, (_, i) => new Date(n.getFullYear(), n.getMonth() + i, 1));
  }, [months]);
  const tap = (d: string) => {
    if (!a || b || d <= a) return onChange(d, null);
    for (let x = parse(a); ymd(x) < d; x.setDate(x.getDate() + 1)) if (taken?.has(ymd(x))) return onChange(d, null);
    onChange(a, d);
  };
  return (
    <View style={{ gap: 18 }}>
      <View style={{ flexDirection: 'row' }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <T key={i} s={12} w={600} c={colors.ink2} align="center" style={{ flex: 1 }}>{d}</T>
        ))}
      </View>
      {list.map((m) => {
        const first = (m.getDay() + 6) % 7;
        const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
        const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => ymd(new Date(m.getFullYear(), m.getMonth(), i + 1)))];
        return (
          <View key={m.toISOString()}>
            <T s={16} w={700} style={{ marginBottom: 8, marginLeft: 4 }}>{monthName(m)}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 }}>
              {cells.map((d, i) => {
                if (!d) return <View key={i} style={{ width: `${100 / 7}%`, height: 42 }} />;
                const off = d < today || !!taken?.has(d);
                const end = d === a || d === b;
                const band = !!a && !!b && d >= a && d <= b;
                return (
                  <Pressable
                    key={d}
                    disabled={off}
                    accessibilityLabel={parse(d).toDateString()}
                    accessibilityState={{ selected: end, disabled: off }}
                    onPress={() => tap(d)}
                    style={{
                      width: `${100 / 7}%`,
                      height: 42,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: band ? 'rgba(36,76,61,0.12)' : 'transparent',
                      borderTopLeftRadius: d === a ? 21 : 0,
                      borderBottomLeftRadius: d === a ? 21 : 0,
                      borderTopRightRadius: d === b ? 21 : 0,
                      borderBottomRightRadius: d === b ? 21 : 0,
                    }}
                  >
                    {end ? (
                      <Pop>
                        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' }}>
                          <T s={15} w={700} c="#fff">{parse(d).getDate()}</T>
                        </View>
                      </Pop>
                    ) : (
                      <T s={15} w={off ? 400 : 600} c={off ? colors.muted : colors.ink} strike={off && d >= today}>{parse(d).getDate()}</T>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Pops its child in with a small spring the first time it shows. */
export function Pop({ children }: { children: ReactNode }) {
  const still = useReducedMotion();
  const s = useSharedValue(still ? 1 : 0.6);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  useEffect(() => {
    if (!still) s.set(withSpring(1, { damping: 11, stiffness: 300 }));
  }, [still, s]);
  return <Animated.View style={a}>{children}</Animated.View>;
}

/** Tab strip with an underline that slides to the chosen tab. */
export function SlideTabs<K extends string>({ tabs, value, onChange }: { tabs: { key: K; label: string; icon: 'home' | 'pin' | 'star' | 'heart' }[]; value: K; onChange: (k: K) => void }) {
  const [box, setBox] = useState<Record<string, { x: number; w: number }>>({});
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  const cur = box[value];
  useEffect(() => {
    if (!cur) return;
    x.set(withTiming(cur.x, { duration: 260 }));
    w.set(withTiming(cur.w, { duration: 260 }));
  }, [cur, x, w]);
  const bar = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], width: w.value }));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }}>
      <View style={{ flexDirection: 'row', gap: 22 }}>
        {tabs.map((t) => {
          const on = t.key === value;
          return (
            <Pressable
              key={t.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t.label}
              onPress={() => onChange(t.key)}
              onLayout={(e) => {
                const { x: lx, width } = e.nativeEvent.layout;
                setBox((m) => (m[t.key]?.x === lx && m[t.key]?.w === width ? m : { ...m, [t.key]: { x: lx, w: width } }));
              }}
              style={{ alignItems: 'center', paddingTop: 4, paddingBottom: 10, gap: 4 }}
            >
              <View style={[{ width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, on ? { backgroundColor: colors.ink } : glass]}>
                <Icon name={t.icon} size={20} color={on ? '#fff' : colors.ink} />
              </View>
              <T s={13} w={on ? 700 : 500} c={on ? colors.ink : colors.ink2}>{t.label}</T>
            </Pressable>
          );
        })}
        <Animated.View style={[{ position: 'absolute', bottom: 0, height: 3, borderRadius: 2, backgroundColor: colors.ink }, bar]} />
      </View>
    </ScrollView>
  );
}

