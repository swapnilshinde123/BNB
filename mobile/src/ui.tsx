import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bg, wordmark } from '@/assets';
import { Icon, type IconName } from '@/icon';
import { colors, font, glass, solid, type Weight } from '@/theme';

/** Design spacing: 54 px from the top of a 390×844 screen, 30 px above the bottom. */
export function useEdges() {
  const i = useSafeAreaInsets();
  return { top: Math.max(i.top + 8, 54), bottom: Math.max(i.bottom + 14, 30) };
}

type TProps = {
  children: ReactNode;
  s?: number;
  w?: Weight;
  c?: string;
  lh?: number;
  ls?: number;
  align?: 'left' | 'center' | 'right';
  lines?: number;
  u?: boolean;
  strike?: boolean;
  style?: StyleProp<TextStyle>;
  onPress?: () => void;
};

export function T({ children, s = 15, w = 400, c = colors.ink, lh, ls, align, lines, u, strike, style, onPress }: TProps) {
  return (
    <Text
      onPress={onPress}
      numberOfLines={lines}
      style={[
        {
          fontFamily: font[w],
          fontSize: s,
          color: c,
          lineHeight: lh ?? Math.round(s * 1.27),
          letterSpacing: ls,
          textAlign: align,
          textDecorationLine: u ? 'underline' : strike ? 'line-through' : undefined,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** The sky-to-sand page every screen sits on. */
export function Screen({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ flex: 1, backgroundColor: '#e4ecf1' }, style]}>
      <Image alt="" source={bg} style={StyleSheet.absoluteFill} contentFit="fill" />
      {children}
    </View>
  );
}

/** A screen with the design's 54 px top and 16 px sides, scrolling when the content is taller. */
export function Page({ children, bottom = 40, scroll = true }: { children: ReactNode; bottom?: number; scroll?: boolean }) {
  const e = useEdges();
  const pad = { paddingTop: e.top, paddingHorizontal: 16, paddingBottom: bottom };
  return (
    <Screen>
      {scroll ? (
        <ScrollView contentContainerStyle={pad} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, pad]}>{children}</View>
      )}
    </Screen>
  );
}

export const Glass = ({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[glass, style]}>{children}</View>
);
export const Solid = ({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[solid, style]}>{children}</View>
);

const APressable = Animated.createAnimatedComponent(Pressable);
// Every tap target dips to 97% while pressed and springs back, the same way across the app.
export function Tap({ children, onPress, style, label }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; label?: string }) {
  const still = useReducedMotion();
  const k = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: k.value }], opacity: 0.88 + 0.12 * Math.min(1, (k.value - 0.97) / 0.03) }));
  return (
    <APressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onPressIn={() => onPress && !still && k.set(withSpring(0.97, { damping: 20, stiffness: 420 }))}
      onPressOut={() => k.set(withSpring(1, { damping: 15, stiffness: 260 }))}
      style={[style, a]}
    >
      {children}
    </APressable>
  );
}

export function IconBtn({
  icon,
  onPress,
  label,
  size = 48,
  r = 16,
  kind = 'solid',
  iconSize = 20,
  dot,
}: {
  icon: IconName;
  onPress?: () => void;
  label: string;
  size?: number;
  r?: number;
  kind?: 'solid' | 'glass' | 'grey';
  iconSize?: number;
  dot?: boolean;
}) {
  const base = kind === 'glass' ? glass : kind === 'grey' ? { backgroundColor: colors.fill } : solid;
  return (
    <Tap label={label} onPress={onPress} style={[base, { width: size, height: size, borderRadius: r, alignItems: 'center', justifyContent: 'center' }]}>
      <Icon name={icon} size={iconSize} />
      {dot ? <View style={styles.dot} /> : null}
    </Tap>
  );
}

export const Back = ({ onPress }: { onPress?: () => void }) => (
  <IconBtn icon="back" label="Back" onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace('/(tabs)')))} />
);

export const Bell = () => <IconBtn icon="bell" iconSize={21} label="Notifications, 2 new" dot onPress={() => router.push('/alerts')} />;

