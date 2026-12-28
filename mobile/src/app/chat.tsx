import type { ComponentRef } from 'react';
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { Icon, type IconName } from '@/icon';
import { SAMPLE } from '@/sample';
import { colors, font, glass, solid } from '@/theme';
import { Btn, IconBtn, Screen, T, Tap, useEdges } from '@/ui';

type Msg = { me: boolean; text: string; at: string };
const START: Msg[] = [
  { me: true, text: 'Hi Harsh! We land in Pune at 11 AM. Can we check in a bit early?', at: '10:02' },
  { me: false, text: 'Hi! Yes, the flat will be ready by 11:30. 😊', at: '10:05' },
];
const AFTER: Msg[] = [
  { me: false, text: 'Call me when you reach the society gate.', at: '10:06' },
  { me: true, text: 'Perfect, thank you!', at: '10:07 · Seen' },
];
const PHONE = '+91 98765 43210';
const now = () => new Date().toTimeString().slice(0, 5);

function Bubble({ m }: { m: Msg }) {
  return (
    <View
      style={[
        { paddingVertical: 11, paddingHorizontal: 14, borderRadius: 22 },
        m.me ? { backgroundColor: colors.green, marginLeft: 56, borderBottomRightRadius: 6 } : [solid, { marginRight: 56, borderBottomLeftRadius: 6 }],
      ]}
    >
      <T s={15} lh={21} c={m.me ? '#fff' : colors.ink}>{m.text}</T>
      <T s={13} c={m.me ? 'rgba(255,255,255,0.75)' : 'rgba(29,33,31,0.6)'} align="right" style={{ marginTop: 4 }}>{m.at}</T>
    </View>
  );
}

export default function Chat() {
  const e = useEdges();
  const t = SAMPLE.trip;
  const [more, setMore] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const send = (v = text) => {
    if (!v.trim()) return;
    setMore((m) => [...m, { me: true, text: v.trim(), at: now() }]);
    setText('');
    setTimeout(() => list.current?.scrollToEnd(), 50);
  };
  const quick: [IconName, string][] = [
    ['wifi', 'Wi-Fi?'],
    ['car', 'Parking?'],
    ['pin', 'Directions'],
  ];
  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[glass, { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: e.top, paddingHorizontal: 16, paddingBottom: 12, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, borderTopWidth: 0 }]}>
          <IconBtn icon="back" label="Back" size={44} r={15} onPress={() => router.back()} />
          <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: colors.amber, alignItems: 'center', justifyContent: 'center' }}>
            <T w={800}>H</T>
          </View>
          <View style={{ flex: 1 }}>
            <T s={16} w={700}>{t.host}</T>
            <T s={13} c={colors.ink2}>Host · usually replies in an hour</T>
          </View>
        </View>
        <Tap label="Trip details" onPress={() => router.push('/trip')} style={[solid, { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, marginHorizontal: 16, paddingVertical: 8, paddingLeft: 8, paddingRight: 12, borderRadius: 20 }]}>
          <Image alt="" source={t.photo} style={{ width: 40, height: 40, borderRadius: 12 }} />
          <T s={13.5} w={600} style={{ flex: 1 }}>{t.home} · {t.dates} · Confirmed</T>
          <Icon name="chev" size={18} color={colors.ink2} />
        </Tap>
        <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', gap: 8, padding: 16 }} onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}>
          <View style={{ alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.7)' }}>
            <T s={13} w={700} c={colors.ink2}>Today</T>
          </View>
          {START.map((m) => <Bubble key={m.at} m={m} />)}
          <View style={{ marginRight: 40, padding: 14, borderRadius: 22, borderBottomLeftRadius: 6, backgroundColor: '#fff', borderWidth: 1.5, borderColor: colors.green }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name="user" size={14} color={colors.green} />
              <T s={13} w={700} c={colors.green}>{t.host} shared a contact number</T>
            </View>
            <T s={20} w={700} ls={0.3} style={{ marginTop: 6 }}>{PHONE}</T>
            <T s={13} c={colors.ink2}>Shared for your stay · visible until check-out</T>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Btn label="Call" h={42} s={14} style={{ flex: 1 }} onPress={() => Linking.openURL('tel:' + PHONE.replace(/\s/g, ''))} />
              <Btn label={copied ? 'Copied' : 'Copy'} kind="grey" h={42} s={14} style={{ flex: 1 }} onPress={() => Clipboard.setStringAsync(PHONE).then(() => setCopied(true))} />
            </View>
          </View>
          {[...AFTER, ...more].map((m, i) => <Bubble key={i + m.at} m={m} />)}
        </ScrollView>
        <View style={[glass, { paddingTop: 10, paddingHorizontal: 14, paddingBottom: e.bottom, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderBottomWidth: 0 }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 10 }}>
            {quick.map(([ic, q]) => (
              <Tap key={q} label={q} onPress={() => send(q)} style={[solid, { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: 19 }]}>
                <Icon name={ic} size={16} />
                <T s={14} w={600}>{q}</T>
              </Tap>
            ))}
          </ScrollView>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <IconBtn icon="plus" label="Add photo" kind="grey" size={44} r={22} />
            <View style={{ flex: 1, height: 46, paddingHorizontal: 16, borderRadius: 23, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line, justifyContent: 'center' }}>
              <TextInput
                value={text}
                onChangeText={setText}
                onSubmitEditing={() => send()}
                placeholder="Message"
                placeholderTextColor={colors.ink3}
                accessibilityLabel="Message"
                returnKeyType="send"
                style={{ fontFamily: font[400], fontSize: 16, color: colors.ink, paddingVertical: 0, outlineWidth: 0 } as object}
              />
            </View>
            <Tap label="Send" onPress={() => send()} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="send" size={20} color="#fff" />
            </Tap>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
