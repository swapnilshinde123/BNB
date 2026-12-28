import { Tabs } from 'expo-router';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/icon';
import { colors, glass } from '@/theme';

const ICON: Record<string, [IconName, string]> = {
  index: ['search', 'Explore'],
  saved: ['heart', 'Saved'],
  trips: ['trips', 'Trips'],
  inbox: ['chat', 'Inbox'],
  profile: ['user', 'Profile'],
};

// Floating frosted tab bar from the design: five icons, the open tab on a dark pill.
function Bar({ state, go }: { state: { index: number; routes: { key: string; name: string }[] }; go: (key: string) => void }) {
  const i = useSafeAreaInsets();
  return (
    <View
      style={[
        glass,
        { position: 'absolute', left: 22, right: 22, bottom: Math.max(i.bottom, 12) + 14, height: 60, borderRadius: 30, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
      ]}
    >
      {state.routes.map((r, n) => {
        const on = n === state.index;
        const [icon, label] = ICON[r.name] || ['search', r.name];
        return (
          <Pressable
            key={r.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
            onPress={() => go(r.key)}
            style={{ flex: 1, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.ink : 'transparent' }}
          >
            <Icon name={icon} size={24} color={on ? '#fff' : '#3f4541'} width={on ? 2.1 : 1.8} />
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <Bar state={p.state} go={p.navigateToTab} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: 'transparent' } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="saved" />
      <Tabs.Screen name="trips" />
      <Tabs.Screen name="inbox" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
