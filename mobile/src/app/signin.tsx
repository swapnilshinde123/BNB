import { router } from 'expo-router';
import { Platform, View } from 'react-native';
import { openSite } from '@/api';
import { Icon } from '@/icon';
import { colors } from '@/theme';
import { Btn, Glass, IconBtn, Logo, Page, T } from '@/ui';

export default function SignIn() {
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));
  return (
    <Page>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
        <IconBtn icon="close" iconSize={18} size={46} r={23} label="Close" onPress={close} />
      </View>
      <View style={{ marginTop: 20, alignItems: 'center' }}>
        <Logo h={40} />
        <T s={28} w={800} ls={-0.6} style={{ marginTop: 24 }}>Sign in to book</T>
        <T s={16} lh={23} c={colors.ink2} align="center" style={{ marginTop: 8, marginHorizontal: 20 }}>So your host knows who’s coming, and you can track your booking.</T>
      </View>
      <View style={{ marginTop: 24, gap: 10 }}>
        {Platform.OS !== 'android' ? <Btn label="Sign in with Apple" kind="black" s={16} onPress={() => openSite('/login')} /> : null}
        <Btn label="Continue with Google" kind="white" s={16} onPress={() => openSite('/login')} />
        <Btn label="Continue with email" kind="grey" s={16} icon="mail" onPress={() => router.push('/signup')} />
      </View>
      <Glass style={{ marginTop: 22, padding: 18, borderRadius: 26, gap: 12 }}>
        {['Free to request, pay only after the host says yes', 'Free cancellation until 24 hours before check-in', 'We never see your password'].map((t) => (
          <View key={t} style={{ flexDirection: 'row', gap: 10 }}>
            <Icon name="check" size={18} color={colors.green} width={2.4} />
            <T s={14} c={colors.ink2} style={{ flex: 1 }}>{t}</T>
          </View>
        ))}
      </Glass>
      <T s={13} c={colors.ink2} align="center" style={{ marginTop: 18, marginHorizontal: 10 }}>
        By continuing you agree to Gomzo’s <T s={13} u c={colors.ink2} onPress={() => openSite('/terms')}>Terms</T> and{' '}
        <T s={13} u c={colors.ink2} onPress={() => openSite('/privacy')}>Privacy</T>.
      </T>
      <T s={15} c={colors.ink2} align="center" style={{ marginTop: 10 }}>
        New to Gomzo? <T s={15} w={700} c={colors.green} onPress={() => router.replace('/signup')}>Create account</T>
      </T>
    </Page>
  );
}
