import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { getHomes, img, money, type Home } from '@/api';
import { areas, favourite, matches, ratingText } from '@/filter';
import { Icon } from '@/icon';
import { useSaved } from '@/saved';
import { colors, glass } from '@/theme';
import { setSearch, useSearch } from '@/trip';
import { Bell, Empty, Glass, Loading, Logo, Pill, Screen, T, Tag, Tap, useEdges } from '@/ui';

function Heart({ id }: { id: string }) {
  const { isSaved, toggle } = useSaved();
  const on = isSaved(id);
  return (
    <Tap label={on ? 'Remove from saved' : 'Save'} onPress={() => toggle(id)} style={{ position: 'absolute', top: 10, right: 10, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="heart" size={20} color={on ? '#d8452f' : colors.ink} fill={on ? '#d8452f' : 'none'} />
    </Tap>
  );
}

function BigCard({ h }: { h: Home }) {
  const tag = favourite(h);
  return (
    <Tap label={h.name} onPress={() => router.push(`/home/${h.id}`)} style={[glass, { padding: 10, borderRadius: 32 }]}>
      <View style={{ height: 210, borderRadius: 24, overflow: 'hidden' }}>
        <Image alt="" source={img(h.image, 900)} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={150} accessibilityLabel={h.name} />
        {tag ? (
          <View style={{ position: 'absolute', top: 12, left: 12 }}>
            <Tag label={tag} />
          </View>
        ) : null}
        <Heart id={h.id} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: 14, paddingHorizontal: 8, paddingBottom: 6 }}>
        <View style={{ flex: 1 }}>
          <T s={17} w={700} lines={1}>{h.name}</T>
          <T s={14} c={colors.ink2} lines={1}>
            {h.area} · {h.beds || 1} bedroom · {ratingText(h)}
          </T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T s={24} w={700} ls={-0.6}>{money(h.price)}</T>
          <T s={13} c={colors.ink2}>per night</T>
        </View>
      </View>
    </Tap>
  );
}

function SmallCard({ h }: { h: Home }) {
  return (
    <Tap label={h.name} onPress={() => router.push(`/home/${h.id}`)} style={[glass, { flex: 1, padding: 8, borderRadius: 26 }]}>
      <Image alt="" source={img(h.image, 500)} style={{ width: '100%', height: 90, borderRadius: 18 }} contentFit="cover" transition={150} />
      <T s={14} w={700} lines={1} style={{ marginTop: 8, marginHorizontal: 6 }}>{h.name}</T>
      <T s={13} c={colors.ink2} style={{ marginHorizontal: 6, marginBottom: 2 }}>{money(h.price)} night</T>
    </Tap>
  );
}

export default function Explore() {
  const e = useEdges();
  const s = useSearch();
  const [homes, setHomes] = useState<Home[] | null>(null);
  const [error, setError] = useState('');
  const [chip, setChip] = useState('');
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (force = false) => {
    try {
      setError('');
      setHomes(await getHomes(force));
    } catch (x) {
      setError((x as Error).message);
    }
  }, []);
  useEffect(() => {
    getHomes()
      .then(setHomes)
      .catch((x: Error) => setError(x.message));
  }, []);

  const list = useMemo(() => (homes ? matches(homes, s, chip || s.area) : []), [homes, s, chip]);
  const chips = useMemo(() => (homes ? areas(homes).slice(0, 6) : []), [homes]);
  const [first, ...rest] = list;
  const pairs = all ? rest : rest.slice(0, 2);

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ paddingTop: e.top + 2, paddingHorizontal: 16, paddingBottom: 190 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={busy}
            onRefresh={async () => {
              setBusy(true);
              await load(true);
              setBusy(false);
            }}
          />
        }
      >
        <Glass style={{ padding: 20, borderRadius: 32 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View>
              <T s={15} lh={21} w={700}>Hi there!</T>
              <T s={15} lh={21} c={colors.ink2}>Where to next?</T>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Bell />
              <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 6px 16px rgba(0,0,0,0.08)' }}>
                <Logo h={10.4} />
              </View>
            </View>
          </View>
          <Tap
            label="Start your search"
            onPress={() => router.push('/search')}
            style={{ marginTop: 18, height: 54, borderRadius: 27, backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, boxShadow: '0px 4px 14px rgba(0,0,0,0.06)' }}
          >
            <Icon name="search" size={20} />
            <T s={16} w={700} lines={1} style={{ flex: 1 }}>
              {s.area || s.checkIn ? [s.area || 'Anywhere', s.checkIn ? `${s.guests} guests` : ''].filter(Boolean).join(' · ') : 'Start your search'}
            </T>
            {s.area || s.min || s.amenities.length || s.bedrooms !== 'Any' ? (
              <T s={14} w={700} c={colors.green} onPress={() => router.push('/filters')}>Filters</T>
            ) : null}
          </Tap>
        </Glass>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14, marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 4 }}>
          <Pill label="All stays" icon="home" h={40} active={!chip && !s.area} onPress={() => { setChip(''); setSearch({ area: '' }); }} />
          {chips.map((a) => (
            <Pill key={a} label={a} icon="pin" h={40} active={chip === a} onPress={() => setChip(chip === a ? '' : a)} />
          ))}
        </ScrollView>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginBottom: 12, marginHorizontal: 4 }}>
          <T s={21} w={800}>Popular this week</T>
          {rest.length > 2 ? <Pill label={all ? 'Less' : 'See All'} onPress={() => setAll(!all)} /> : null}
        </View>

        {!homes && !error ? <Loading /> : null}
        {error ? <Empty title="No connection" text={error} action="Try again" onPress={() => load(true)} /> : null}
        {homes && !list.length ? (
          <Empty title="No homes match" text="Try other dates, fewer filters or another area." action="Clear filters" onPress={() => { setChip(''); router.push('/filters'); }} />
        ) : null}
        {first ? <BigCard h={first} /> : null}
        {pairs.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
            {pairs.map((h) => (
              <View key={h.id} style={{ width: '48.5%' }}>
                <SmallCard h={h} />
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
      {list.length ? (
        <Tap
          label="Map"
          onPress={() => router.push('/map')}
          style={{ position: 'absolute', alignSelf: 'center', bottom: e.bottom + 70, flexDirection: 'row', alignItems: 'center', gap: 8, height: 46, paddingHorizontal: 20, borderRadius: 23, backgroundColor: colors.ink, boxShadow: '0px 8px 20px rgba(0,0,0,0.22)' }}
        >
          <T s={15} w={700} c="#fff">Map</T>
          <Icon name="map" size={18} color="#fff" />
        </Tap>
      ) : null}
    </Screen>
  );
}
