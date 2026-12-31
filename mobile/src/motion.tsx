import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { img, money, type Home } from '@/api';
import { favourite } from '@/filter';
import { Icon } from '@/icon';
import { useSaved } from '@/saved';
import { colors, glass } from '@/theme';
import { monthName, parse, ymd } from '@/trip';
import { T, Tag } from '@/ui';
import { haptic, LiquidHeart, M, photoMorph, photoTag } from '@/anim';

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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={on ? 'Remove from saved' : 'Save'}
      accessibilityState={{ selected: on }}
      onPress={() => {
        haptic.tap();
        toggle(id);
      }}
      hitSlop={8}
      style={{ position: 'absolute', top: 10, right: 10, width: size, height: size, borderRadius: size / 2, backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center' }}
    >
      <LiquidHeart on={on} size={size * 0.52} />
    </Pressable>
  );
}

/** Small card for the horizontal rows on Explore. */
export const MiniCard = memo(function MiniCard({ h, n, from = 'row' }: { h: Home; n: number; from?: string }) {
  const tag = favourite(h);
  return (
    <PressScale label={h.name} onPress={() => router.push({ pathname: '/home/[id]', params: { id: h.id, from } })} style={{ width: 168 }}>
      <Animated.View sharedTransitionTag={photoTag(from, h.id)} sharedTransitionStyle={photoMorph} style={{ height: 126, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.fill }}>
        <Image alt={h.name} source={img(h.image, 500)} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={200} />
        {tag ? (
          <View style={{ position: 'absolute', top: 10, left: 10 }}>
            <Tag label={tag} kind="white" />
          </View>
        ) : null}
        <Heart id={h.id} size={32} />
      </Animated.View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 6, marginTop: 8, marginHorizontal: 2 }}>
        <T s={14} w={700} lines={1} style={{ flex: 1 }}>{h.name}</T>
        {Number(h.rating) > 0 ? <T s={13} w={600}>★ {h.rating}</T> : null}
      </View>
      <T s={13} c={colors.ink2} style={{ marginHorizontal: 2 }} lines={1}>
        {n ? `${money(h.price * n)} for ${n} ${n === 1 ? 'night' : 'nights'}` : `${money(h.price)} night`} · {h.area}
      </T>
    </PressScale>
  );
});

