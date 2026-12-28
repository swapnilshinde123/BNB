import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { getHomes, img, money, type Home } from '@/api';
import { favourite, matches, ratingText } from '@/filter';
import { Icon } from '@/icon';
import { colors, glass } from '@/theme';
import { range, useSearch } from '@/trip';
import { IconBtn, T, Tag, Tap, useEdges } from '@/ui';

// A stable spot for each home on the drawn map, from its id.
function spot(id: string, i: number) {
  let n = 0;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return { x: 0.12 + ((n % 1000) / 1000) * 0.62, y: 0.2 + (((n >> 10) % 1000) / 1000) * 0.4 + (i % 2) * 0.02 };
}

export default function MapScreen() {
  const e = useEdges();
  const { width, height } = useWindowDimensions();
  const s = useSearch();
  const [homes, setHomes] = useState<Home[]>([]);
  const [sel, setSel] = useState(0);
  useEffect(() => {
    getHomes().then(setHomes).catch(() => {});
  }, []);
  const list = useMemo(() => matches(homes, s), [homes, s]);
  const h = list[sel] || list[0];
  return (
    <View style={{ flex: 1, backgroundColor: colors.map }}>
      <Svg width={width} height={height} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        <Path d="M-10 300 C 80 260 160 340 260 290 S 400 260 420 300" stroke="#cfdbe8" strokeWidth={26} fill="none" />
        <Path d="M40 0 L120 844 M0 520 L390 440 M250 0 L330 844" stroke="#ffffff" strokeWidth={8} fill="none" />
        <Path d="M0 620 L390 700" stroke="#f3e2b5" strokeWidth={10} />
      </Svg>
      {list.map((x, i) => {
        const p = spot(x.id, i);
        const on = x === h;
        return (
          <Pressable
            key={x.id}
            accessibilityLabel={`${x.name}, ${money(x.price)}`}
            onPress={() => setSel(i)}
            style={{ position: 'absolute', left: p.x * width, top: p.y * height, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 16, backgroundColor: on ? colors.ink : '#fff', boxShadow: '0px 4px 12px rgba(0,0,0,0.18)', zIndex: on ? 2 : 1 }}
          >
            <T s={13} w={800} c={on ? '#fff' : colors.ink}>{money(x.price)}</T>
          </Pressable>
        );
      })}
      <View style={{ position: 'absolute', left: 16, right: 16, top: e.top, flexDirection: 'row', gap: 10 }}>
        <IconBtn icon="back" label="Back to list" kind="glass" size={52} r={26} onPress={() => router.back()} />
        <Tap label="Search" onPress={() => router.push('/search')} style={[glass, { flex: 1, height: 52, borderRadius: 26, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18 }]}>
          <Icon name="search" size={19} />
          <T s={15} w={700} lines={1}>{(s.area || 'Pune') + (s.checkIn ? ' · ' + range(s.checkIn, s.checkOut) : '')}</T>
        </Tap>
        <IconBtn icon="filter" label="Filters" kind="glass" size={52} r={26} onPress={() => router.push('/filters')} />
      </View>
      {h ? (
        <Tap label={h.name} onPress={() => router.push(`/home/${h.id}`)} style={[glass, { position: 'absolute', left: 16, right: 16, bottom: e.bottom, flexDirection: 'row', gap: 12, padding: 10, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.86)' }]}>
          <Image alt="" source={img(h.image, 400)} style={{ width: 110, height: 96, borderRadius: 20 }} contentFit="cover" />
          <View style={{ flex: 1, justifyContent: 'center', gap: 2 }}>
            {favourite(h) ? <Tag label={favourite(h)} /> : null}
            <T s={16} w={700} lines={1} style={{ marginTop: 4 }}>{h.name}</T>
            <T s={13} c={colors.ink2}>{h.area} · {ratingText(h)}</T>
            <T s={16} w={700}>
              {money(h.price)} <T s={13} w={500} c={colors.ink2}>night</T>
            </T>
          </View>
        </Tap>
      ) : null}
    </View>
  );
}
