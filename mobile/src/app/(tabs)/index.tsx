import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { images } from '@/assets';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getHomes, Home } from '@/api';
import { colors, font, radius, shadow } from '@/theme';
import { Button, Chip, Empty, HomeCard, Loading, T } from '@/ui';

const SORTS = [['best', 'Top picks'], ['low', 'Price: low to high'], ['high', 'Price: high to low'], ['rating', 'Highest rated']] as const;

export default function Explore() {
  const insets = useSafeAreaInsets();
  const [homes, setHomes] = useState<Home[] | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('All');
  const [guests, setGuests] = useState(0);
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>('best');

  const load = useCallback(async (force = false) => {
    try {
      const list = await getHomes(force);
      setError('');
      setHomes(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load homes.');
    }
  }, []);
  useEffect(() => {
    getHomes().then(setHomes, (e) => setError(e instanceof Error ? e.message : 'Could not load homes.'));
  }, []);

  const cats = useMemo(() => ['All', ...[...new Set((homes || []).map((h) => h.category).filter(Boolean))]], [homes]);
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    let list = (homes || []).filter((h) =>
      (cat === 'All' || h.category === cat) &&
      (!guests || h.guests >= guests) &&
      (!term || [h.name, h.area, h.city, h.type].some((x) => x && x.toLowerCase().includes(term))));
    if (sort === 'low') list = [...list].sort((a, b) => a.price - b.price);
    if (sort === 'high') list = [...list].sort((a, b) => b.price - a.price);
    if (sort === 'rating') list = [...list].sort((a, b) => (parseFloat(b.rating) || 0) - (parseFloat(a.rating) || 0));
    return list;
  }, [homes, q, cat, guests, sort]);

  const header = (
    <View style={{ gap: 18, paddingBottom: 6 }}>
      <View style={s.brandRow}>
        <Image alt="Gomzo" source={images.wordmark} style={{ width: 112, height: 29 }} contentFit="contain" />
        <View style={s.cityPill}><Feather name="map-pin" size={14} color={colors.accent} /><T size={13} weight="semibold">Pune</T></View>
      </View>
      <View>
        <T weight="extrabold" size={28} style={{ lineHeight: 34, letterSpacing: -0.4 }}>Find your next stay</T>
        <T color={colors.inkSoft}>Homestays and villas, hosted with care.</T>
      </View>
      <View style={s.search}>
        <Feather name="search" size={19} color={colors.inkSoft} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search area or home name" placeholderTextColor={colors.muted}
          style={s.searchInput} returnKeyType="search" accessibilityLabel="Search homes" />
        {!!q && <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityLabel="Clear search"><Feather name="x-circle" size={18} color={colors.muted} /></Pressable>}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {cats.map((c) => <Chip key={c} label={c} active={cat === c} onPress={() => setCat(c)} />)}
      </ScrollView>
      <View style={s.tools}>
        <View style={s.guests}>
          <Feather name="users" size={16} color={colors.inkSoft} />
          <T size={14} weight="semibold">{guests ? guests + '+ guests' : 'Any guests'}</T>
          <View style={{ flexDirection: 'row', gap: 6, marginLeft: 'auto' }}>
            <Pressable onPress={() => setGuests(Math.max(0, guests - 1))} style={s.step} accessibilityLabel="Fewer guests"><Feather name="minus" size={15} color={colors.ink} /></Pressable>
            <Pressable onPress={() => setGuests(Math.min(16, guests + 1))} style={s.step} accessibilityLabel="More guests"><Feather name="plus" size={15} color={colors.ink} /></Pressable>
          </View>
        </View>
        <Pressable style={s.sort} accessibilityRole="button" accessibilityLabel="Change sort order"
          onPress={() => setSort(SORTS[(SORTS.findIndex((x) => x[0] === sort) + 1) % SORTS.length][0])}>
          <Feather name="sliders" size={15} color={colors.ink} /><T size={13} weight="semibold">{SORTS.find((x) => x[0] === sort)![1]}</T>
        </Pressable>
      </View>
      {homes && <T size={13} color={colors.inkSoft}>{shown.length} {shown.length === 1 ? 'home' : 'homes'}</T>}
    </View>
  );

  if (!homes && !error) return <View style={{ flex: 1, paddingTop: insets.top }}><Loading /></View>;
  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.paper }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 12, gap: 18, paddingBottom: 40 }}
      data={shown}
      keyExtractor={(h) => h.id}
      ListHeaderComponent={header}
      renderItem={({ item }) => <HomeCard home={item} />}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.green} onRefresh={async () => { setRefreshing(true); await load(true); setRefreshing(false); }} />}
      ListEmptyComponent={error
        ? <Empty icon="wifi-off" title="Can’t reach Gomzo" text={error} action={<Button label="Try again" onPress={() => load(true)} style={{ marginTop: 8, alignSelf: 'stretch' }} />} />
        : <Empty icon="search" title="No homes match" text="Try another area, fewer guests or a different category." action={<Button kind="outline" label="Clear filters" onPress={() => { setQ(''); setCat('All'); setGuests(0); }} style={{ marginTop: 8 }} />} />}
    />
  );
}

const s = StyleSheet.create({
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cityPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: 12, height: 34, borderWidth: 1, borderColor: colors.line },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: 18, height: 56, ...shadow },
  searchInput: { flex: 1, fontFamily: font.medium, fontSize: 15, color: colors.ink, height: '100%' },
  tools: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  guests: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.card, borderRadius: radius.md, paddingLeft: 14, paddingRight: 6, height: 46, borderWidth: 1, borderColor: colors.line },
  step: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.chip, alignItems: 'center', justifyContent: 'center' },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.card, borderRadius: radius.md, paddingHorizontal: 12, height: 46, borderWidth: 1, borderColor: colors.line, maxWidth: 170 },
});
