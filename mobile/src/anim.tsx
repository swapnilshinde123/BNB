// GOMZO motion system: one place for timing, springs, haptics and the animated pieces the
// screens share. Every animation here uses transform or opacity, and each one is skipped
// when the phone asks for reduced motion.
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  interpolate,
  makeMutable,
  SlideInDown,
  useAnimatedProps,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  SharedTransition,
  ZoomIn,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { Image } from 'expo-image';
import { img, money } from '@/api';
import { Icon } from '@/icon';
import { colors } from '@/theme';
import { T, useEdges } from '@/ui';

/** Timing scale for the whole app, in milliseconds. */
export const M = {
  instant: 100,
  micro: 180,
  component: 280,
  screen: 380,
  shared: 420,
  stagger: 40,
  hold: 1000,
};
export const ease = Easing.bezier(0.2, 0, 0, 1);
export const spring = {
  soft: { damping: 18, stiffness: 220 },
  press: { damping: 20, stiffness: 420 },
  release: { damping: 15, stiffness: 260 },
  snap: { damping: 24, stiffness: 300 },
};
/** Photo morph between a card and the home page (400–450 ms). */
export const photoMorph = SharedTransition.duration(M.shared);
/** Tag that links a card's photo to the big photo on the home page. */
export const photoTag = (from: string, id: string) => `photo-${from}-${id}`;

/** Delay for the nth card in a list that is coming in. */
export const staggerDelay = (i: number, base = 60) => base + Math.min(i, 10) * M.stagger;

// Light haptics; quiet on web and never more than one buzz per action.
const native = Platform.OS !== 'web';
export const haptic = {
  tick: () => native && Haptics.selectionAsync().catch(() => {}),
  tap: () => native && Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}),
  success: () => native && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}),
  error: () => native && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {}),
};

/* ───────── Skeletons ───────── */

/** A grey block with a soft light sweep; give it the size and radius of what it stands in for. */
export function Skel({ style }: { style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion();
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  useEffect(() => {
    if (still || !w) return;
    x.set(withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }), -1, false));
    return () => cancelAnimation(x);
  }, [still, w, x]);
  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: interpolate(x.value, [0, 1], [-w * 0.6, w * 1.1]) }] }));
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ backgroundColor: 'rgba(29,33,31,0.07)', overflow: 'hidden' }, style]}>
      {w && !still ? <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, width: w * 0.45, backgroundColor: 'rgba(255,255,255,0.45)' }, sweep]} /> : null}
    </View>
  );
}

/** Fades real content in over its skeleton's place. */
export function Reveal({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion();
  return <Animated.View entering={still ? undefined : FadeIn.duration(200)} style={style}>{children}</Animated.View>;
}

export const SkelMini = () => (
  <View style={{ width: 168 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Skel style={{ height: 126, borderRadius: 18 }} />
    <Skel style={{ height: 14, width: 120, borderRadius: 7, marginTop: 10 }} />
    <Skel style={{ height: 12, width: 90, borderRadius: 6, marginTop: 6 }} />
  </View>
);
export const SkelListing = ({ width }: { width: number }) => (
  <View style={{ marginBottom: 24 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Skel style={{ height: width * 0.75, borderRadius: 18 }} />
    <Skel style={{ height: 16, width: width * 0.55, borderRadius: 8, marginTop: 12 }} />
    <Skel style={{ height: 13, width: width * 0.4, borderRadius: 6, marginTop: 6 }} />
  </View>
);
export const SkelRowCard = ({ width }: { width: number }) => (
  <View style={{ width, flexDirection: 'row', alignItems: 'center', gap: 16, padding: 8, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.96)' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Skel style={{ width: 120, height: 90, borderRadius: 18 }} />
    <View style={{ flex: 1, gap: 8 }}>
      <Skel style={{ height: 15, width: '80%', borderRadius: 7 }} />
      <Skel style={{ height: 12, width: '55%', borderRadius: 6 }} />
      <Skel style={{ height: 14, width: '45%', borderRadius: 7 }} />
    </View>
  </View>
);

/* ───────── Liquid heart ───────── */

/** Heart that fills with coral from the bottom when saved, and drains when removed. */
export function LiquidHeart({ on, size = 20, line = colors.ink }: { on: boolean; size?: number; line?: string }) {
  const still = useReducedMotion();
  const level = useSharedValue(on ? 1 : 0);
  const pop = useSharedValue(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    level.set(still ? (on ? 1 : 0) : withTiming(on ? 1 : 0, { duration: M.component, easing: ease }));
    if (!still && on) pop.set(withSequence(withSpring(1.15, { damping: 12, stiffness: 420 }), withSpring(1, spring.release)));
  }, [on, still, level, pop]);
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const clip = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - level.value) * size }] }));
  const inner = useAnimatedStyle(() => ({ transform: [{ translateY: -(1 - level.value) * size }] }));
  return (
    <Animated.View style={[{ width: size, height: size }, scale]}>
      <Icon name="heart" size={size} color={on ? colors.brand : line} />
      <Animated.View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }, clip]} pointerEvents="none">
        <Animated.View style={inner}>
          <Icon name="heart" size={size} color={colors.brand} fill={colors.brand} />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

