import type { ComponentRef } from 'react';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { photos } from '@/assets';
import { Icon } from '@/icon';
import { markWelcomed } from '@/saved';
import { colors } from '@/theme';
import { Btn, Logo, Screen, T, Tap, useEdges } from '@/ui';

const SLIDES = [
  { photo: photos.living, title: 'Whole homes, with a real host', text: 'Ask to book for free. Pay only after your host says yes.' },
  { photo: photos.sofa, title: 'Chat with your host in the app', text: 'Ask anything before you book. Your host can share their number in the chat.' },
  { photo: photos.chairs, title: 'Pay safely, cancel free', text: 'Your money moves only after the host accepts. Plans change? Cancel free until 24 hours before check-in.' },
];

function Overlay({ i }: { i: number }) {
  const card = { position: 'absolute' as const, left: 16, right: 16, bottom: 16, gap: 6, padding: 12, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.94)' };
  if (i === 0)
    return (
      <View style={{ position: 'absolute', left: 16, bottom: 16, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingLeft: 8, paddingRight: 14, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.92)' }}>
        <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: colors.greenTint, alignItems: 'center', justifyContent: 'center' }}>
          <T w={800} c={colors.green}>H</T>
        </View>
        <View>
          <T s={14} w={700}>Harsh, your host</T>
          <T s={13} c={colors.ink2}>Replies in about an hour</T>
        </View>
      </View>
    );
  if (i === 1)
    return (
      <View style={card}>
        <View style={{ alignSelf: 'flex-end', maxWidth: '78%', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18, backgroundColor: colors.green }}>
          <T s={14} lh={19} c="#fff">Hi! Is early check-in possible on Friday?</T>
        </View>
        <View style={{ alignSelf: 'flex-start', maxWidth: '78%', paddingVertical: 8, paddingHorizontal: 12, borderRadius: 18, backgroundColor: 'rgba(29,33,31,0.07)' }}>
          <T s={14} lh={19}>Sure, 11 AM works. Here’s my number: 98xxx xxx10</T>
        </View>
        <T s={13} c={colors.ink2} align="center">Harsh replied in 4 min</T>
      </View>
    );
  return (
    <View style={card}>
      {[
        ['shield', 'Pay after the host says yes'],
        ['cal', 'Free cancel till 24 h before'],
        ['card', 'UPI or any card'],
      ].map(([ic, t]) => (
        <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name={ic as 'card'} size={18} />
          <T s={15} w={700} style={{ flex: 1 }}>{t}</T>
          <Icon name="check" size={18} color={colors.green} width={2.4} />
        </View>
      ))}
    </View>
  );
}

export default function Welcome() {
  const { width } = useWindowDimensions();
  const e = useEdges();
  const [page, setPage] = useState(0);
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const go = (path: '/signup' | '/signin' | '/(tabs)') => {
    markWelcomed();
    router.replace(path);
  };
  const to = (n: number) => {
    setPage(n);
    pager.current?.scrollTo({ x: n * width, animated: true });
  };

  return (
    <Screen>
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(ev) => setPage(Math.round(ev.nativeEvent.contentOffset.x / width))}
        style={{ flex: 1 }}
      >
        {SLIDES.map((s, i) => (
          <View key={s.title} style={{ width }}>
            <View style={{ marginTop: 12, marginHorizontal: 12, height: 410, borderRadius: 40, overflow: 'hidden' }}>
              <Image alt="" source={s.photo} style={{ width: '100%', height: '100%' }} contentFit="cover" accessibilityLabel="A room in a Gomzo home" />
              <LinearGradient colors={['rgba(0,0,0,0.25)', 'rgba(0,0,0,0)']} locations={[0, 0.3]} style={{ position: 'absolute', inset: 0 }} />
              <View style={{ position: 'absolute', left: 16, top: e.top - 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 16, backgroundColor: '#fff' }}>
                <Logo h={22} />
              </View>
              <View style={{ position: 'absolute', right: 16, top: e.top - 8, flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.92)' }}>
                <Icon name="pin" size={16} />
                <T s={14} w={700}>English</T>
              </View>
              <Overlay i={i} />
            </View>
            <View style={{ marginTop: 16, paddingHorizontal: 16 }}>
              <Tap label={`Page ${i + 1} of 3, next`} onPress={() => to((i + 1) % 3)} style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center', height: 24 }}>
                {[0, 1, 2].map((d) => (
                  <View key={d} style={{ width: d === page ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: d === page ? colors.ink : 'rgba(29,33,31,0.2)' }} />
                ))}
              </Tap>
              <T s={28} lh={34} w={800} ls={-0.6} align="center" style={{ marginTop: 16 }}>{s.title}</T>
              <T s={16} lh={23} c={colors.ink2} align="center" style={{ marginTop: 8, marginHorizontal: 12 }}>{s.text}</T>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={{ paddingHorizontal: 16, paddingBottom: e.bottom, gap: 10 }}>
        <Btn label="Create account" onPress={() => go('/signup')} />
        <Btn label="I have an account" kind="solid" onPress={() => go('/signin')} />
        <Btn label="Look around first" kind="link" h={44} s={16} onPress={() => go('/(tabs)')} />
      </View>
    </Screen>
  );
}
