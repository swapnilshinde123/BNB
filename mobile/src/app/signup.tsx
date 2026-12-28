import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { openSite } from '@/api';
import { colors } from '@/theme';
import { Back, Btn, Field, Page, T, useEdges } from '@/ui';

// Create account: Apple or Google go through gomzo.co sign-in; email continues to "About you".
export default function SignUp() {
  const [email, setEmail] = useState('');
  const e = useEdges();
  return (
    <View style={{ flex: 1 }}>
      <Page bottom={120}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Back />
          <T s={16} w={700} c={colors.ink2} onPress={() => router.replace('/(tabs)')}>Skip</T>
        </View>
        <T s={32} lh={38} w={800} ls={-0.8} style={{ marginTop: 28, marginHorizontal: 4 }}>{'Create your\nGomzo account'}</T>
        <T s={16} lh={23} c={colors.ink2} style={{ marginTop: 10, marginHorizontal: 4 }}>Save homes, request stays and chat with hosts.</T>
        <View style={{ marginTop: 26, gap: 10 }}>
          {Platform.OS !== 'android' ? <Btn label="Sign up with Apple" kind="black" onPress={() => openSite('/login')} /> : null}
          <Btn label="Continue with Google" kind="white" onPress={() => openSite('/login')} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 8 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: 'rgba(29,33,31,0.14)' }} />
            <T s={13} w={700} c={colors.ink2}>or</T>
            <View style={{ flex: 1, height: 1, backgroundColor: 'rgba(29,33,31,0.14)' }} />
          </View>
          <Field label="Email" value={email} onChange={setEmail} placeholder="you@example.com" keyboardType="email-address" />
          <Btn label="Continue with email" style={{ marginTop: 4 }} onPress={() => router.push({ pathname: '/about', params: { email } })} />
        </View>
        <T s={15} c={colors.ink2} align="center" style={{ marginTop: 22, marginHorizontal: 10 }}>
          Already have an account?{' '}
          <T s={15} w={700} c={colors.green} onPress={() => router.replace('/signin')}>Sign in</T>
        </T>
      </Page>
      <T s={13} lh={19} c={colors.ink2} align="center" style={{ position: 'absolute', left: 26, right: 26, bottom: e.bottom + 4 }}>
        By continuing you agree to Gomzo’s <T s={13} u c={colors.ink2} onPress={() => openSite('/terms')}>Terms</T> and{' '}
        <T s={13} u c={colors.ink2} onPress={() => openSite('/privacy')}>Privacy</T>. We never see your Apple or Google password.
      </T>
    </View>
  );
}
