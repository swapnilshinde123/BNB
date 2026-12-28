import { Feather, Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { Home, img, money } from './api';
import { useSaved } from './saved';
import { colors, font, radius, shadow } from './theme';

export function T({ style, children, weight = 'regular', size = 15, color = colors.ink, lines }: {
  style?: StyleProp<TextStyle>; children: ReactNode; weight?: keyof typeof font; size?: number; color?: string; lines?: number;
}) {
  return <Text numberOfLines={lines} style={[{ fontFamily: font[weight], fontSize: size, color, lineHeight: Math.round(size * 1.38) }, style]}>{children}</Text>;
}

export function Button({ label, onPress, kind = 'primary', icon, style, disabled }: {
  label: string; onPress: () => void; kind?: 'primary' | 'outline' | 'accent'; icon?: keyof typeof Feather.glyphMap; style?: StyleProp<ViewStyle>; disabled?: boolean;
}) {
  const bg = kind === 'primary' ? colors.green : kind === 'accent' ? colors.accent : colors.card;
  const fg = kind === 'outline' ? colors.ink : '#fff';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, kind === 'outline' && s.btnOutline, style]}>
      {icon && <Feather name={icon} size={18} color={fg} />}
      <T weight="bold" size={16} color={fg}>{label}</T>
    </Pressable>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress: () => void; icon?: keyof typeof Feather.glyphMap }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!active }} onPress={onPress}
      style={[s.chip, active && { backgroundColor: colors.green, borderColor: colors.green }]}>
      {icon && <Feather name={icon} size={15} color={active ? '#fff' : colors.ink} />}
      <T weight="semibold" size={14} color={active ? '#fff' : colors.ink}>{label}</T>
    </Pressable>
  );
}

export function Heart({ id, size = 20, floating }: { id: string; size?: number; floating?: boolean }) {
  const { isSaved, toggle } = useSaved();
  const on = isSaved(id);
  return (
    <Pressable hitSlop={10} accessibilityRole="button" accessibilityLabel={on ? 'Remove from saved' : 'Save this home'} onPress={() => toggle(id)}
      style={floating ? s.heart : undefined}>
      <Ionicons name={on ? 'heart' : 'heart-outline'} size={size} color={on ? colors.accent : colors.ink} />
    </Pressable>
  );
}

export function Rating({ home, size = 14 }: { home: Home; size?: number }) {
  if (!home.reviews) return <T size={size} weight="semibold" color={colors.accent}>New</T>;
  return <T size={size} weight="semibold">★ {home.rating} <T size={size} color={colors.inkSoft}>({home.reviews})</T></T>;
}

export function HomeCard({ home, wide = true }: { home: Home; wide?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={home.name} onPress={() => router.push({ pathname: '/home/[id]', params: { id: home.id } })}
      style={({ pressed }) => [s.card, !wide && { width: 260 }, pressed && { transform: [{ scale: 0.985 }] }]}>
      <View>
        <Image alt={home.name} source={img(home.image, 900)} style={[s.cardImg, !wide && { height: 170 }]} contentFit="cover" transition={200} />
        {!!home.offerPercent && <View style={s.badge}><T size={12} weight="bold" color="#fff">{home.offerPercent}% off</T></View>}
        <Heart id={home.id} floating />
      </View>
      <View style={{ padding: 14, gap: 3 }}>
        <View style={s.row}><T weight="bold" size={16} lines={1} style={{ flex: 1 }}>{home.name}</T><Rating home={home} /></View>
        <T size={14} color={colors.inkSoft} lines={1}>{home.type} · {home.area}{home.city ? ', ' + home.city : ''}</T>
        <T size={14} color={colors.inkSoft}>{home.guests} guests · {home.beds} {home.beds === 1 ? 'bed' : 'beds'} · {home.baths} {home.baths === 1 ? 'bath' : 'baths'}</T>
        <T size={15} weight="bold" style={{ marginTop: 4 }}>{money(home.price)} <T size={14} color={colors.inkSoft}>night</T></T>
      </View>
    </Pressable>
  );
}

export function Loading({ label = 'Loading homes…' }: { label?: string }) {
  return <View style={s.center}><ActivityIndicator color={colors.green} /><T color={colors.inkSoft} style={{ marginTop: 10 }}>{label}</T></View>;
}

export function Empty({ icon, title, text, action }: { icon: keyof typeof Feather.glyphMap; title: string; text: string; action?: ReactNode }) {
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}><Feather name={icon} size={26} color={colors.green} /></View>
      <T weight="bold" size={19} style={{ textAlign: 'center' }}>{title}</T>
      <T color={colors.inkSoft} style={{ textAlign: 'center', maxWidth: 300 }}>{text}</T>
      {action}
    </View>
  );
}

const s = StyleSheet.create({
  btn: { minHeight: 54, borderRadius: radius.md, paddingHorizontal: 20, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center' },
  btnOutline: { borderWidth: 1, borderColor: colors.line },
  chip: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 14, height: 40, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  heart: { position: 'absolute', top: 12, right: 12, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, overflow: 'hidden', ...shadow },
  cardImg: { width: '100%', height: 220, backgroundColor: colors.chip },
  badge: { position: 'absolute', top: 12, left: 12, backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 60, paddingHorizontal: 24 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.chip, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
