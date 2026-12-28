import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { openSite, SITE } from '@/api';
import { signIn, useAuth } from '@/auth';
import { colors } from '@/theme';
import { Btn, IconBtn, Screen, T, useEdges } from '@/ui';

const HOME = new URL(SITE).host;
const same = (u: string) => {
  try {
    const h = new URL(u).host;
    return h === HOME || h === 'gomzo.co';
  } catch {
    return false;
  }
};

// The website's real booking and payment pages inside the app, signed in as the guest: details, guest ID,
// review, then UPI (opens the UPI app) or Cashfree online payment and "Mark as paid".
export default function Book() {
  const p = useLocalSearchParams<{ path?: string; title?: string }>();
  const { token } = useAuth();
  const e = useEdges();
  const [busy, setBusy] = useState(true);
  const [onBookings, setOnBookings] = useState(false);
  const [round, setRound] = useState(0);
  const signing = useRef(false);
  const login = () => {
    if (signing.current) return;
    signing.current = true;
    signIn()
      .then((u) => u && setRound((n) => n + 1))
      .catch(() => {})
      .finally(() => (signing.current = false));
  };
  const path = p.path && p.path.startsWith('/') ? p.path : '/my-bookings';
  const uri = `${SITE}/api/auth/app/session?next=${encodeURIComponent(path)}`;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

  if (Platform.OS === 'web') {
    return (
      <Screen>
        <View style={{ paddingTop: e.top, paddingHorizontal: 16, gap: 16 }}>
          <IconBtn icon="close" label="Close" onPress={close} />
          <Btn label="Open on gomzo.co" onPress={() => openSite(path)} />
        </View>
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#fff' }}>
      <View style={{ paddingTop: e.top - 10, paddingBottom: 10, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#e4ecf1' }}>
        <IconBtn icon="close" label="Close" onPress={close} />
        <T s={17} w={700} style={{ flex: 1 }} lines={1}>{p.title || 'Gomzo'}</T>
        {busy ? <ActivityIndicator color={colors.green} /> : null}
      </View>
      <WebView
        key={round + (token || '')}
        source={{ uri, headers: token ? { Authorization: 'Bearer ' + token } : {} }}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        domStorageEnabled
        javaScriptCanOpenWindowsAutomatically
        setSupportMultipleWindows={false}
        originWhitelist={['*']}
        onLoadStart={() => setBusy(true)}
        onLoadEnd={() => setBusy(false)}
        onNavigationStateChange={(n) => {
          const at = same(n.url) ? new URL(n.url).pathname : '';
          setOnBookings(at === '/my-bookings');
          if (at === '/login') login();
        }}
        onShouldStartLoadWithRequest={(r) => {
          // Google sign-in can't run inside an app's web view, so sign in through the phone's browser and reload.
          if (same(r.url) && /^\/(login|api\/auth\/google)/.test(new URL(r.url).pathname)) {
            login();
            return false;
          }
          // UPI apps, phone calls, WhatsApp and mail open outside the app; payment pages stay inside.
          if (!/^https?:/i.test(r.url) || /^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(r.url)) {
            Linking.openURL(r.url).catch(() => {});
            return false;
          }
          return true;
        }}
        style={{ flex: 1 }}
      />
      {onBookings ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: e.bottom - 10, backgroundColor: '#e4ecf1' }}>
          <Btn label="Done · see my trips" onPress={() => router.dismissTo('/(tabs)/trips')} />
        </View>
      ) : null}
    </View>
  );
}
