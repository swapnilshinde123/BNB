import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { openSite } from '@/api';
import { signIn } from '@/auth';
import { Icon } from '@/icon';
import { colors } from '@/theme';
import { Back, Btn, Glass, Page, T, useEdges } from '@/ui';

// Create account: a Gomzo account is your Google account, nothing else to fill in.
export default function SignUp() {
  const e = useEdges();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const go = async () => {
    setBusy(true);
    setError('');
    try {
      const u = await signIn();
      if (u) router.replace({ pathname: '/done', params: { name: u.name } });
    } catch (x) {
      setError((x as Error).message);
    }
    setBusy(false);
  };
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
          <Btn label="Continue with Google" kind="white" busy={busy} onPress={go} />
          {error ? <T s={14} c={colors.dangerInk} align="center">{error}</T> : null}
        </View>
        <Glass style={{ marginTop: 22, padding: 18, borderRadius: 26, gap: 12 }}>
          {['One tap with your Google account', 'Your trips, payments and host chats in one place', 'Sign out any time from Profile'].map((t) => (
            <View key={t} style={{ flexDirection: 'row', gap: 10 }}>
              <Icon name="check" size={18} color={colors.green} width={2.4} />
              <T s={14} c={colors.ink2} style={{ flex: 1 }}>{t}</T>
            </View>
          ))}
        </Glass>
        <T s={15} c={colors.ink2} align="center" style={{ marginTop: 22, marginHorizontal: 10 }}>
          Already have an account?{' '}
          <T s={15} w={700} c={colors.green} onPress={() => router.replace('/signin')}>Sign in</T>
        </T>
      </Page>
      <T s={13} lh={19} c={colors.ink2} align="center" style={{ position: 'absolute', left: 26, right: 26, bottom: e.bottom + 4 }}>
        By continuing you agree to Gomzo’s <T s={13} u c={colors.ink2} onPress={() => openSite('/terms')}>Terms</T> and{' '}
        <T s={13} u c={colors.ink2} onPress={() => openSite('/privacy')}>Privacy</T>. We never see your Google password.
      </T>
    </View>
  );
}
