import { Feather } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { colors, font } from '@/theme';

function icon(name: keyof typeof Feather.glyphMap) {
  function TabIcon({ color, size }: { color: unknown; size: number }) {
    return <Feather name={name} size={size - 2} color={String(color)} />;
  }
  return TabIcon;
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.green,
      tabBarInactiveTintColor: colors.muted,
      tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 12 },
      tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line, height: 64 },
      sceneStyle: { backgroundColor: colors.paper },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Explore', tabBarIcon: icon('search') }} />
      <Tabs.Screen name="saved" options={{ title: 'Saved', tabBarIcon: icon('heart') }} />
      <Tabs.Screen name="trips" options={{ title: 'Trips', tabBarIcon: icon('briefcase') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('user') }} />
    </Tabs>
  );
}
