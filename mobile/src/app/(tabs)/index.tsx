import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight, useReducedMotion } from 'react-native-reanimated';
import { getHomes, img, money, type Home } from '@/api';
import { areas, matches, ratingText } from '@/filter';
import { Icon } from '@/icon';
import { MiniCard, PressScale, SlideChips } from '@/motion';
import { colors, glass } from '@/theme';
import { nights, range, useSearch } from '@/trip';
import { Bell, Empty, IconBtn, Loading, Screen, T, Tag, useEdges } from '@/ui';

function Row({ title, homes, n, i, onAll }: { title: string; homes: Home[]; n: number; i: number; onAll: () => void }) {
  const still = useReducedMotion();
  if (!homes.length) return null;
  return (
    <Animated.View entering={still ? undefined : FadeInDown.delay(120 + i * 110).springify().damping(18)} style={{ marginTop: 22 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 20, marginBottom: 12 }}>
        <T s={19} w={800} ls={-0.3} style={{ flex: 1 }} lines={1}>{title}</T>
        <Pressable accessibilityRole="button" accessibilityLabel={`See all: ${title}`} onPress={onAll} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <T s={14} w={700}>See all</T>
          <Icon name="chev" size={16} />
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 20 }} decelerationRate="fast" snapToInterval={180}>
        {homes.map((h, k) => (
          <Animated.View key={h.id} entering={still ? undefined : FadeInRight.delay(180 + i * 110 + k * 60).springify().damping(18)}>
            <MiniCard h={h} n={n} />
          </Animated.View>
        ))}
      </ScrollView>
    </Animated.View>
  );
}

function Featured({ h, n, where }: { h: Home; n: number; where: string }) {
  const still = useReducedMotion();
  return (
    <Animated.View entering={still ? undefined : FadeInDown.delay(100).springify().damping(18)} style={{ marginTop: 20, marginHorizontal: 16 }}>
      <PressScale label={`Top pick: ${h.name}`} onPress={() => router.push(`/home/${h.id}`)} scale={0.98} style={{ height: 250, borderRadius: 30, overflow: 'hidden', backgroundColor: colors.fill }}>
        <Image alt={h.name} source={img(h.image, 1000)} style={{ position: 'absolute', width: '100%', height: '100%' }} contentFit="cover" transition={250} />
        <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.7)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '62%' }} />
        <View style={{ position: 'absolute', top: 14, left: 14 }}>
          <Tag label={`Top pick in ${where}`} kind="white" />
        </View>
        <View style={{ position: 'absolute', left: 18, right: 18, bottom: 16, flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T s={22} w={800} c="#fff" ls={-0.4} lines={1}>{h.name}</T>
            <T s={13.5} w={600} c="rgba(255,255,255,0.85)" lines={1}>{h.area} · {ratingText(h)}</T>
          </View>
          <View style={{ paddingVertical: 8, paddingHorizontal: 13, borderRadius: 16, backgroundColor: '#fff' }}>
            <T s={15} w={800}>{money(n ? h.price * n : h.price)}</T>
            <T s={11} w={600} c={colors.ink2}>{n ? `${n} ${n === 1 ? 'night' : 'nights'}` : 'per night'}</T>
          </View>
        </View>
      </PressScale>
    </Animated.View>
  );
}