/* ───────── Rolling price ───────── */

function Digit({ d, s, w, c, lh }: { d: number; s: number; w: 400 | 500 | 600 | 700 | 800; c: string; lh: number }) {
  const still = useReducedMotion();
  const y = useSharedValue(-d * lh);
  useEffect(() => {
    y.set(still ? -d * lh : withTiming(-d * lh, { duration: 250, easing: ease }));
  }, [d, lh, still, y]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <View style={{ height: lh, overflow: 'hidden' }}>
      <Animated.View style={a}>
        {Array.from({ length: 10 }, (_, n) => (
          <T key={n} s={s} w={w} c={c} style={{ height: lh, lineHeight: lh, fontVariant: ['tabular-nums'] }}>{n}</T>
        ))}
      </Animated.View>
    </View>
  );
}

/** ₹ amount whose changed digits roll; unchanged digits stay still. */
export function RollingPrice({ value, s = 16, w = 800, c = colors.ink }: { value: number; s?: number; w?: 400 | 500 | 600 | 700 | 800; c?: string }) {
  const text = money(value);
  const lh = Math.round(s * 1.3);
  const chars = text.split('');
  return (
    <View accessible accessibilityLabel={text} style={{ flexDirection: 'row', alignItems: 'center' }}>
      {chars.map((ch, i) => {
        const key = `p${chars.length - i}`;
        return /\d/.test(ch) ? (
          <Digit key={key} d={Number(ch)} s={s} w={w} c={c} lh={lh} />
        ) : (
          <T key={key + ch} s={s} w={w} c={c} style={{ lineHeight: lh }}>{ch}</T>
        );
      })}
    </View>
  );
}

/* ───────── Buttons ───────── */

export type SubmitState = 'idle' | 'busy' | 'done';

/** Main action button that shrinks into its own spinner while working and draws a tick when the
 * server has confirmed. On an error the screen sets it back to idle and shows the message. */
export function SubmitButton({ label, state, onPress, h = 58, icon, style, dim }: { label: string; state: SubmitState; onPress: () => void; h?: number; icon?: 'check' | 'card' | 'send'; style?: StyleProp<ViewStyle>; dim?: boolean }) {
  const still = useReducedMotion();
  const [full, setFull] = useState(0);
  const w = useSharedValue(0);
  const press = useSharedValue(1);
  const small = state !== 'idle';
  useEffect(() => {
    if (!full) return;
    const to = small ? h : full;
    w.set(still || !w.value ? to : withSpring(to, spring.snap));
  }, [small, full, h, still, w]);
  const box = useAnimatedStyle(() => (w.value ? { width: w.value, transform: [{ scale: press.value }] } : { transform: [{ scale: press.value }] }));
  return (
    <View style={[{ alignItems: 'center' }, style]} onLayout={(e) => !full && setFull(e.nativeEvent.layout.width)}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ busy: state === 'busy', disabled: small }}
        disabled={small}
        onPressIn={() => !still && press.set(withSpring(0.97, spring.press))}
        onPressOut={() => press.set(withSpring(1, spring.release))}
        onPress={() => {
          haptic.tap();
          onPress();
        }}
        style={{ alignSelf: 'stretch', alignItems: 'center' }}
      >
        <Animated.View style={[{ height: h, borderRadius: h / 2, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', opacity: dim && !small ? 0.55 : 1 }, full ? null : { alignSelf: 'stretch' }, box]}>
          {state === 'busy' ? (
            <ActivityIndicator color="#fff" />
          ) : state === 'done' ? (
            <CheckDraw size={h * 0.5} color="#fff" ring={false} />
          ) : (
            <Animated.View key="label" entering={still ? undefined : FadeIn.duration(M.micro)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 22 }}>
              {icon ? <Icon name={icon} size={20} color="#fff" /> : null}
              <T s={17} w={700} c="#fff" lines={1}>{label}</T>
            </Animated.View>
          )}
        </Animated.View>
      </Pressable>
    </View>
  );
}