type BtnKind = 'green' | 'solid' | 'black' | 'white' | 'grey' | 'danger' | 'link';
export function Btn({
  label,
  onPress,
  kind = 'green',
  h = 56,
  s = 17,
  icon,
  style,
  busy,
  done,
}: {
  label: string;
  onPress?: () => void;
  kind?: BtnKind;
  h?: number;
  s?: number;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  busy?: boolean;
  done?: boolean;
}) {
  const look: Record<BtnKind, [ViewStyle, string]> = {
    green: [{ backgroundColor: colors.green }, '#fff'],
    solid: [solid, colors.ink],
    black: [{ backgroundColor: '#000' }, '#fff'],
    white: [{ backgroundColor: '#fff', borderWidth: 1, borderColor: 'rgba(29,33,31,0.14)' }, colors.ink],
    grey: [{ backgroundColor: colors.fill }, colors.ink],
    danger: [{ backgroundColor: colors.dangerBg }, colors.dangerInk],
    link: [{}, colors.green],
  };
  const [bgStyle, fg] = look[kind];
  return (
    <Tap
      label={label}
      onPress={busy || done ? undefined : onPress}
      style={[bgStyle, { height: h, borderRadius: h / 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 22 }, style]}
    >
      {busy ? <ActivityIndicator color={fg} /> : done ? <Icon name="check" size={20} color={fg} /> : icon ? <Icon name={icon} size={20} color={fg} /> : null}
      <T s={s} w={700} c={fg}>
        {label}
      </T>
    </Tap>
  );
}

export function Tag({ label, kind = 'amber' }: { label: string; kind?: 'amber' | 'green' | 'white' | 'dark' }) {
  const m = {
    amber: [colors.amber, colors.amberInk],
    green: [colors.greenTint, colors.greenInk],
    white: ['#fff', colors.ink],
    dark: ['rgba(29,33,31,0.72)', '#fff'],
  }[kind];
  return (
    <View style={{ alignSelf: 'flex-start', height: 26, paddingHorizontal: 11, borderRadius: 13, backgroundColor: m[0], justifyContent: 'center' }}>
      <T s={13} w={800} c={m[1]}>
        {label}
      </T>
    </View>
  );
}

/** Rounded pill: black when chosen, frosted white otherwise. */
export function Pill({ label, active, icon, onPress, h = 36, iconSize = 16 }: { label: string; active?: boolean; icon?: IconName; onPress?: () => void; h?: number; iconSize?: number }) {
  return (
    <Tap
      label={label}
      onPress={onPress}
      style={[
        active ? { backgroundColor: colors.ink } : solid,
        { height: h, borderRadius: h / 2, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 6 },
      ]}
    >
      {icon ? <Icon name={icon} size={iconSize} color={active ? '#fff' : colors.ink} /> : null}
      <T s={14} w={active ? 700 : 600} c={active ? '#fff' : colors.ink}>
        {label}
      </T>
    </Tap>
  );
}

export function TopBar({ title, right, onBack }: { title?: string; right?: ReactNode; onBack?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Back onPress={onBack} />
      <T s={17} w={700} style={{ flex: 1 }}>
        {title ?? ''}
      </T>
      {right}
    </View>
  );
}

