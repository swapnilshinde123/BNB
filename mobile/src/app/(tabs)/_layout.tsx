import { Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DepthHost, haptic } from '@/anim';
import { Icon, type IconName } from '@/icon';
import { colors, glass } from '@/theme';

const ICON: Record<string, [IconName, string]> = {
  index: ['search', 'Explore'],
  saved: ['heart', 'Saved'],
  trips: ['trips', 'Trips'],
  inbox: ['chat', 'Inbox'],
  profile: ['user', 'Profile'],
};
const PILL = { damping: 22, stiffness: 260 };

function TabIcon({ name, on, pos, index }: { name: IconName; on: boolean; pos: { value: number }; index: number }) {
  // How close the moving pill is to this tab, 1 when it sits right on it.
  const near = useDerivedValue(() => Math.max(0, 1 - Math.abs(pos.value - index)));
  const a = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.08 * near.value }] }));
  const white = useAnimatedStyle(() => ({ opacity: near.value }));
  const dark = useAnimatedStyle(() => ({ opacity: 1 - near.value }));
  return (
    <Animated.View style={[{ width: 24, height: 24 }, a]}>
      <Animated.View style={[{ position: 'absolute' }, dark]}>
        <Icon name={name} size={24} color="#3f4541" width={1.8} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute' }, white]}>
        <Icon name={name} size={24} color="#fff" width={on ? 2.1 : 1.8} />
      </Animated.View>
    </Animated.View>
  );
}

// Floating frosted tab bar: a dark pill slides under the open tab on a spring.
function Bar({ state, go }: { state: { index: number; routes: { key: string; name: string }[] }; go: (key: string) => void }) {
  const i = useSafeAreaInsets();
  const still = useReducedMotion();
  const [w, setW] = useState(0);
  const pos = useSharedValue(state.index);
  useEffect(() => {
    pos.set(still ? state.index : withSpring(state.index, PILL));
  }, [state.index, still, pos]);
  const seg = w / Math.max(1, state.routes.length);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: pos.value * seg }], backgroundColor: interpolateColor(Math.abs(pos.value - Math.round(pos.value)), [0, 0.5], [colors.ink, '#2c322f']) }));
  return (
    <View style={[glass, { position: 'absolute', left: 22, right: 22, bottom: Math.max(i.bottom, 12) + 14, height: 60, borderRadius: 30, paddingHorizontal: 6, justifyContent: 'center' }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w ? <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: seg, height: 48, borderRadius: 24 }, pill]} /> : null}
        {state.routes.map((r, n) => {
          const on = n === state.index;
          const [icon, label] = ICON[r.name] || ['search', r.name];
          return (
            <Pressable
              key={r.key}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: on }}
              onPress={() => {
                if (!on) haptic.tick();
                go(r.key);
              }}
              style={{ flex: 1, height: 48, alignItems: 'center', justifyContent: 'center' }}
            >
              <TabIcon name={icon} on={on} pos={pos} index={n} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <DepthHost>
      <Tabs tabBar={(p) => <Bar state={p.state} go={p.navigateToTab} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' }, animation: 'fade', transitionSpec: { animation: 'timing', config: { duration: 200 } } }}>
        <Tabs.Screen name="index" />
        <Tabs.Screen name="saved" />
        <Tabs.Screen name="trips" />
        <Tabs.Screen name="inbox" />
        <Tabs.Screen name="profile" />
      </Tabs>
    </DepthHost>
  );
}