/** Hold for a second to confirm; a light fill shows progress and letting go early cancels.
 * Tapping twice, or the screen reader's activate action, confirms without holding. */
export function HoldButton({ label, onConfirm, h = 58, style, disabled, dim }: { label: string; onConfirm: () => void; h?: number; style?: StyleProp<ViewStyle>; disabled?: boolean; dim?: boolean }) {
  const still = useReducedMotion();
  const p = useSharedValue(0);
  const press = useSharedValue(1);
  const [armed, setArmed] = useState(false);
  const fired = useRef(false);
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (armTimer.current) clearTimeout(armTimer.current);
  }, []);
  const confirm = () => {
    if (fired.current) return;
    fired.current = true;
    setArmed(false);
    haptic.success();
    onConfirm();
    setTimeout(() => {
      fired.current = false;
      p.set(0);
    }, 600);
  };
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: p.value }] }));
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: press.value }] }));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Hold for one second, or tap twice, to confirm"
      accessibilityActions={[{ name: 'activate', label }]}
      onAccessibilityAction={(ev) => ev.nativeEvent.actionName === 'activate' && !disabled && confirm()}
      disabled={disabled}
      onPressIn={() => {
        if (disabled) return;
        press.set(withSpring(0.97, spring.press));
        haptic.tick();
        p.set(withTiming(1, { duration: still ? 600 : M.hold, easing: Easing.linear }, (done) => {
          if (done) scheduleOnRN(confirm);
        }));
      }}
      onPressOut={() => {
        press.set(withSpring(1, spring.release));
        if (p.get() < 1) {
          cancelAnimation(p);
          p.set(withTiming(0, { duration: M.micro }));
        }
      }}
      onPress={() => {
        if (fired.current || disabled) return;
        if (armed) return confirm();
        setArmed(true);
        if (armTimer.current) clearTimeout(armTimer.current);
        armTimer.current = setTimeout(() => setArmed(false), 3000);
      }}
      style={style}
    >
      <Animated.View style={[{ height: h, borderRadius: h / 2, backgroundColor: colors.green, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', opacity: dim ? 0.55 : 1 }, scale]}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.22)', transformOrigin: 'left' }, fill]} />
        <T s={17} w={700} c="#fff" lines={1} style={{ paddingHorizontal: 22 }}>{armed ? 'Tap again to confirm' : label}</T>
        <T s={11.5} w={600} c="rgba(255,255,255,0.75)">{armed ? 'or keep holding' : 'Press and hold'}</T>
      </Animated.View>
    </Pressable>
  );
}

/* ───────── Check mark and celebration ───────── */

const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);

/** A tick that draws itself, optionally inside a ring that draws first. */
export function CheckDraw({ size = 72, color = colors.green, ring = true, delay = 0 }: { size?: number; color?: string; ring?: boolean; delay?: number }) {
  const still = useReducedMotion();
  const r = useSharedValue(still || !ring ? 1 : 0);
  const t = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    if (ring) r.set(withDelay(delay, withTiming(1, { duration: M.component, easing: ease })));
    t.set(withDelay(delay + (ring ? 200 : 0), withTiming(1, { duration: M.component, easing: ease })));
  }, [still, ring, delay, r, t]);
  const C = 2 * Math.PI * 22;
  const L = 34;
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - r.value) }));
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: L * (1 - t.value) }));
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {ring ? <ACircle cx={24} cy={24} r={22} stroke={color} strokeWidth={2.4} fill="none" strokeDasharray={C} animatedProps={ringProps} strokeLinecap="round" transform="rotate(-90 24 24)" /> : null}
      <APath d="M14 24.5 L21 31.5 L34.5 17" stroke={color} strokeWidth={ring ? 3 : 3.6} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={L} animatedProps={tickProps} />
    </Svg>
  );
}

function Spark({ angle, dist, color, delay, size }: { angle: number; dist: number; color: string; delay: number; size: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(withDelay(delay, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) })));
  }, [delay, v]);
  const a = useAnimatedStyle(() => ({
    opacity: interpolate(v.value, [0, 0.15, 0.7, 1], [0, 1, 1, 0]),
    transform: [{ translateX: Math.cos(angle) * dist * v.value }, { translateY: Math.sin(angle) * dist * v.value }, { scale: interpolate(v.value, [0, 1], [1, 0.5]) }],
  }));
  return <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color }, a]} />;
}