/** Big listing card with a swipeable photo strip and page dots, for the results sheet. */
export const ListingCard = memo(function ListingCard({ h, n, width }: { h: Home; n: number; width: number }) {
  const [page, setPage] = useState(0);
  const photos = useMemo(() => [h.image, ...(h.photos || [])].filter((p, i, a) => p && a.indexOf(p) === i).slice(0, 6), [h]);
  const tag = favourite(h);
  return (
    <View style={{ marginBottom: 24 }}>
      <Animated.View sharedTransitionTag={photoTag('list', h.id)} sharedTransitionStyle={photoMorph} style={{ height: width * 0.75, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.fill }}>
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}>
          {photos.map((p, i) => (
            <Pressable key={i} accessibilityLabel={`${h.name}, photo ${i + 1} of ${photos.length}`} onPress={() => router.push({ pathname: '/home/[id]', params: { id: h.id, from: 'list' } })}>
              <Image alt="" source={img(p, 1000)} style={{ width, height: width * 0.75 }} contentFit="cover" transition={200} />
            </Pressable>
          ))}
        </ScrollView>
        {tag ? (
          <View style={{ position: 'absolute', top: 12, left: 12 }}>
            <Tag label={tag} kind="white" />
          </View>
        ) : null}
        <Heart id={h.id} />
        <View pointerEvents="none" style={[glass, { position: 'absolute', left: 12, bottom: 12, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.92)' }]}>
          <T s={14.5} w={800}>
            {money(n ? h.price * n : h.price)}
            <T s={12.5} w={500} c={colors.ink2}>{n ? ` · ${n} ${n === 1 ? 'night' : 'nights'}` : ' / night'}</T>
          </T>
        </View>
        {photos.length > 1 ? (
          <View style={{ position: 'absolute', bottom: 22, right: 14, flexDirection: 'row', gap: 4 }} pointerEvents="none">
            {photos.map((_, i) => (
              <View key={i} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: i === page ? '#fff' : 'rgba(255,255,255,0.55)' }} />
            ))}
          </View>
        ) : null}
      </Animated.View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${h.name}`} onPress={() => router.push({ pathname: '/home/[id]', params: { id: h.id, from: 'list' } })} style={{ marginTop: 10, marginHorizontal: 2 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <T s={16} w={700} lines={1} style={{ flex: 1 }}>{h.name}</T>
          <T s={14} w={600}>{Number(h.rating) > 0 ? `★ ${h.rating}` : '★ New'}</T>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
          <Icon name="pin" size={13} color={colors.ink2} />
          <T s={14} c={colors.ink2} lines={1} style={{ flex: 1 }}>{[h.area, h.type || 'Entire home', `${h.beds || 1} bedroom`].filter(Boolean).join(' · ')}</T>
        </View>
      </Pressable>
    </View>
  );
});

/** − count + stepper, used in Who. */
export function Stepper({ value, min = 0, max = 16, onChange, label }: { value: number; min?: number; max?: number; onChange: (v: number) => void; label: string }) {
  const btn = (d: -1 | 1) => {
    const off = d < 0 ? value <= min : value >= max;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={(d < 0 ? 'Fewer ' : 'More ') + label}
        disabled={off}
        onPress={() => {
          haptic.tick();
          onChange(value + d);
        }}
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
    haptic.tick();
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
                    }}
                  >
                    {band ? <Fill key={`${a}-${b}`} d={d} a={a!} b={b!} /> : null}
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

/** The tinted band behind a chosen date range; it sweeps in from check-in towards checkout. */
export function Fill({ d, a, b }: { d: string; a: string; b: string }) {
  const still = useReducedMotion();
  const i = Math.round((parse(d).getTime() - parse(a).getTime()) / 864e5);
  return (
    <Animated.View
      entering={still ? undefined : FadeIn.delay(Math.min(i, 20) * 18).duration(M.micro)}
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        backgroundColor: 'rgba(36,76,61,0.12)',
        borderTopLeftRadius: d === a ? 21 : 0,
        borderBottomLeftRadius: d === a ? 21 : 0,
        borderTopRightRadius: d === b ? 21 : 0,
        borderBottomRightRadius: d === b ? 21 : 0,
      }}
    />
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

/** Area chips: a filled pill slides behind the chosen one. */
export function SlideChips<K extends string>({ tabs, value, onChange }: { tabs: { key: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  const still = useReducedMotion();
  const [box, setBox] = useState<Record<string, { x: number; w: number }>>({});
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  const cur = box[value];
  useEffect(() => {
    if (!cur) return;
    x.set(still ? cur.x : withSpring(cur.x, { damping: 22, stiffness: 260 }));
    w.set(still ? cur.w : withSpring(cur.w, { damping: 22, stiffness: 260 }));
  }, [cur, x, w, still]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }], width: w.value }));
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, borderRadius: 20, backgroundColor: colors.green }, pill]} />
        {tabs.map((t) => {
          const on = t.key === value;
          return (
            <Pressable
              key={t.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t.label}
              onPress={() => {
                if (!on) haptic.tick();
                onChange(t.key);
              }}
              onLayout={(e) => {
                const { x: lx, width } = e.nativeEvent.layout;
                setBox((m) => (m[t.key]?.x === lx && m[t.key]?.w === width ? m : { ...m, [t.key]: { x: lx, w: width } }));
              }}
              style={[{ height: 40, paddingHorizontal: 18, borderRadius: 20, justifyContent: 'center' }, on ? null : { borderWidth: 1, borderColor: colors.line, backgroundColor: 'rgba(255,255,255,0.6)' }]}
            >
              <T s={14} w={700} c={on ? '#fff' : colors.ink}>{t.label}</T>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

/** Equal segments in a track; a white thumb slides to the chosen one. */
export function Segment<K extends string>({ items, value, onChange, h = 44 }: { items: { key: K; label: string; sub?: string }[]; value: K; onChange: (k: K) => void; h?: number }) {
  const still = useReducedMotion();
  const [tw, setTw] = useState(0);
  const i = Math.max(0, items.findIndex((t) => t.key === value));
  const seg = tw ? (tw - 8) / items.length : 0;
  const x = useSharedValue(0);
  useEffect(() => {
    x.set(still ? i * seg : withSpring(i * seg, { damping: 20, stiffness: 230 }));
  }, [i, seg, x, still]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View onLayout={(e) => setTw(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', padding: 4, borderRadius: h / 2 + 4, backgroundColor: 'rgba(29,33,31,0.07)' }}>
      {seg ? <Animated.View style={[{ position: 'absolute', top: 4, left: 4, width: seg, height: h, borderRadius: h / 2, backgroundColor: '#fff', boxShadow: '0px 3px 10px rgba(0,0,0,0.10)' }, thumb]} /> : null}
      {items.map((t) => {
        const on = t.key === value;
        return (
          <Pressable key={t.key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.sub ? `${t.label}: ${t.sub}` : t.label} onPress={() => {
            if (!on) haptic.tick();
            onChange(t.key);
          }} style={{ flex: 1, height: h, alignItems: 'center', justifyContent: 'center' }}>
            <T s={t.sub ? 11.5 : 14} w={700} c={on ? (t.sub ? colors.green : colors.ink) : colors.ink2}>{t.label}</T>
            {t.sub ? <T s={13.5} w={on ? 800 : 600} c={on ? colors.ink : colors.ink2} lines={1}>{t.sub}</T> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
