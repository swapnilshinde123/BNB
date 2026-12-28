import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { openSite } from '@/api';
import { Icon } from '@/icon';
import { colors } from '@/theme';
import { Btn, Page, Solid, Switch, T, Tap, useEdges } from '@/ui';

export default function Done() {
  const p = useLocalSearchParams<{ name?: string }>();
  const e = useEdges();
  const [pick, setPick] = useState<'stay' | 'host'>('stay');
  const [alerts, setAlerts] = useState(true);
  const first = (p.name || '').trim().split(' ')[0];
  const opt = (k: 'stay' | 'host', icon: 'search' | 'home', title: string, sub: string) => {
    const on = pick === k;
    return (
      <Tap
        label={title}
        onPress={() => setPick(k)}
        style={[
          { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 26 },
          on ? { backgroundColor: colors.greenTint, borderWidth: 2, borderColor: colors.green } : { backgroundColor: 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.95)' },
        ]}
      >
        <View style={{ width: 50, height: 50, borderRadius: 17, backgroundColor: on ? '#fff' : colors.fill, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={22} />
        </View>
        <View style={{ flex: 1 }}>
          <T s={17} w={700}>{title}</T>
          <T s={14} c={colors.ink2}>{sub}</T>
        </View>
        {on ? <Icon name="check" size={22} color={colors.green} width={2.4} /> : null}
      </Tap>
    );
  };
  return (
    <View style={{ flex: 1 }}>
      <Page bottom={120}>
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.green, alignSelf: 'center', marginTop: 30, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="check" size={40} color="#fff" width={2.6} />
        </View>
        <T s={30} w={800} ls={-0.7} align="center" style={{ marginTop: 20 }}>{first ? `Welcome, ${first}!` : 'Welcome!'}</T>
        <T s={16} c={colors.ink2} align="center" style={{ marginTop: 6 }}>What would you like to do first?</T>
        <View style={{ marginTop: 24, gap: 10 }}>
          {opt('stay', 'search', 'Find a stay', 'Homes in Pune and beyond')}
          {opt('host', 'home', 'List my home', 'Earn with Gomzo as a host')}
        </View>
        <Solid style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 24 }}>
          <Icon name="bell" size={22} />
          <View style={{ flex: 1 }}>
            <T s={15} w={700}>Get booking alerts</T>
            <T s={13} c={colors.ink2}>When a host replies or your stay is near</T>
          </View>
          <Switch on={alerts} onPress={() => setAlerts(!alerts)} />
        </Solid>
      </Page>
      <Btn
        label="Start exploring"
        style={{ position: 'absolute', left: 16, right: 16, bottom: e.bottom }}
        onPress={() => {
          router.replace('/(tabs)');
          if (pick === 'host') openSite('/list-your-property');
        }}
      />
    </View>
  );
}
