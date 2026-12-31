import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeInLeft, FadeInRight, useReducedMotion } from 'react-native-reanimated';
import { getHomes, getTakenNights, type Home } from '@/api';
import { matches } from '@/filter';
import { colors, font, glass, solid } from '@/theme';
import { monthName, parse, setSearch, short, useSearch, ymd } from '@/trip';
import { Icon } from '@/icon';
import { Btn, Glass, IconBtn, Steps, T, Tag, Tap, useEdges } from '@/ui';
import { haptic, RollingPrice, Sheet, useSheetClose } from '@/anim';
import { Fill } from '@/motion';

// Search, step 2 of 3: when and who. With ?home=<id> it picks dates for that home and greys out taken nights.
export default function Dates() {
  return (
    <Sheet>
      <DatesBody />
    </Sheet>
  );
}

function DatesBody() {
  const close = useSheetClose();
  const still = useReducedMotion();
  const [dir, setDir] = useState(1);
  const p = useLocalSearchParams<{ home?: string }>();
  const e = useEdges();
  const s = useSearch();
  const today = ymd(new Date());
  const [month, setMonth] = useState(() => {
    const d = s.checkIn ? parse(s.checkIn) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [a, setA] = useState(s.checkIn);
  const [b, setB] = useState(s.checkOut);
  const [guests, setGuests] = useState(s.guests || 2);
  const [taken, setTaken] = useState<Set<string>>(new Set());
  const [homes, setHomes] = useState<Home[]>([]);
  useEffect(() => {
    if (p.home) getTakenNights(p.home).then(setTaken);
    getHomes().then(setHomes).catch(() => {});
  }, [p.home]);

  const cells = useMemo(() => {
    const first = (month.getDay() + 6) % 7;
    const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => ymd(new Date(month.getFullYear(), month.getMonth(), i + 1)))];
  }, [month]);

  const tap = (d: string) => {
    haptic.tick();
    if (!a || b || d <= a) {
      setA(d);
      setB(null);
      return;
    }
    // A stay can't run across a taken night.
    for (let x = parse(a); ymd(x) < d; x.setDate(x.getDate() + 1)) if (taken.has(ymd(x))) return setA(d);
    setB(d);
  };
  const count = matches(homes, { ...s, guests }).length;
  const home = p.home ? homes.find((h) => h.id === p.home) : undefined;
  const nightsOf = (x: string, y: string) => Math.round((parse(y).getTime() - parse(x).getTime()) / 864e5);
  const area = s.area ? `${s.area}, Pune` : 'Pune';
  const done = () => {
    setSearch({ checkIn: a, checkOut: b, guests });
    if (p.home) close();
    else router.dismissTo('/(tabs)');
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ paddingTop: 4, paddingHorizontal: 16, paddingBottom: 130 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T s={24} w={800} ls={-0.5} style={{ flex: 1 }}>{p.home ? 'Dates' : area}</T>
          <IconBtn icon="close" label="Close" size={44} r={22} iconSize={18} kind="grey" onPress={close} />
        </View>
        {p.home ? <View style={{ height: 8 }} /> : <Steps step={2} label="Step 2 of 3 · When and who" />}
        <Glass style={{ marginTop: 14, paddingVertical: 18, paddingHorizontal: 14, borderRadius: 32 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <T s={18} w={700} style={{ marginRight: 2 }}>{monthName(month)}</T>
              <Tap label="Previous month" onPress={() => {
                  haptic.tick();
                  setDir(-1);
                  setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1));
                }} style={{ width: 26, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="back" size={16} color={colors.ink2} width={2.2} />
              </Tap>
              <Tap label="Next month" onPress={() => {
                  haptic.tick();
                  setDir(1);
                  setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1));
                }} style={{ width: 26, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="chev" size={16} color={colors.ink2} width={2.2} />
              </Tap>
            </View>
            {a && b ? <Tag label={`${short(a)} → ${short(b)}`} /> : null}
          </View>
          <View style={{ flexDirection: 'row', marginTop: 12 }}>
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <T key={i} s={13} c={colors.ink2} align="center" style={{ flex: 1 }}>{d}</T>
            ))}
          </View>
          <Animated.View key={month.toISOString()} entering={still ? undefined : (dir > 0 ? FadeInRight : FadeInLeft).duration(280)} style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 4, marginTop: 4 }}>
            {cells.map((d, i) => {
              if (!d) return <View key={i} style={{ width: `${100 / 7}%`, height: 42 }} />;
              const off = d < today || taken.has(d);
              const end = d === a || d === b;
              const mid = a && b && d > a && d < b;
              const band = a && b && (mid || end);
              return (
                <Pressable
                  key={d}
                  disabled={off}
                  accessibilityLabel={d}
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
                    <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' }}>
                      <T s={15} w={700} c="#fff">{parse(d).getDate()}</T>
                    </View>
                  ) : (
                    <T s={15} w={off ? 400 : 700} c={off ? colors.muted : colors.ink} strike={off}>{parse(d).getDate()}</T>
                  )}
                </Pressable>
              );
            })}
          </Animated.View>
        </Glass>
        <View style={[solid, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingVertical: 14, paddingRight: 16, paddingLeft: 20, borderRadius: 28 }]}>
          <View>
            <T s={16} w={700}>Guests</T>
            <T s={13} c={colors.ink2}>Up to 3 in most homes</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, padding: 4, borderRadius: 26, backgroundColor: colors.fill2 }}>
            {[-1, 0, 1].map((n) =>
              n === 0 ? (
                <T key="n" s={18} w={700} align="center" style={{ minWidth: 26 }}>{guests}</T>
              ) : (
                <Pressable
                  key={n}
                  accessibilityLabel={n < 0 ? 'Fewer guests' : 'More guests'}
                  onPress={() => {
                    haptic.tick();
                    setGuests(Math.min(16, Math.max(1, guests + n)));
                  }}
                  style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}
                >
                  <T s={22} style={{ fontFamily: font[400] }}>{n < 0 ? '−' : '+'}</T>
                </Pressable>
              ),
            )}
          </View>
        </View>
      </ScrollView>
      <View style={[glass, { position: 'absolute', left: 16, right: 16, bottom: e.bottom - 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingRight: 10, paddingLeft: 22, borderRadius: 34 }]}>
        {home && a && b ? (
          <View>
            <RollingPrice value={home.price * nightsOf(a, b)} s={17} />
            <T s={12.5} c={colors.ink2}>{nightsOf(a, b)} {nightsOf(a, b) === 1 ? 'night' : 'nights'} · before fees</T>
          </View>
        ) : (
          <T s={15} w={700} u onPress={() => { setA(null); setB(null); }}>Clear</T>
        )}
        <Btn label={p.home ? 'Save dates' : `Show ${count} ${count === 1 ? 'home' : 'homes'}`} s={16} style={{ paddingHorizontal: 26 }} onPress={done} />
      </View>
    </View>
  );
}
