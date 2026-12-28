import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, TextInput, View, type TextInputInstance } from 'react-native';
import { Icon } from '@/icon';
import { colors, font, solid } from '@/theme';
import { Btn, Page, T, TopBar, useEdges } from '@/ui';

// Sign up, step 2 of 2: the 6-digit email code.
export default function Verify() {
  const p = useLocalSearchParams<{ email?: string; name?: string }>();
  const e = useEdges();
  const [code, setCode] = useState('');
  const [left, setLeft] = useState(42);
  const input = useRef<TextInputInstance>(null);
  useEffect(() => {
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <View style={{ flex: 1 }}>
      <Page bottom={120}>
        <TopBar right={<T s={14} w={700} c={colors.ink2}>2 of 2</T>} />
        <View style={[solid, { width: 72, height: 72, borderRadius: 26, alignSelf: 'center', marginTop: 22, alignItems: 'center', justifyContent: 'center' }]}>
          <Icon name="chat" size={30} />
        </View>
        <T s={28} w={800} ls={-0.6} align="center" style={{ marginTop: 18 }}>Check your email</T>
        <T s={15} lh={22} c={colors.ink2} align="center" style={{ marginTop: 8, marginHorizontal: 16 }}>
          {'We sent a 6-digit code to\n'}
          <T s={15} lh={22} w={700}>{p.email || 'your email'}</T>
        </T>
        <Pressable accessibilityLabel="6-digit code" onPress={() => input.current?.focus()} style={{ flexDirection: 'row', gap: 8, marginTop: 24 }}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={{ flex: 1, height: 60, borderRadius: 18, backgroundColor: '#fff', borderWidth: i === code.length ? 2 : 1, borderColor: i === code.length ? colors.green : colors.line, alignItems: 'center', justifyContent: 'center' }}>
              <T s={26} w={800}>{code[i] || ''}</T>
            </View>
          ))}
        </Pressable>
        <TextInput
          ref={input}
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          autoFocus
          maxLength={6}
          style={{ position: 'absolute', opacity: 0, height: 1, width: 1, fontFamily: font[400] }}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 18, marginHorizontal: 4 }}>
          <T s={15} c={colors.ink2} onPress={left ? undefined : () => setLeft(42)}>{left ? `Resend in 0:${String(left).padStart(2, '0')}` : 'Resend code'}</T>
          <T s={15} w={700} c={colors.green} onPress={() => router.back()}>Change email</T>
        </View>
        <T s={13} lh={19} c={colors.ink2} style={{ marginTop: 18, marginHorizontal: 4 }}>Can’t find it? Check spam or promotions. The code works for 10 minutes.</T>
      </Page>
      <Btn
        label="Verify"
        style={{ position: 'absolute', left: 16, right: 16, bottom: e.bottom, opacity: code.length === 6 ? 1 : 0.5 }}
        onPress={code.length === 6 ? () => router.replace({ pathname: '/done', params: { name: p.name } }) : undefined}
      />
    </View>
  );
}
