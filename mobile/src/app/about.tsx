import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { openSite } from '@/api';
import { Icon } from '@/icon';
import { colors } from '@/theme';
import { Btn, Check, Field, Page, T, TopBar, useEdges } from '@/ui';

// Sign up, step 1 of 2.
export default function About() {
  const p = useLocalSearchParams<{ email?: string }>();
  const e = useEdges();
  const [name, setName] = useState('');
  const [email, setEmail] = useState(p.email || '');
  const [phone, setPhone] = useState('');
  const [terms, setTerms] = useState(true);
  const [offers, setOffers] = useState(false);
  const ok = name.trim().length > 1 && /.+@.+\..+/.test(email) && terms;
  return (
    <View style={{ flex: 1 }}>
      <Page bottom={120}>
        <TopBar right={<T s={14} w={700} c={colors.ink2}>1 of 2</T>} />
        <T s={28} w={800} ls={-0.6} style={{ marginTop: 20, marginHorizontal: 4 }}>About you</T>
        <T s={15} lh={22} c={colors.ink2} style={{ marginTop: 6, marginHorizontal: 4 }}>Hosts see your first name when you ask to book.</T>
        <View style={{ marginTop: 20, gap: 14 }}>
          <Field label="Full name" value={name} onChange={setName} placeholder="Your name" help="As on your ID, so check-in is quick" />
          <Field
            label="Email"
            value={email}
            onChange={setEmail}
            keyboardType="email-address"
            placeholder="you@example.com"
            right={/.+@.+\..+/.test(email) ? <Icon name="check" size={18} color={colors.green} width={2.6} /> : null}
          />
          <Field
            label="Mobile number · optional"
            value={phone}
            onChange={setPhone}
            keyboardType="phone-pad"
            placeholder="98765 43210"
            help="Only shared with your host after they accept"
            left={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 10, borderRightWidth: 1, borderRightColor: colors.line }}>
                <T s={16} w={700}>🇮🇳 +91</T>
                <View style={{ transform: [{ rotate: '90deg' }] }}>
                  <Icon name="chev" size={16} />
                </View>
              </View>
            }
          />
        </View>
        <View style={{ marginTop: 20, gap: 14 }}>
          <Check
            on={terms}
            onPress={() => setTerms(!terms)}
            label={
              <T s={14} lh={21}>
                I agree to the <T s={14} u onPress={() => openSite('/terms')}>Terms</T> and <T s={14} u onPress={() => openSite('/privacy')}>Privacy policy</T>
              </T>
            }
          />
          <Check on={offers} onPress={() => setOffers(!offers)} label={<T s={14} lh={21}>Send me stay ideas and offers. You can stop any time.</T>} />
        </View>
      </Page>
      <Btn
        label="Continue"
        style={{ position: 'absolute', left: 16, right: 16, bottom: e.bottom, opacity: ok ? 1 : 0.5 }}
        onPress={ok ? () => router.push({ pathname: '/verify', params: { email, name } }) : undefined}
      />
    </View>
  );
}