/** A small one-time burst of brand-coloured dots around a point. */
export function Sparks({ count = 12, dist = 70, delay = 350 }: { count?: number; dist?: number; delay?: number }) {
  const still = useReducedMotion();
  if (still) return null;
  const tones = [colors.brand, colors.brandDeep, colors.amber];
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: 0, height: 0, left: '50%', top: '50%' }}>
      {Array.from({ length: count }, (_, i) => (
        <Spark key={i} angle={(i / count) * Math.PI * 2 + (i % 2) * 0.2} dist={dist * (i % 3 === 0 ? 1 : 0.78)} color={tones[i % tones.length]} delay={delay + (i % 4) * 25} size={i % 3 === 0 ? 7 : 5} />
      ))}
    </View>
  );
}

/* ───────── Depth sheet ───────── */

/** 0 when no sheet is open, 1 while one is; screens under a sheet scale back with it. */
export const depth = makeMutable(0);

/** Wrap a screen that sheets open over: it scales to 92% and dims while a sheet is up. */
export function DepthHost({ children }: { children: ReactNode }) {
  const a = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - 0.08 * depth.value }, { translateY: 14 * depth.value }],
    borderRadius: 28 * depth.value,
  }));
  return (
    <View style={{ flex: 1, backgroundColor: '#0e1411' }}>
      <Animated.View style={[{ flex: 1, overflow: 'hidden' }, a]}>{children}</Animated.View>
    </View>
  );
}

const SheetClose = createContext<() => void>(() => router.back());
/** Closes the sheet this is inside, with its exit animation. */
export const useSheetClose = () => useContext(SheetClose);

/** Bottom sheet screen: dims and scales the screen below, rises on a spring, and closes by
 * dragging it down or tapping the dim area. Use with a transparent modal route. */
