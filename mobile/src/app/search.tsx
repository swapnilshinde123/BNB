import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition, useReducedMotion } from 'react-native-reanimated';
import { getHomes, img, money, type Home } from '@/api';
import { areas } from '@/filter';
import { Icon } from '@/icon';
import { RangeCalendar, Stepper } from '@/motion';
import { addRecent, recentSearches } from '@/saved';
import { colors, font, glass, solid } from '@/theme';
import { range, setSearch, useSearch } from '@/trip';
import { Btn, IconBtn, Screen, T, useEdges } from '@/ui';

type Step = 'where' | 'when' | 'who';

// One sheet for the whole search, like the design video: Where, When and Who open one at a time,
// each folding into a one-line summary when the next opens. Search shows the results on a map.
export default function Search() {
  const e = useEdges();
  const still = useReducedMotion();
  const s = useSearch();
  const [step, setStep] = useState<Step>('where');
  const [q, setQ] = useState('');
  const [area, setArea] = useState(s.area);
  const [a, setA] = useState<string | null>(s.checkIn);
  const [b, setB] = useState<string | null>(s.checkOut);
  const [adults, setAdults] = useState(Math.max(1, s.guests - (s.children || 0)));
  const [kids, setKids] = useState(s.children || 0);
  const [homes, setHomes] = useState<Home[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    getHomes().then(setHomes).catch(() => {});
    recentSearches().then(setRecent);
  }, []);

  const places = useMemo(() => {
    const list = areas(homes).map((name) => {
      const hs = homes.filter((h) => h.area === name);
      return { name, n: hs.length, from: Math.min(...hs.map((h) => h.price)), photo: hs[0]?.image };
    });
    return q ? list.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())) : list;
  }, [homes, q]);

  const layout = still ? undefined : LinearTransition.springify().damping(20).stiffness(180);
  const enter = (i: number) => (still ? undefined : FadeInDown.delay(60 + i * 70).springify().damping(18));
  const inner = still ? undefined : FadeIn.duration(220).delay(80);
  const guests = adults + kids;

  const pick = (name: string) => {
    setArea(name);
    setQ('');
    setStep('when');
  };
  const go = () => {
    setSearch({ area, checkIn: b ? a : null, checkOut: b, guests, children: kids });
    addRecent(area);
    router.replace('/results');
  };
  const clear = () => {
    setArea('');
    setA(null);
    setB(null);
    setAdults(2);
    setKids(0);
    setQ('');
    setStep('where');
  };

  const row = (k: Step, label: string, value: string, i: number) => (
    <Animated.View entering={enter(i)} layout={layout}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} onPress={() => setStep(k)} style={[solid, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 18, paddingHorizontal: 20, borderRadius: 22 }]}>
        <T s={14} w={600} c={colors.ink2}>{label}</T>
        <T s={14} w={700}>{value}</T>
      </Pressable>
    </Animated.View>
  );

  return (
    <Screen>
      <View style={{ flex: 1, paddingTop: e.top - 6 }}>
        <Animated.View entering={still ? undefined : FadeIn.duration(200)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ paddingVertical: 7, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.ink }}>
              <T s={14} w={700} c="#fff">Stays</T>
            </View>
            <T s={14} w={600} c={colors.ink2}>in Pune</T>
          </View>
          <IconBtn icon="close" label="Close search" size={42} r={21} iconSize={18} onPress={() => router.back()} />
        </Animated.View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 130, gap: 10 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {step === 'where' ? (
            <Animated.View key="where" entering={enter(0)} layout={layout} style={[glass, { padding: 20, borderRadius: 30 }]}>
              <T s={26} w={800} ls={-0.6}>Where to?</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, height: 54, paddingHorizontal: 18, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line }}>
                <Icon name="search" size={19} />
                <TextInput
                  value={q}
                  onChangeText={setQ}
                  onSubmitEditing={() => pick(q.trim())}
                  returnKeyType="search"
                  placeholder="Search an area or home"
                  placeholderTextColor={colors.ink3}
                  accessibilityLabel="Search an area"
                  style={{ flex: 1, fontFamily: font[500], fontSize: 16, color: colors.ink, paddingVertical: 0, outlineWidth: 0 } as object}
                />
              </View>
              {recent.length && !q ? (
                <Animated.View entering={inner}>
                  <T s={13} w={700} c={colors.ink2} style={{ marginTop: 18, marginBottom: 8 }}>Recent searches</T>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {recent.map((r) => (
                      <Pressable key={r} accessibilityRole="button" accessibilityLabel={r} onPress={() => pick(r)} style={[solid, { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 13, borderRadius: 18 }]}>
                        <Icon name="clock" size={14} color={colors.ink2} />
                        <T s={14} w={600}>{r}</T>
                      </Pressable>
                    ))}
                  </View>
                </Animated.View>
              ) : null}
              <T s={13} w={700} c={colors.ink2} style={{ marginTop: 18, marginBottom: 4 }}>Popular in Pune</T>
              {!q ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Anywhere in Pune" onPress={() => pick('')} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 9 }}>
                  <View style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: colors.greenTint, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="pin" size={22} color={colors.green} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T s={16} w={700}>Anywhere in Pune</T>
                    <T s={13} c={colors.ink2}>{homes.length ? `${homes.length} homes` : 'Every home'}</T>
                  </View>
                </Pressable>
              ) : null}
              {places.map((p, i) => (
                <Animated.View key={p.name} entering={still ? undefined : FadeInDown.delay(120 + i * 50)}>
                  <Pressable accessibilityRole="button" accessibilityLabel={p.name} onPress={() => pick(p.name)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 9 }}>
                    <Image alt="" source={img(p.photo, 200)} style={{ width: 52, height: 52, borderRadius: 16, backgroundColor: colors.fill }} contentFit="cover" />
                    <View style={{ flex: 1 }}>
                      <T s={16} w={700}>{p.name}</T>
                      <T s={13} c={colors.ink2}>{p.n} {p.n === 1 ? 'home' : 'homes'} · from {money(p.from)}</T>
                    </View>
                  </Pressable>
                </Animated.View>
              ))}
              {q && !places.length ? <T s={14} c={colors.ink2} style={{ marginTop: 6 }}>No area called “{q}”. Press search to look for it in home names.</T> : null}
            </Animated.View>
          ) : row('where', 'Where', area || 'Anywhere in Pune', 0)}

          {step === 'when' ? (
            <Animated.View key="when" entering={enter(0)} layout={layout} style={[glass, { padding: 20, borderRadius: 30 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <T s={26} w={800} ls={-0.6}>When?</T>
                {a && b ? (
                  <Animated.View entering={inner}>
                    <T s={14} w={700} c={colors.green}>{range(a, b)}</T>
                  </Animated.View>
                ) : null}
              </View>
              <ScrollView style={{ height: 380 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>
                <RangeCalendar
                  a={a}
                  b={b}
                  onChange={(x, y) => {
                    setA(x);
                    setB(y);
                    if (y) setTimeout(() => setStep('who'), 350);
                  }}
                />
              </ScrollView>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
                <T s={15} w={700} u onPress={() => (setA(null), setB(null))}>Reset</T>
                <T s={15} w={700} c={colors.green} onPress={() => setStep('who')}>{a && b ? 'Next' : 'Skip'}</T>
              </View>
            </Animated.View>
          ) : row('when', 'When', a && b ? range(a, b) : 'Add dates', 1)}

          {step === 'who' ? (
            <Animated.View key="who" entering={enter(0)} layout={layout} style={[glass, { padding: 20, borderRadius: 30 }]}>
              <T s={26} w={800} ls={-0.6} style={{ marginBottom: 6 }}>Who?</T>
              {[
                ['Adults', 'Ages 13 or above', adults, setAdults, 1],
                ['Children', 'Ages 2 to 12', kids, setKids, 0],
              ].map(([label, sub, v, set, min], i) => (
                <View key={label as string} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line2 }}>
                  <View>
                    <T s={16} w={700}>{label as string}</T>
                    <T s={13} c={colors.ink2}>{sub as string}</T>
                  </View>
                  <Stepper label={(label as string).toLowerCase()} value={v as number} min={min as number} max={16} onChange={set as (n: number) => void} />
                </View>
              ))}
              <T s={13} c={colors.ink2} style={{ marginTop: 6 }}>Most homes take up to 3 guests. Babies under 2 stay free.</T>
            </Animated.View>
          ) : row('who', 'Who', `${guests} ${guests === 1 ? 'guest' : 'guests'}`, 2)}
        </ScrollView>

        <Animated.View entering={still ? undefined : FadeInDown.delay(180).springify().damping(18)} style={[glass, { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, paddingHorizontal: 20, paddingBottom: e.bottom - 8, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderBottomWidth: 0, backgroundColor: 'rgba(255,255,255,0.88)' }]}>
          <T s={15} w={700} u onPress={clear}>Clear all</T>
          <Btn label="Search" icon="search" h={52} s={16} style={{ paddingHorizontal: 26 }} onPress={go} />
        </Animated.View>
      </View>
    </Screen>
  );
}
