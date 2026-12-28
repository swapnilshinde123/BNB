import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { getHomes, type Home } from '@/api';
import { matches } from '@/filter';
import { Icon, type IconName } from '@/icon';
import { colors, font } from '@/theme';
import { setSearch, useSearch, type Search } from '@/trip';
import { Btn, IconBtn, Switch, T, useEdges } from '@/ui';

const AMENITIES: [string, IconName][] = [
  ['Wi-Fi', 'wifi'],
  ['AC', 'snow'],
  ['Kitchen', 'home'],
  ['Parking', 'car'],
  ['Workspace', 'desk'],
  ['Washer', 'gear'],
  ['Lift', 'list'],
  ['Pets', 'heart'],
];

const num = (v: string) => Number(v.replace(/[^\d]/g, '')) || 0;
const rupee = (n: number) => (n ? '₹' + n.toLocaleString('en-IN') : '');

// Filters sheet: price, bedrooms, amenities.
export default function Filters() {
  const s = useSearch();
  const e = useEdges();
  const [f, setF] = useState<Search>(s);
  const [instant, setInstant] = useState(false);
  const [homes, setHomes] = useState<Home[]>([]);
  useEffect(() => {
    getHomes().then(setHomes).catch(() => {});
  }, []);
  const prices = homes.map((h) => h.price);
  const lo = prices.length ? Math.min(...prices) : 1000;
  const hi = prices.length ? Math.max(...prices) : 8000;
  const pct = (n: number, d: number) => Math.min(100, Math.max(0, ((n || d) - lo) / Math.max(1, hi - lo)) * 100);
  const left = pct(f.min, lo);
  const right = pct(f.max, hi);
  const count = matches(homes, f).length;
  const toggle = (a: string) => setF({ ...f, amenities: f.amenities.includes(a) ? f.amenities.filter((x) => x !== a) : [...f.amenities, a] });
  const box = { height: 52, paddingHorizontal: 16, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line, fontFamily: font[500], fontSize: 16, color: colors.ink, outlineWidth: 0 } as object;

  return (
    <View style={{ flex: 1, backgroundColor: 'rgba(29,33,31,0.25)' }}>
      <View style={{ flex: 1, marginTop: e.top, borderTopLeftRadius: 34, borderTopRightRadius: 34, backgroundColor: colors.sheet, overflow: 'hidden' }}>
        <ScrollView contentContainerStyle={{ paddingTop: 10, paddingHorizontal: 20, paddingBottom: 140 }}>
          <View style={{ alignItems: 'center' }}>
            <View style={{ width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(29,33,31,0.2)' }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
            <IconBtn icon="close" label="Close" size={44} r={22} iconSize={18} kind="grey" onPress={() => router.back()} />
            <T s={17} w={700} align="center" style={{ flex: 1 }}>Filters</T>
            <View style={{ width: 44 }} />
          </View>
          <T s={19} w={800} style={{ marginTop: 22, marginBottom: 4 }}>Price per night</T>
          <T s={14} c={colors.ink2}>Includes all fees, before GST</T>
          <View style={{ height: 44, marginTop: 10 }}>
            <View style={{ position: 'absolute', left: 0, right: 0, top: 20, height: 4, borderRadius: 2, backgroundColor: colors.line }} />
            <View style={{ position: 'absolute', left: `${left}%`, right: `${100 - right}%`, top: 20, height: 4, backgroundColor: colors.green }} />
            {[left, right].map((x, i) => (
              <View key={i} style={{ position: 'absolute', left: `${x}%`, marginLeft: -14, top: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: '#fff', boxShadow: '0px 2px 8px rgba(0,0,0,0.25)' }} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {(['min', 'max'] as const).map((k) => (
              <View key={k} style={{ flex: 1, gap: 6 }}>
                <T s={13} w={700} c={colors.ink2}>{k === 'min' ? 'Minimum' : 'Maximum'}</T>
                <TextInput
                  value={rupee(f[k])}
                  onChangeText={(v) => setF({ ...f, [k]: num(v) })}
                  placeholder={rupee(k === 'min' ? lo : hi)}
                  placeholderTextColor={colors.ink3}
                  keyboardType="number-pad"
                  accessibilityLabel={k === 'min' ? 'Minimum price' : 'Maximum price'}
                  style={box}
                />
              </View>
            ))}
          </View>
          <T s={19} w={800} style={{ marginTop: 24, marginBottom: 10 }}>Rooms</T>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 }}>
            <T s={16}>Bedrooms</T>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {(['Any', '1', '2', '3+'] as const).map((b) => {
                const on = f.bedrooms === b;
                return (
                  <Pressable key={b} accessibilityLabel={`${b} bedrooms`} onPress={() => setF({ ...f, bedrooms: b })} style={[{ width: 44, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }, on ? { backgroundColor: colors.ink } : { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line }]}>
                    <T s={14} w={700} c={on ? '#fff' : colors.ink}>{b}</T>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <T s={19} w={800} style={{ marginTop: 22, marginBottom: 10 }}>Amenities</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {AMENITIES.map(([a, ic]) => {
              const on = f.amenities.includes(a);
              return (
                <Pressable key={a} accessibilityLabel={a} accessibilityState={{ selected: on }} onPress={() => toggle(a)} style={[{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 20 }, on ? { backgroundColor: colors.ink } : { backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line }]}>
                  <Icon name={ic} size={17} color={on ? '#fff' : colors.ink} />
                  <T s={14} w={600} c={on ? '#fff' : colors.ink}>{a}</T>
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, paddingVertical: 14, borderTopWidth: 1, borderTopColor: 'rgba(29,33,31,0.1)' }}>
            <View style={{ flex: 1 }}>
              <T s={16} w={700}>Instant book</T>
              <T s={13} c={colors.ink2}>Homes that confirm without a review</T>
            </View>
            <Switch on={instant} onPress={() => setInstant(!instant)} w={51} h={31} />
          </View>
        </ScrollView>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 14, paddingHorizontal: 20, paddingBottom: e.bottom + 4, backgroundColor: colors.sheet, borderTopWidth: 1, borderTopColor: colors.line2 }}>
          <T s={15} w={700} u onPress={() => setF({ ...f, min: 0, max: 0, bedrooms: 'Any', amenities: [] })}>Clear all</T>
          <Btn
            label={`Show ${count} ${count === 1 ? 'home' : 'homes'}`}
            h={54}
            s={16}
            style={{ paddingHorizontal: 26 }}
            onPress={() => {
              setSearch({ min: f.min, max: f.max, bedrooms: f.bedrooms, amenities: f.amenities });
              router.back();
            }}
          />
        </View>
      </View>
    </View>
  );
}