export function Sheet({ children, top }: { children: ReactNode; top?: number }) {
  const still = useReducedMotion();
  const e = useEdges();
  const { height } = useWindowDimensions();
  const y = useSharedValue(0);
  const dim = useSharedValue(0);
  const closing = useRef(false);
  useEffect(() => {
    depth.set(still ? 1 : withSpring(1, spring.soft));
    dim.set(withTiming(1, { duration: M.component }));
    return () => {
      depth.set(still ? 0 : withSpring(0, spring.soft));
    };
  }, [still, dim]);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    depth.set(still ? 0 : withSpring(0, spring.soft));
    dim.set(withTiming(0, { duration: M.micro }));
    if (still) return router.back();
    y.set(withTiming(height, { duration: M.component, easing: Easing.in(Easing.quad) }, (done) => {
      if (done) scheduleOnRN(router.back);
    }));
  };
  const pan = usePanGesture({
    activeOffsetY: 8,
    onUpdate: (ev) => {
      'worklet';
      y.set(Math.max(0, ev.translationY));
      depth.set(1 - Math.min(1, Math.max(0, ev.translationY) / 500));
    },
    onDeactivate: (ev) => {
      'worklet';
      if (ev.translationY > 120 || ev.velocityY > 900) scheduleOnRN(close);
      else {
        y.set(withSpring(0, spring.snap));
        depth.set(withSpring(1, spring.soft));
      }
    },
  });
  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const shade = useAnimatedStyle(() => ({ opacity: dim.value * (1 - Math.min(1, y.value / 600)) }));
  return (
    <SheetClose.Provider value={close}>
      <View style={{ flex: 1 }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.38)' }, shade]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" style={{ flex: 1 }} onPress={close} />
        </Animated.View>
        <Animated.View entering={still ? undefined : SlideInDown.springify().damping(22).stiffness(210)} style={[{ flex: 1, marginTop: top ?? e.top - 12, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: colors.sheet, overflow: 'hidden' }, panel]}>
          <GestureDetector gesture={pan}>
            <View accessibilityRole="adjustable" accessibilityLabel="Sheet handle, swipe down to close" style={{ height: 22, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(29,33,31,0.2)' }} />
            </View>
          </GestureDetector>
          <View style={{ flex: 1 }}>{children}</View>
        </Animated.View>
      </View>
    </SheetClose.Provider>
  );
}

/* ───────── Photo gallery ───────── */

function ZoomPhoto({ uri, width, height }: { uri: string | undefined; width: number; height: number }) {
  const z = useSharedValue(1);
  const pinch = usePinchGesture({
    onUpdate: (ev) => {
      'worklet';
      z.set(Math.min(4, Math.max(1, ev.scale)));
    },
    onDeactivate: () => {
      'worklet';
      z.set(withSpring(1, spring.soft));
    },
  });
  const a = useAnimatedStyle(() => ({ transform: [{ scale: z.value }] }));
  return (
    <GestureDetector gesture={pinch}>
      <Animated.View style={[{ width, height, justifyContent: 'center' }, a]}>
        <Image alt="" source={img(uri, 1600)} style={{ width, height: height * 0.8 }} contentFit="contain" transition={150} />
      </Animated.View>
    </GestureDetector>
  );
}

/** Swipeable photos that lean a little with swipe speed and spring back, with page dots.
 * Tap a photo to open it full screen; pinch there to zoom. */
export function Gallery({ photos, width, height, radius = 18, label, tag }: { photos: (string | undefined)[]; width: number; height: number; radius?: number; label: string; tag?: string }) {
  const still = useReducedMotion();
  const screen = useWindowDimensions();
  const e = useEdges();
  const [page, setPage] = useState(0);
  const [full, setFull] = useState<number | null>(null);
  const [fullPage, setFullPage] = useState(0);
  const tilt = useSharedValue(0);
  const last = useSharedValue(0);
  const scroll = useAnimatedScrollHandler({
    onScroll: (ev) => {
      if (still) return;
      const dx = ev.contentOffset.x - last.value;
      last.set(ev.contentOffset.x);
      tilt.set(withSpring(Math.max(-2.5, Math.min(2.5, dx * 0.12)), spring.snap));
    },
    onMomentumEnd: (ev) => {
      tilt.set(withSpring(0, spring.release));
      scheduleOnRN(setPage, Math.round(ev.contentOffset.x / width));
    },
    onEndDrag: () => {
      tilt.set(withSpring(0, spring.release));
    },
  });
  const lean = useAnimatedStyle(() => ({ transform: [{ rotateZ: `${tilt.value}deg` }, { scale: 1 - Math.abs(tilt.value) * 0.006 }] }));
  const open = (i: number) => {
    haptic.tap();
    setFullPage(i);
    setFull(i);
  };
  return (
    <View>
      <Animated.View sharedTransitionTag={tag} sharedTransitionStyle={tag ? photoMorph : undefined} style={{ height, borderRadius: radius, overflow: 'hidden', backgroundColor: colors.fill }}>
        <Animated.ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={scroll} scrollEventThrottle={16}>
          {photos.map((p, i) => (
            <Pressable key={i} accessibilityRole="imagebutton" accessibilityLabel={`${label} photo ${i + 1} of ${photos.length}, open full screen`} onPress={() => open(i)}>
              <Animated.View style={[{ width, height }, lean]}>
                <Image alt="" source={img(p, 1200)} style={{ width, height }} contentFit="cover" transition={200} />
              </Animated.View>
            </Pressable>
          ))}
        </Animated.ScrollView>
        {photos.length > 1 ? (
          <View pointerEvents="none" style={{ position: 'absolute', bottom: 12, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 5 }}>
            {photos.map((_, i) => (
              <View key={i} style={{ width: i === page ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i === page ? '#fff' : 'rgba(255,255,255,0.6)' }} />
            ))}
          </View>
        ) : null}
      </Animated.View>
      <Modal visible={full !== null} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setFull(null)}>
        <View style={{ flex: 1, backgroundColor: '#000' }}>
          {full !== null ? (
            <Animated.View entering={still ? undefined : ZoomIn.duration(M.screen)} style={{ flex: 1 }}>
              <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} contentOffset={{ x: full * screen.width, y: 0 }} onMomentumScrollEnd={(ev) => setFullPage(Math.round(ev.nativeEvent.contentOffset.x / screen.width))}>
                {photos.map((p, i) => (
                  <ZoomPhoto key={i} uri={p} width={screen.width} height={screen.height} />
                ))}
              </ScrollView>
            </Animated.View>
          ) : null}
          <View style={{ position: 'absolute', top: e.top - 6, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T s={15} w={700} c="#fff">{fullPage + 1} / {photos.length}</T>
            <Pressable accessibilityRole="button" accessibilityLabel="Close photos" onPress={() => setFull(null)} hitSlop={10} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close" size={18} color="#fff" />
            </Pressable>
          </View>
          <T s={13} c="rgba(255,255,255,0.7)" align="center" style={{ position: 'absolute', bottom: e.bottom + 8, left: 0, right: 0 }}>Pinch to zoom · swipe for more</T>
        </View>
      </Modal>
    </View>
  );
}

/* ───────── Price slider ───────── */

/** Two-thumb price slider that snaps to steps, with a light tick on each step. 0 means no limit. */
export function PriceSlider({ lo, hi, min, max, step = 250, onChange }: { lo: number; hi: number; min: number; max: number; step?: number; onChange: (min: number, max: number) => void }) {
  const [w, setW] = useState(0);
  const span = Math.max(1, hi - lo);
  const toX = (v: number) => ((Math.min(hi, Math.max(lo, v)) - lo) / span) * w;
  const a = useSharedValue(0);
  const b = useSharedValue(0);
  const start = useSharedValue(0);
  const vals = useRef({ min, max });
  useEffect(() => {
    vals.current = { min, max };
  }, [min, max]);
  useEffect(() => {
    if (!w) return;
    a.set(toX(min || lo));
    b.set(toX(max || hi));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, min, max, lo, hi]);
  const commit = (which: 'min' | 'max', v: number) => {
    const cur = vals.current;
    const next = which === 'min' ? (v <= lo ? 0 : v) : v >= hi ? 0 : v;
    if ((which === 'min' ? cur.min : cur.max) === next) return;
    haptic.tick();
    onChange(which === 'min' ? next : cur.min, which === 'max' ? next : cur.max);
  };
  const thumb = (sv: typeof a, which: 'min' | 'max') =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    usePanGesture({
      onBegin: () => {
        'worklet';
        start.set(sv.value);
      },
      onUpdate: (ev) => {
        'worklet';
        const other = which === 'min' ? b.value : a.value;
        let x = start.value + ev.translationX;
        x = which === 'min' ? Math.min(other - 24, Math.max(0, x)) : Math.max(other + 24, Math.min(w, x));
        sv.set(x);
        const raw = lo + (x / Math.max(1, w)) * span;
        const v = Math.round(raw / step) * step;
        // commit reads its ref when the gesture runs, not during render.
        // eslint-disable-next-line react-hooks/refs
        scheduleOnRN(commit, which, Math.min(hi, Math.max(lo, v)));
      },
      onDeactivate: () => {
        'worklet';
        const raw = lo + (sv.value / Math.max(1, w)) * span;
        const v = Math.min(hi, Math.max(lo, Math.round(raw / step) * step));
        sv.set(withSpring(((v - lo) / span) * w, spring.snap));
      },
    });
  const pa = thumb(a, 'min');
  const pb = thumb(b, 'max');
  const ta = useAnimatedStyle(() => ({ transform: [{ translateX: a.value - 14 }] }));
  const tb = useAnimatedStyle(() => ({ transform: [{ translateX: b.value - 14 }] }));
  const band = useAnimatedStyle(() => ({ transform: [{ translateX: a.value }], width: Math.max(0, b.value - a.value) }));
  const knob = { position: 'absolute', left: 0, top: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: '#fff', boxShadow: '0px 2px 8px rgba(0,0,0,0.25)' } as const;
  return (
    <View style={{ height: 44, marginHorizontal: 14 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 20, height: 4, borderRadius: 2, backgroundColor: colors.line }} />
      <Animated.View style={[{ position: 'absolute', left: 0, top: 20, height: 4, backgroundColor: colors.green }, band]} />
      <GestureDetector gesture={pa}>
        <Animated.View accessibilityRole="adjustable" accessibilityLabel={`Minimum price ${money(min || lo)}`} hitSlop={12} style={[knob, ta]} />
      </GestureDetector>
      <GestureDetector gesture={pb}>
        <Animated.View accessibilityRole="adjustable" accessibilityLabel={`Maximum price ${money(max || hi)}`} hitSlop={12} style={[knob, tb]} />
      </GestureDetector>
    </View>
  );
}
/** Rows that stand in for a list (trips, saved homes, messages) while it loads: a photo square and two lines each. */
export const SkelRows = ({ count = 3, photo = 64 }: { count?: number; photo?: number }) => (
  <View accessibilityLabel="Loading" style={{ paddingHorizontal: 16, paddingTop: 12 }}>
    {Array.from({ length: count }, (_, i) => (
      <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Skel style={{ width: photo, height: photo, borderRadius: 14 }} />
        <View style={{ flex: 1 }}>
          <Skel style={{ height: 15, width: '70%', borderRadius: 8 }} />
          <Skel style={{ height: 12, width: '45%', borderRadius: 6, marginTop: 8 }} />
        </View>
      </View>
    ))}
  </View>
);
