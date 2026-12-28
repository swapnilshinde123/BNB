import { Image } from 'expo-image';
import { images } from '@/assets';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { markWelcomed } from '@/saved';
import { colors, radius } from '@/theme';
import { Button, T } from '@/ui';

const SLIDES = [
  { title: 'Stay a little.\nLive a lot.', text: 'Handpicked homestays and villas across Pune, hosted by real people who care.' },
  { title: 'Real homes,\nhonest prices.', text: 'See the full price before you request a stay. No surprises at check-in.' },
  { title: 'Your host is\none tap away.', text: 'Request your dates in a few taps and talk to your host directly on WhatsApp.' },
];

export default function Welcome() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const list = useRef<FlatList>(null);
  const done = () => {
    markWelcomed();
    router.replace('/(tabs)');
  };
  const next = () => {
    if (page >= SLIDES.length - 1) return done();
    list.current?.scrollToIndex({ index: page + 1 });
    setPage(page + 1);
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <Image alt="" source={images.welcome} style={[s.hero, { height: 420 + insets.top }]} contentFit="cover" />
      <View style={[s.top, { top: insets.top + 12 }]}>
        <View style={s.logoPill}><Image alt="Gomzo" source={images.wordmark} style={{ width: 96, height: 25 }} contentFit="contain" /></View>
        <Pressable onPress={done} hitSlop={12} accessibilityRole="button"><T weight="bold" color="#fff" style={s.skip}>Skip</T></Pressable>
      </View>
      <View style={s.sheet}>
        <FlatList ref={list} data={SLIDES} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={(_, i) => String(i)}
          onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          onScroll={(e) => { const p = Math.round(e.nativeEvent.contentOffset.x / width); if (p !== page) setPage(p); }} scrollEventThrottle={64}
          renderItem={({ item }) => (
            <View style={{ width, paddingHorizontal: 28, paddingTop: 30, gap: 12 }}>
              <T weight="extrabold" size={34} style={{ lineHeight: 40, letterSpacing: -0.5 }}>{item.title}</T>
              <T size={16} color={colors.inkSoft} style={{ lineHeight: 24 }}>{item.text}</T>
            </View>
          )} />
        <View style={[s.bottom, { paddingBottom: insets.bottom + 20 }]}>
          <View style={s.dots}>{SLIDES.map((_, i) => <View key={i} style={[s.dot, i === page && s.dotOn]} />)}</View>
          <Button label={page < SLIDES.length - 1 ? 'Next' : 'Start exploring'} onPress={next} style={{ flex: 1, marginLeft: 24 }} />
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { position: 'absolute', top: 0, left: 0, right: 0 },
  top: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  logoPill: { backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: radius.pill, paddingHorizontal: 14, paddingVertical: 8 },
  skip: { textShadowColor: 'rgba(0,0,0,0.35)', textShadowRadius: 6 },
  sheet: { flex: 1, marginTop: 380, backgroundColor: colors.paper, borderTopLeftRadius: 32, borderTopRightRadius: 32 },
  bottom: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 28 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.line },
  dotOn: { width: 24, backgroundColor: colors.accent },
});
