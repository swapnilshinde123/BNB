import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInLeft, FadeInRight, useReducedMotion } from 'react-native-reanimated';
import { getHomes, img, money, type Home } from '@/api';
import { areas, matches } from '@/filter';
import { Icon } from '@/icon';
import { PressScale, RangeCalendar, Segment, Stepper } from '@/motion';
import { addRecent, recentSearches } from '@/saved';
import { colors, font, solid } from '@/theme';
import { range, setSearch, useSearch, ymd } from '@/trip';
import { Btn, IconBtn, T, useEdges } from '@/ui';
import { haptic, Sheet, useSheetClose } from '@/anim';

type Step = 'where' | 'when' | 'who';
const STEPS: Step[] = ['where', 'when', 'who'];

const add = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
// Ready-made date ranges shown above the calendar.
function quickDates() {
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  const sat = add(t, (6 - t.getDay() + 7) % 7);
  return [
    { label: 'Tonight', a: t, b: add(t, 1) },
    { label: 'This weekend', a: sat, b: add(sat, 2) },
    { label: 'Next weekend', a: add(sat, 7), b: add(sat, 9) },
    { label: 'A week', a: t, b: add(t, 7) },
  ].map((q) => ({ label: q.label, a: ymd(q.a), b: ymd(q.b) }));
}
const GROUPS = [
  { label: 'Just me', adults: 1, kids: 0 },
  { label: 'Couple', adults: 2, kids: 0 },
  { label: 'Family', adults: 2, kids: 2 },
  { label: 'Friends', adults: 4, kids: 0 },
];

function Chip({ label, on, onPress, icon }: { label: string; on: boolean; onPress: () => void; icon?: 'clock' }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress} style={[on ? { backgroundColor: colors.ink } : solid, { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: 19 }]}>
      {icon ? <Icon name={icon} size={14} color={on ? '#fff' : colors.ink2} /> : null}
      <T s={14} w={700} c={on ? '#fff' : colors.ink}>{label}</T>
    </Pressable>
  );
}

// Gomzo's search: the three steps sit in one sliding switch at the top. Content sits on the page, not
// in cards;, one step shows at a time and
// slides in from the side you move to, and the button at the bottom always says how many homes fit.
export default function Search() {
  return (
    <Sheet>
      <SearchBody />
    </Sheet>
  );
}

