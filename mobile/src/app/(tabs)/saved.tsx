import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { getHomes, img, money, type Home } from '@/api';
import { ratingText } from '@/filter';
import { Icon } from '@/icon';
import { useSaved } from '@/saved';
import { colors, solid } from '@/theme';
import { Empty, Page, T, Tap } from '@/ui';
import { SkelRows } from '@/anim';

export default function Saved() {
  const { ids, toggle } = useSaved();
  const [homes, setHomes] = useState<Home[] | null>(null);
  useEffect(() => {
    getHomes().then(setHomes).catch(() => setHomes([]));
  }, []);
  const list = homes ? ids.map((id) => homes.find((h) => h.id === id)).filter((h): h is Home => !!h) : [];
  return (
    <Page bottom={130}>
      <T s={32} w={800} ls={-0.8} style={{ marginTop: 4 }}>Saved</T>
      <T s={15} c={colors.ink2} style={{ marginTop: 4 }}>
        {list.length ? `${list.length} ${list.length === 1 ? 'home' : 'homes'} · tap one to see dates and price` : 'Tap the heart on a home to keep it here'}
      </T>
      {!homes ? <SkelRows photo={84} /> : null}
      {homes && !list.length ? <Empty title="Nothing saved yet" text="Save homes you like and compare them later." action="Explore homes" onPress={() => router.navigate('/(tabs)')} /> : null}
      <View style={{ gap: 8, marginTop: 14 }}>
        {list.map((h) => (
          <Tap key={h.id} label={h.name} onPress={() => router.push(`/home/${h.id}`)} style={[solid, { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 26 }]}>
            <Image alt="" source={img(h.image, 300)} style={{ width: 76, height: 76, borderRadius: 20 }} contentFit="cover" />
            <View style={{ flex: 1, minWidth: 0 }}>
              <T s={16} w={700} lines={1}>{h.name}</T>
              <T s={13} c={colors.ink2} lines={1}>{h.area} · {money(h.price)} night</T>
              <T s={13}>{ratingText(h)}</T>
            </View>
            <Tap label="Remove from saved" onPress={() => toggle(h.id)} style={{ padding: 10 }}>
              <Icon name="heart" size={20} color="#d8452f" fill="#d8452f" />
            </Tap>
          </Tap>
        ))}
      </View>
    </Page>
  );
}
