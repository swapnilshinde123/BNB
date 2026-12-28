import { Image } from 'expo-image';
import { useState } from 'react';
import { View } from 'react-native';
import { openSite } from '@/api';
import { Icon } from '@/icon';
import { SAMPLE } from '@/sample';
import { colors, glass, solid } from '@/theme';
import { Btn, Page, T, Tag, Tap, TopBar, useEdges } from '@/ui';

export default function Pay() {
  const e = useEdges();
  const t = SAMPLE.trip;
  const [method, setMethod] = useState<'card' | 'upi'>('card');
  const line = (a: string, b: string, total?: boolean) => (
    <View key={a} style={[{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 }, total && { borderTopWidth: 1, borderTopColor: 'rgba(29,33,31,0.1)', marginTop: 4, paddingTop: 12 }]}>
      <T s={15} w={total ? 800 : 400}>{a}</T>
      <T s={15} w={total ? 800 : 400}>{b}</T>
    </View>
  );
  const opt = (k: 'card' | 'upi', title: string, sub: string) => (
    <Tap key={k} label={title} onPress={() => setMethod(k)} style={{ flex: 1, padding: 14, borderRadius: 22, backgroundColor: '#fff', borderWidth: method === k ? 2 : 1, borderColor: method === k ? colors.green : colors.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {k === 'card' ? <Icon name="card" size={18} /> : null}
        <T s={15} w={700}>{title}</T>
      </View>
      <T s={13} c={colors.ink2}>{sub}</T>
    </Tap>
  );
  return (
    <View style={{ flex: 1 }}>
      <Page bottom={140}>
        <TopBar title="Confirm and pay" />
        <View style={[glass, { marginTop: 14, padding: 18, borderRadius: 30 }]}>
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 4 }}>
            <Image alt="" source={t.photo} style={{ width: 60, height: 60, borderRadius: 18 }} />
            <View style={{ flex: 1 }}>
              <T s={16} w={700}>{t.home}</T>
              <T s={13} c={colors.ink2}>{t.dates} · {t.guests} guests</T>
            </View>
            <Tag label="Host accepted" kind="green" />
          </View>
          {line('₹2,450 × 2 nights', '₹4,900')}
          {line('Cleaning fee', '₹300')}
          {line('First booking −20%', '−₹1,040')}
          {line('Taxes · GST 5%', '₹208')}
          {line('Total (INR)', '₹4,368', true)}
          <T s={13} c={colors.ink2} align="right">About US$52 · your bank may add a fee</T>
        </View>
        <View style={[solid, { marginTop: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
          <Icon name="award" size={22} color="#8a5a14" />
          <T s={15} style={{ flex: 1 }}><T s={15} w={700}>FIRST20</T> applied</T>
          <T s={14} w={700} u>Change</T>
        </View>
        <View style={[solid, { marginTop: 12, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 24, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
          <Icon name="shield" size={22} color={colors.green} />
          <View style={{ flex: 1 }}>
            <T s={15} w={700}>Guest ID</T>
            <T s={13} c={colors.ink2}>Needed once by Indian law</T>
          </View>
          <T s={14} w={700} u onPress={() => openSite('/my-bookings')}>Add</T>
        </View>
        <T s={13} w={700} c={colors.ink2} style={{ marginTop: 16, marginHorizontal: 6, marginBottom: 8 }}>Pay with</T>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {opt('card', 'Card', 'Any country')}
          {opt('upi', 'UPI', 'Indian bank accounts')}
        </View>
      </Page>
      <View style={{ position: 'absolute', left: 16, right: 16, bottom: e.bottom }}>
        <Btn label="Pay ₹4,368" s={16} onPress={() => openSite('/my-bookings')} />
        <T s={13} c={colors.ink2} align="center" style={{ marginTop: 8 }}>Secure payment by Cashfree. Free cancellation until 26 Dec, 12 PM.</T>
      </View>
    </View>
  );
}