function SearchBody() {
  const e = useEdges();
  const close = useSheetClose();
  const still = useReducedMotion();
  const { width } = useWindowDimensions();
  const s = useSearch();
  const [step, setStepRaw] = useState<Step>('where');
  const [dir, setDir] = useState(1);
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

  const guests = adults + kids;
  const places = useMemo(() => {
    const list = areas(homes).map((name) => {
      const hs = homes.filter((h) => h.area === name);
      return { name, n: hs.length, from: Math.min(...hs.map((h) => h.price)), photo: hs[0]?.image };
    });
    return q ? list.filter((p) => p.name.toLowerCase().includes(q.toLowerCase())) : list;
  }, [homes, q]);
  const count = useMemo(() => matches(homes, { ...s, area, guests }).length, [homes, s, area, guests]);
  const quick = useMemo(() => quickDates(), []);

  const setStep = (k: Step) => {
    setDir(STEPS.indexOf(k) >= STEPS.indexOf(step) ? 1 : -1);
    setStepRaw(k);
  };
  const pick = (name: string) => {
    haptic.tick();
    setArea(name);
    setQ('');
    setTimeout(() => setStep('when'), still ? 0 : 220);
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
  const next = () => setStep(step === 'where' ? 'when' : 'who');

  const enter = still ? undefined : (dir > 0 ? FadeInRight : FadeInLeft).springify().damping(20).stiffness(170);
  const stagger = (i: number) => (still ? undefined : FadeInDown.delay(80 + i * 45).springify().damping(18));
  const tile = (width - 32 - 16) / 2;
  const summary = [area || 'Anywhere in Pune', a && b ? range(a, b) : 'Any week', `${guests} ${guests === 1 ? 'guest' : 'guests'}`].join(' · ');

  return (
    <>
      <KeyboardAvoidingView style={{ flex: 1, paddingTop: 4 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View entering={still ? undefined : FadeIn.duration(200)} style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 8, marginBottom: 16 }}>
          <T s={24} w={800} ls={-0.5} style={{ flex: 1 }}>Search</T>
          <Pressable accessibilityRole="button" accessibilityLabel="Clear all" onPress={clear} hitSlop={8} style={({ pressed }) => ({ paddingHorizontal: 8, opacity: pressed ? 0.6 : 1 })}>
            <T s={15} w={700} c={colors.green}>Clear</T>
          </Pressable>
          <IconBtn icon="close" label="Close search" size={44} r={22} iconSize={18} onPress={close} />
        </Animated.View>

        <Animated.View entering={still ? undefined : FadeInDown.delay(40).springify().damping(18)} style={{ paddingHorizontal: 16, marginBottom: 24 }}>
          <Segment
            h={50}
            value={step}
            onChange={setStep}
            items={[
              { key: 'where', label: 'Where', sub: area || 'Anywhere' },
              { key: 'when', label: 'When', sub: a && b ? range(a, b) : 'Any week' },
              { key: 'who', label: 'Who', sub: `${guests} ${guests === 1 ? 'guest' : 'guests'}` },
            ]}
          />
        </Animated.View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 170 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Animated.View key={step} entering={enter}>
            {step === 'where' ? (
              <>
                <T s={20} w={800} ls={-0.3}>Area</T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, height: 52, paddingHorizontal: 16, borderRadius: 18, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line }}>
                  <Icon name="search" size={19} />
                  <TextInput
                    value={q}
                    onChangeText={setQ}
                    onSubmitEditing={() => pick(q.trim())}
                    returnKeyType="search"
                    placeholder="Area, landmark or home name"
                    placeholderTextColor={colors.ink3}
                    accessibilityLabel="Search an area"
                    style={{ flex: 1, fontFamily: font[500], fontSize: 16, color: colors.ink, paddingVertical: 0, outlineWidth: 0 } as object}
                  />
                </View>
                {recent.length && !q ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
                    {recent.map((r) => (
                      <Chip key={r} label={r} icon="clock" on={false} onPress={() => pick(r)} />
                    ))}
                  </View>
                ) : null}
                {!q ? (
                  <Animated.View entering={stagger(0)}>
                    <PressScale label="Anywhere in Pune" onPress={() => pick('')} style={{ flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 16, padding: 16, borderRadius: 18, backgroundColor: '#fff', borderWidth: area ? 1 : 2, borderColor: area ? colors.line : colors.green }}>
                      <Icon name="map" size={20} color={colors.green} />
                      <View style={{ flex: 1 }}>
                        <T s={16} w={700}>Anywhere in Pune</T>
                        <T s={13} c={colors.ink2}>{homes.length ? `All ${homes.length} homes` : 'Every home'}</T>
                      </View>
                      {!area ? <Icon name="check" size={20} color={colors.green} /> : null}
                    </PressScale>
                  </Animated.View>
                ) : null}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 16 }}>
                  {places.map((p, i) => {
                    const on = area === p.name;
                    return (
                      <Animated.View key={p.name} entering={stagger(i + 1)}>
                        <PressScale label={p.name} onPress={() => pick(p.name)} style={{ width: tile, height: tile * 0.75, borderRadius: 18, overflow: 'hidden', backgroundColor: colors.fill, borderWidth: on ? 3 : 0, borderColor: colors.green }}>
                          <Image alt="" source={img(p.photo, 400)} style={{ position: 'absolute', width: '100%', height: '100%' }} contentFit="cover" transition={200} />
                          <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.62)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '65%' }} />
                          {on ? (
                            <View style={{ position: 'absolute', top: 8, right: 8, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' }}>
                              <Icon name="check" size={15} color="#fff" />
                            </View>
                          ) : null}
                          <View style={{ position: 'absolute', left: 12, right: 12, bottom: 10 }}>
                            <T s={16} w={800} c="#fff" lines={1}>{p.name}</T>
                            <T s={12} w={600} c="rgba(255,255,255,0.85)" lines={1}>{p.n} {p.n === 1 ? 'home' : 'homes'} · from {money(p.from)}</T>
                          </View>
                        </PressScale>
                      </Animated.View>
                    );
                  })}
                </View>
                {q && !places.length ? <T s={14} c={colors.ink2} style={{ marginTop: 10 }}>No area called “{q}”. Press search on the keyboard to look for it in home names.</T> : null}
              </>
            ) : null}

            {step === 'when' ? (
              <>
                <T s={20} w={800} ls={-0.3}>Dates</T>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }} style={{ marginTop: 16, marginHorizontal: -16 }}>
                  {quick.map((d) => (
                    <Chip
                      key={d.label}
                      label={d.label}
                      on={a === d.a && b === d.b}
                      onPress={() => {
                        haptic.tick();
                        setA(d.a);
                        setB(d.b);
                      }}
                    />
                  ))}
                </ScrollView>
                <View style={{ height: 1, backgroundColor: colors.line2, marginVertical: 16 }} />
                <ScrollView style={{ height: 360 }} nestedScrollEnabled showsVerticalScrollIndicator={false}>
                  <RangeCalendar
                    a={a}
                    b={b}
                    onChange={(x, y) => {
                      setA(x);
                      setB(y);
                    }}
                  />
                </ScrollView>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
                  <T s={14} w={700} c={a && b ? colors.green : colors.ink2}>{a && b ? range(a, b) : a ? 'Now pick checkout' : 'Pick check-in'}</T>
                  {a ? <T s={14} w={700} u onPress={() => (setA(null), setB(null))}>Reset</T> : null}
                </View>
              </>
            ) : null}

            {step === 'who' ? (
              <>
                <T s={20} w={800} ls={-0.3}>Guests</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 }}>
                  {GROUPS.map((g) => (
                    <Chip
                      key={g.label}
                      label={g.label}
                      on={adults === g.adults && kids === g.kids}
                      onPress={() => {
                        haptic.tick();
                        setAdults(g.adults);
                        setKids(g.kids);
                      }}
                    />
                  ))}
                </View>
                <View style={{ marginTop: 8 }}>
                  {[
                    ['Adults', 'Ages 13 or above', adults, setAdults, 1],
                    ['Children', 'Ages 2 to 12', kids, setKids, 0],
                  ].map(([label, sub, v, set, min], i) => (
                    <View key={label as string} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                      <View>
                        <T s={16} w={700}>{label as string}</T>
                        <T s={13} c={colors.ink2}>{sub as string}</T>
                      </View>
                      <Stepper label={(label as string).toLowerCase()} value={v as number} min={min as number} max={16} onChange={set as (n: number) => void} />
                    </View>
                  ))}
                </View>
                <T s={13} c={colors.ink2} style={{ marginTop: 8 }}>Most homes take up to 3 guests. Babies under 2 stay free.</T>
              </>
            ) : null}
          </Animated.View>
        </ScrollView>

        <Animated.View entering={still ? undefined : FadeInDown.delay(160).springify().damping(18)} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 16, paddingHorizontal: 16, paddingBottom: e.bottom - 4, backgroundColor: 'rgba(250,249,246,0.96)', borderTopWidth: 1, borderTopColor: colors.line }}>
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, marginBottom: 8 }}>
              <Icon name="pin" size={14} color={colors.ink2} />
              <T s={13} w={600} c={colors.ink2} lines={1} style={{ flex: 1 }}>{summary}</T>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {step !== 'who' ? <Btn label="Next" kind="white" h={52} s={16} style={{ paddingHorizontal: 22 }} onPress={next} /> : null}
              <Btn label={homes.length ? `Show ${count} ${count === 1 ? 'home' : 'homes'}` : 'Search'} icon="search" h={52} s={16} style={{ flex: 1 }} onPress={go} />
            </View>
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </>
  );
}
