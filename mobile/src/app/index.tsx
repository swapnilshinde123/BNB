import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { wordmark } from '@/assets';
import { welcomed } from '@/saved';
import { colors } from '@/theme';
import { Screen, T } from '@/ui';

// Splash: the Gomzo tile, then the welcome slides on first launch or Explore after that.
export default function Splash() {
  const go = () => welcomed().then((seen) => router.replace(seen ? '/(tabs)' : '/welcome'));
  useEffect(() => {
    const t = setTimeout(go, 1400);
    return () => clearTimeout(t);
  }, []);
  return (
    <Screen>
      <Pressable accessibilityLabel="Gomzo, loading" onPress={go} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 132, height: 132, borderRadius: 40, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 20px 50px rgba(60,80,90,0.16)' }}>
          <Image alt="" source={wordmark} style={{ width: 104, height: 27 }} contentFit="contain" />
        </View>
        <T s={21} w={700} ls={-0.3} style={{ marginTop: 26 }}>A little escape.</T>
        <T s={17} c={colors.ink2} style={{ marginTop: 4 }}>A lot like home.</T>
      </Pressable>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 64, flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
        {[colors.green, 'rgba(31,59,47,0.35)', 'rgba(31,59,47,0.15)'].map((c) => (
          <View key={c} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} />
        ))}
      </View>
    </Screen>
  );
}