// Explore: a title, a search bar that opens the search, area chips with a sliding fill, one big
// top pick, then rows of homes that slide in. "Map" opens the results map.
export default function Explore() {
  const e = useEdges();
  const still = useReducedMotion();
  const s = useSearch();
  const [homes, setHomes] = useState<Home[] | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('all');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getHomes()
      .then(setHomes)
      .catch((x: Error) => setError(x.message));
  }, []);
  const refresh = useCallback(async () => {
    setBusy(true);
    try {
      setError('');
      setHomes(await getHomes(true));
    } catch (x) {
      setError((x as Error).message);
    }
    setBusy(false);
  }, []);

  const n = nights(s.checkIn, s.checkOut);
  const tabs = useMemo(() => [{ key: 'all', label: 'All of Pune' }, ...(homes ? areas(homes).slice(0, 6).map((a) => ({ key: a, label: a })) : [])], [homes]);
  const list = useMemo(() => (homes ? matches(homes, s, tab === 'all' ? s.area : tab) : []), [homes, s, tab]);
  const where = tab === 'all' ? s.area || 'Pune' : tab;
  const top = useMemo(() => [...list].sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0)), [list]);
  const value = useMemo(() => [...list].sort((a, b) => a.price - b.price), [list]);
  const all = () => router.push('/results');

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: e.top - 4, paddingBottom: 190 }} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={busy} onRefresh={refresh} />}>
        <Animated.View entering={still ? undefined : FadeIn.duration(300)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20 }}>
          <View style={{ flex: 1 }}>
            <T s={13} w={700} c={colors.green}>GOMZO · PUNE</T>
            <T s={28} w={800} ls={-0.8}>Find your stay</T>
          </View>
          <Bell />
        </Animated.View>

        <Animated.View entering={still ? undefined : FadeInDown.delay(40).springify().damping(18)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, marginHorizontal: 16 }}>
          <View style={{ flex: 1 }}>
            <PressScale label="Start your search" onPress={() => router.push('/search')} scale={0.98} style={[glass, { flexDirection: 'row', alignItems: 'center', gap: 12, height: 58, paddingHorizontal: 16, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.94)' }]}>
              <Icon name="search" size={20} width={2.2} />
              <View style={{ flex: 1 }}>
                <T s={15} w={800} lines={1}>{s.area || s.checkIn ? s.area || 'Anywhere in Pune' : 'Start your search'}</T>
                <T s={12.5} c={colors.ink2} lines={1}>
                  {[s.area || s.checkIn ? '' : 'Anywhere', s.checkIn ? range(s.checkIn, s.checkOut) : 'Any week', s.checkIn || s.area ? `${s.guests} guests` : 'Add guests'].filter(Boolean).join(' · ')}
                </T>
              </View>
            </PressScale>
          </View>
          <IconBtn icon="filter" label="Filters" size={58} r={20} onPress={() => router.push('/filters')} />
        </Animated.View>

        <Animated.View entering={still ? undefined : FadeInDown.delay(80).springify().damping(18)} style={{ marginTop: 16 }}>
          <SlideChips tabs={tabs} value={tab} onChange={setTab} />
        </Animated.View>

        {!homes && !error ? <Loading /> : null}
        {error ? (
          <View style={{ paddingHorizontal: 16 }}>
            <Empty title="No connection" text={error} action="Try again" onPress={refresh} />
          </View>
        ) : null}
        {homes && !list.length ? (
          <View style={{ paddingHorizontal: 16 }}>
            <Empty title="No homes match" text="Try other dates, fewer filters or another area." action="Change search" onPress={() => router.push('/search')} />
          </View>
        ) : null}
        <View key={tab}>
          {top[0] ? <Featured h={top[0]} n={n} where={where} /> : null}
          <Row title={`Popular homes in ${where}`} homes={list} n={n} i={0} onAll={all} />
          <Row title="Guests love these" homes={top.filter((h) => Number(h.rating) >= 4.5)} n={n} i={1} onAll={all} />
          <Row title={`Best value in ${where}`} homes={value} n={n} i={2} onAll={all} />
        </View>
      </ScrollView>
      {list.length ? (
        <Animated.View entering={still ? undefined : FadeInDown.delay(400).springify()} style={{ position: 'absolute', alignSelf: 'center', bottom: e.bottom + 70 }}>
          <PressScale label="Map" onPress={all} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 20, borderRadius: 23, backgroundColor: colors.ink, boxShadow: '0px 8px 20px rgba(0,0,0,0.22)' }}>
            <T s={15} w={700} c="#fff">Map</T>
            <Icon name="map" size={18} color="#fff" />
          </PressScale>
        </Animated.View>
      ) : null}
    </Screen>
  );
}
