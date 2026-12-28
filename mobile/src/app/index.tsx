import { router } from 'expo-router';
import { createElement, useEffect, useMemo, useRef } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { WebView } from 'react-native-webview';
import { logoPage } from '@/logoAnim';
import { welcomed } from '@/saved';
import { Screen } from '@/ui';

// Splash: Gomzo's original logo animation on the app background, no tile behind it.
// Leaves 0.7 s after the animation ends (never before 3 s, never after 5 s); a tap skips it.
const HOLD = 700;
const MIN = 3000;
const MAX = 5000;

export default function Splash() {
  const still = useReducedMotion();
  const html = useMemo(() => logoPage(still), [still]);
  const t0 = useRef(0);
  const left = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const go = () => {
    if (left.current) return;
    left.current = true;
    welcomed().then((seen) => router.replace(seen ? '/(tabs)' : '/welcome'));
  };
  const leaveAt = (ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(go, Math.max(0, ms - (Date.now() - t0.current)));
  };
  const onMessage = (m: string) => {
    if (m === 'tap') return go();
    if (m === 'done') leaveAt(Math.min(MAX, Math.max(still ? 900 : MIN, Date.now() - t0.current + HOLD)));
  };

  useEffect(() => {
    t0.current = Date.now();
    leaveAt(MAX + 1500);
    if (Platform.OS !== 'web') return () => void (timer.current && clearTimeout(timer.current));
    const on = (e: MessageEvent) => e.data?.gomzo && onMessage(e.data.gomzo);
    window.addEventListener('message', on);
    return () => {
      window.removeEventListener('message', on);
      if (timer.current) clearTimeout(timer.current);
    };
    // Runs once on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Screen>
      <Pressable accessibilityRole="image" accessibilityLabel="Gomzo, loading" onPress={go} style={styles.fill}>
        <View style={styles.fill} pointerEvents={Platform.OS === 'web' ? 'none' : 'auto'}>
          {Platform.OS === 'web' ? (
            createElement('iframe', { srcDoc: html, title: 'Gomzo', style: { border: 0, width: '100%', height: '100%', background: 'transparent' } })
          ) : (
            <WebView
              source={{ html }}
              originWhitelist={['*']}
              style={styles.web}
              containerStyle={styles.web}
              scrollEnabled={false}
              bounces={false}
              overScrollMode="never"
              showsVerticalScrollIndicator={false}
              showsHorizontalScrollIndicator={false}
              onMessage={(e) => onMessage(e.nativeEvent.data)}
              androidLayerType="hardware"
            />
          )}
        </View>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  web: { flex: 1, backgroundColor: 'transparent' },
});
