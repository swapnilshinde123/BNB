import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { getHomes, type Home } from '@/api';
import { areas } from '@/filter';
import { Icon, type IconName } from '@/icon';
import { colors, font } from '@/theme';
import { setSearch, useSearch } from '@/trip';
import { Glass, Page, Steps, T, Tap, TopBar } from '@/ui';

const NOTES: Record<string, string> = {
  Wakad: 'IT parks, Hinjewadi side',
  'Koregaon Park': 'Cafés and nightlife',
  'Kalyani Nagar': 'Close to the airport',
  Baner: 'Quiet and green',
  Hinjewadi: 'Next to the IT parks',
  Kharadi: 'EON IT park side',
};

// Search, step 1 of 3: where.
export default function Search() {
  const s = useSearch();
  const [q, setQ] = useState(s.area);
  const [homes, setHomes] = useState<Home[]>([]);
  useEffect(() => {
    getHomes().then(setHomes).catch(() => {});
  }, []);
  const places = useMemo(() => {
    const all = areas(homes);
    const list = all.length ? all : Object.keys(NOTES);
    return q ? list.filter((a) => a.toLowerCase().includes(q.toLowerCase())) : list;
  }, [homes, q]);
  const pick = (area: string) => {
    setSearch({ area });
    router.push('/dates');
  };
  const row = (icon: IconName, title: string, sub: string, onPress: () => void) => (
    <Tap key={title} label={title} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 4 }}>
      <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: colors.fill2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={22} />
      </View>
      <View style={{ flex: 1 }}>
        <T s={16} w={700}>{title}</T>
        <T s={13} c={colors.ink2}>{sub}</T>
      </View>
      <Icon name="chev" size={18} color={colors.ink2} />
    </Tap>
  );
  return (
    <Page>
      <TopBar title="Find a stay" />
      <Steps step={1} label="Step 1 of 3 · Where" />
      <Glass style={{ marginTop: 14, padding: 20, borderRadius: 32 }}>
        <T s={28} w={800} ls={-0.6}>Where to?</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, height: 54, paddingHorizontal: 18, borderRadius: 27, backgroundColor: '#fff', boxShadow: '0px 4px 14px rgba(0,0,0,0.06)' }}>
          <Icon name="search" size={20} />
          <TextInput
            value={q}
            onChangeText={setQ}
            onSubmitEditing={() => pick(q.trim())}
            returnKeyType="search"
            placeholder="Search a city, area or home"
            placeholderTextColor={colors.ink3}
            accessibilityLabel="Search an area"
            style={{ flex: 1, fontFamily: font[400], fontSize: 16, color: colors.ink, paddingVertical: 0, outlineWidth: 0 } as object}
          />
        </View>
        <T s={13} w={700} c={colors.ink2} style={{ marginTop: 16, marginHorizontal: 4, marginBottom: 4 }}>Popular in Pune, India</T>
        {!q ? row('pin', 'Anywhere in Pune', 'See every home', () => pick('')) : null}
        {places.map((a) => row('home', a, NOTES[a] || 'Homes in ' + a, () => pick(a)))}
      </Glass>
    </Page>
  );
}
