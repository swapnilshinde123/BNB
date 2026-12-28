import { Feather } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { images } from '@/assets';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { INSTAGRAM, openSite, whatsapp } from '@/api';
import { colors, radius } from '@/theme';
import { Button, T } from '@/ui';

type Row = [keyof typeof Feather.glyphMap, string, () => void];

export default function Profile() {
  const insets = useSafeAreaInsets();
  const groups: [string, Row[]][] = [
    ['Your account', [
      ['briefcase', 'My trips', () => openSite('/my-bookings')],
      ['user', 'Account and sign-in', () => openSite('/login')],
    ]],
    ['Hosting', [
      ['home', 'List your property on Gomzo', () => openSite('/list-your-property')],
      ['grid', 'Host dashboard', () => Linking.openURL('https://admin.gomzo.co/host')],
    ]],
    ['Help', [
      ['message-circle', 'WhatsApp Gomzo support', () => Linking.openURL(whatsapp('Hi Gomzo, I need help with the app.'))],
      ['help-circle', 'How Gomzo works', () => openSite('/how-it-works')],
      ['book-open', 'FAQ', () => openSite('/faq')],
      ['instagram', 'Gomzo on Instagram', () => Linking.openURL(INSTAGRAM)],
    ]],
    ['Legal', [
      ['file-text', 'Terms', () => openSite('/terms')],
      ['lock', 'Privacy', () => openSite('/privacy')],
    ]],
  ];
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ padding: 20, paddingTop: insets.top + 16, gap: 18, paddingBottom: 40 }}>
      <T weight="extrabold" size={28}>Profile</T>
      <View style={s.hero}>
        <Image alt="Gomzo" source={images.icon} style={s.logo} />
        <View style={{ flex: 1, gap: 2 }}><T weight="bold" size={17}>Welcome to Gomzo</T><T size={14} color={colors.inkSoft}>Sign in to request stays and see your trips.</T></View>
      </View>
      <Button label="Sign in with Google" icon="log-in" onPress={() => openSite('/login')} />
      {groups.map(([title, rows]) => (
        <View key={title} style={{ gap: 8 }}>
          <T size={12} weight="bold" color={colors.muted} style={{ letterSpacing: 1, textTransform: 'uppercase' }}>{title}</T>
          <View style={s.group}>
            {rows.map(([icon, label, go], i) => (
              <Pressable key={label} onPress={go} accessibilityRole="button" style={({ pressed }) => [s.row, i > 0 && s.rowLine, pressed && { backgroundColor: colors.chip }]}>
                <Feather name={icon} size={19} color={colors.green} /><T weight="semibold" style={{ flex: 1 }}>{label}</T><Feather name="chevron-right" size={18} color={colors.muted} />
              </Pressable>
            ))}
          </View>
        </View>
      ))}
      <T size={12} color={colors.muted} style={{ textAlign: 'center' }}>Gomzo {Constants.expoConfig?.version || ''} · Stay a Little. Live a Lot.</T>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  hero: { flexDirection: 'row', gap: 14, alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.lg, padding: 16, borderWidth: 1, borderColor: colors.line },
  logo: { width: 56, height: 56, borderRadius: 16 },
  group: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingHorizontal: 16, minHeight: 56 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.line },
});
