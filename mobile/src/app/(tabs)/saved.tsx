import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getHomes, Home } from '@/api';
import { useSaved } from '@/saved';
import { colors } from '@/theme';
import { Button, Empty, HomeCard, Loading, T } from '@/ui';

export default function Saved() {
  const insets = useSafeAreaInsets();
  const { ids } = useSaved();
  const [homes, setHomes] = useState<Home[] | null>(null);
  useEffect(() => {
    getHomes().then(setHomes).catch(() => setHomes([]));
  }, []);
  const list = (homes || []).filter((h) => ids.includes(h.id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  if (!homes) return <View style={{ flex: 1, paddingTop: insets.top }}><Loading /></View>;
  return (
    <FlatList
      style={{ flex: 1, backgroundColor: colors.paper }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 16, gap: 18, paddingBottom: 40, flexGrow: 1 }}
      data={list}
      keyExtractor={(h) => h.id}
      ListHeaderComponent={<View style={{ gap: 4 }}><T weight="extrabold" size={28}>Saved</T><T color={colors.inkSoft}>{list.length ? `${list.length} ${list.length === 1 ? 'home' : 'homes'} you liked` : 'Homes you like, in one place'}</T></View>}
      renderItem={({ item }) => <HomeCard home={item} />}
      ListEmptyComponent={<Empty icon="heart" title="No saved homes yet" text="Tap the heart on any home to keep it here for later." action={<Button label="Explore homes" onPress={() => router.navigate('/(tabs)')} style={{ marginTop: 8 }} />} />}
    />
  );
}