export function Steps({ step, label }: { step: 1 | 2 | 3; label: string }) {
  return (
    <View style={{ marginTop: 14 }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {[1, 2, 3].map((n) => (
          <View key={n} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: n <= step ? colors.green : colors.line }} />
        ))}
      </View>
      <T s={13} w={600} c={colors.ink2} style={{ marginTop: 6 }}>
        {label}
      </T>
    </View>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  help,
  right,
  left,
  keyboardType,
  h = 54,
  r = 18,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  placeholder?: string;
  help?: string;
  right?: ReactNode;
  left?: ReactNode;
  keyboardType?: KeyboardTypeOptions;
  h?: number;
  r?: number;
}) {
  return (
    <View style={{ gap: 6 }}>
      <T s={13} w={700} c={colors.ink2}>
        {label}
      </T>
      <View style={{ height: h, borderRadius: r, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {left}
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={colors.ink3}
          keyboardType={keyboardType}
          autoCapitalize={keyboardType === 'email-address' ? 'none' : 'words'}
          accessibilityLabel={label}
          style={{ flex: 1, fontFamily: font[500], fontSize: 16, color: colors.ink, paddingVertical: 0, outlineWidth: 0 } as TextStyle}
        />
        {right}
      </View>
      {help ? (
        <T s={13} w={500} c={colors.ink2}>
          {help}
        </T>
      ) : null}
    </View>
  );
}

/** One row of a grouped list: icon tile, title, optional subtitle and chevron. */
export function ListRow({ icon, title, sub, onPress, last }: { icon: IconName; title: string; sub?: string; onPress?: () => void; last?: boolean }) {
  return (
    <Tap
      label={title}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 4, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.line2 }}
    >
      <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: colors.fill2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={20} />
      </View>
      <View style={{ flex: 1 }}>
        <T s={16} w={600}>
          {title}
        </T>
        {sub ? (
          <T s={13} c={colors.ink2}>
            {sub}
          </T>
        ) : null}
      </View>
      <Icon name="chev" size={18} color={colors.ink2} />
    </Tap>
  );
}

export const Group = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <Solid style={[{ paddingVertical: 4, paddingHorizontal: 14, borderRadius: 28 }, style]}>{children}</Solid>
);

export function Check({ on, label, onPress }: { on: boolean; label: ReactNode; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
      <View
        style={[
          { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
          on ? { backgroundColor: colors.green } : { backgroundColor: '#fff', borderWidth: 1.5, borderColor: 'rgba(29,33,31,0.3)' },
        ]}
      >
        {on ? <Icon name="check" size={16} color="#fff" width={2.6} /> : null}
      </View>
      <View style={{ flex: 1 }}>{label}</View>
    </Pressable>
  );
}

export function Switch({ on, onPress, w = 52, h = 32 }: { on: boolean; onPress?: () => void; w?: number; h?: number }) {
  const k = h - 6;
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} onPress={onPress} style={{ width: w, height: h, borderRadius: h / 2, backgroundColor: on ? colors.green : 'rgba(29,33,31,0.18)', padding: 3, alignItems: on ? 'flex-end' : 'flex-start' }}>
      <View style={{ width: k, height: k, borderRadius: k / 2, backgroundColor: '#fff', boxShadow: '0px 2px 6px rgba(0,0,0,0.2)' }} />
    </Pressable>
  );
}

export const Logo = ({ h = 22 }: { h?: number }) => <Image alt="" source={wordmark} style={{ height: h, width: h * 3.86 }} contentFit="contain" accessibilityLabel="Gomzo" />;

export function Loading() {
  return (
    <View style={{ padding: 40, alignItems: 'center' }}>
      <ActivityIndicator color={colors.green} />
    </View>
  );
}

export function Empty({ title, text, action, onPress }: { title: string; text: string; action?: string; onPress?: () => void }) {
  return (
    <Glass style={{ marginTop: 16, padding: 22, borderRadius: 30, alignItems: 'center', gap: 6 }}>
      <T s={18} w={800} align="center">
        {title}
      </T>
      <T s={15} c={colors.ink2} align="center" lh={22}>
        {text}
      </T>
      {action ? <Btn label={action} onPress={onPress} h={48} s={15} style={{ marginTop: 10, alignSelf: 'stretch' }} /> : null}
    </Glass>
  );
}

const styles = StyleSheet.create({
  dot: { position: 'absolute', top: 9, right: 10, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.orange, borderWidth: 2, borderColor: '#fff' },
});

/** Big round icon button used in rows of three (chat, directions, details). */
export const Round = ({ icon, label, onPress }: { icon: IconName; label: string; onPress?: () => void }) => (
  <Tap label={label} onPress={onPress} style={[solid, { flex: 1, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' }]}>
    <Icon name={icon} size={24} />
  </Tap>
);
