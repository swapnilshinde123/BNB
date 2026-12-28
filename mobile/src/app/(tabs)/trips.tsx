import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { openSite } from '@/api';
import { colors, radius } from '@/theme';
import { Button, T } from '@/ui';

const STEPS: [keyof typeof Feather.glyphMap, string, string][] = [
  ['calendar', 'Request your dates', 'Pick a home and send a request. Your host reviews it and replies.'],
  ['check-circle', 'Get confirmed', 'You get an email when your host accepts, with the next steps.'],
  ['key', 'Check in', 'Your trip shows the details you need for your stay.'],
];

// Trips live in the signed-in Gomzo account; they open in a secure browser so Google sign-in and payments work as on the site.
export default function Trips() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 16, gap: 18, paddingBottom: 40 }}>
      <View style={{ gap: 4 }}><T weight="extrabold" size={28}>Trips</T><T color={colors.inkSoft}>Your requests, upcoming and past stays</T></View>
      <View style={s.card}>
        <View style={s.icon}><Feather name="briefcase" size={24} color={colors.green} /></View>
        <T weight="bold" size={19}>See your bookings</T>
        <T color={colors.inkSoft}>Sign in with the Google account you booked with to see requests, payments, check-in details and receipts.</T>
        <Button label="Open my trips" icon="arrow-up-right" onPress={() => openSite('/my-bookings')} style={{ marginTop: 6, alignSelf: 'stretch' }} />
      </View>
      <T weight="bold" size={18}>How booking works</T>
      <View style={{ gap: 12 }}>
        {STEPS.map(([icon, title, text], i) => (
          <View key={title} style={s.step}>
            <View style={s.num}><T weight="bold" color="#fff" size={14}>{i + 1}</T></View>
            <View style={{ flex: 1, gap: 2 }}><View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Feather name={icon} size={16} color={colors.green} /><T weight="bold">{title}</T></View><T size={14} color={colors.inkSoft}>{text}</T></View>
          </View>
        ))}
      </View>
      <Pressable onPress={() => router.navigate('/(tabs)')} style={s.link}><T weight="bold" color={colors.green}>Find a place to stay</T><Feather name="arrow-right" size={18} color={colors.green} /></Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, gap: 8, borderWidth: 1, borderColor: colors.line },
  icon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.chip, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  step: { flexDirection: 'row', gap: 14, alignItems: 'flex-start', backgroundColor: colors.card, borderRadius: radius.md, padding: 16, borderWidth: 1, borderColor: colors.line },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  link: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
});
