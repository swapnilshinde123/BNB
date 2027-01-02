import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import type { ComponentRef } from 'react';
import { useEffect, useRef, useState } from 'react';
import { AppState, KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { img } from '@/api';
import { authed } from '@/auth';
import { span, stage, useHomeMap } from '@/bookings';
import { sendMessage, type ChatMessage, type Thread } from '@/chat';
import { Icon, type IconName } from '@/icon';
import { colors, font, glass, solid } from '@/theme';
import { IconBtn, Loading, Screen, T, Tap, useEdges } from '@/ui';

// Time a message is sent, read in the send handler.
const now = () => Date.now();
const time = (t: number) => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const day = (t: number) => new Date(t).toDateString();
const dayLabel = (t: number) => (day(t) === new Date().toDateString() ? 'Today' : new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }));

function Bubble({ m, mine, seen }: { m: ChatMessage; mine: boolean; seen: boolean }) {
  const sending = m.id.startsWith('pending-');
  return (
    <View style={[{ paddingVertical: 11, paddingHorizontal: 14, borderRadius: 22, maxWidth: '82%', opacity: sending ? 0.65 : 1 }, mine ? { alignSelf: 'flex-end', backgroundColor: colors.green, borderBottomRightRadius: 6 } : [solid, { alignSelf: 'flex-start', borderBottomLeftRadius: 6 }]]}>
      <T s={15} lh={21} c={mine ? '#fff' : colors.ink}>{m.body}</T>
      <T s={12} c={mine ? 'rgba(255,255,255,0.75)' : 'rgba(29,33,31,0.6)'} align="right" style={{ marginTop: 4 }}>
        {sending ? 'Sending…' : time(m.created_at)}
        {mine && seen && !sending ? ' · Seen' : ''}
      </T>
    </View>
  );
}

// Chat with the host of one booking. New messages arrive every few seconds while the chat is open.
export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const e = useEdges();
  const homes = useHomeMap();
  const [t, setT] = useState<Thread | null>(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    let live = true;
    const load = () =>
      authed('/api/messages?booking=' + encodeURIComponent(id))
        .then(async (r) => {
          const d = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error((d as { error?: string }).error || 'Could not open the chat.');
          if (live) setT(d as Thread);
        })
        .catch((x: Error) => live && setError(x.message));
    load();
    let timer = setInterval(load, 4000);
    const sub = AppState.addEventListener('change', (s) => {
      clearInterval(timer);
      if (s === 'active') {
        load();
        timer = setInterval(load, 4000);
      }
    });
    return () => {
      live = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [id]);

  const send = async (v = text) => {
    const body = v.trim();
    if (!body || busy) return;
    setBusy(true);
    setError('');
    // Optimistic: the message shows at once as "Sending…", then is swapped for the saved one,
    // or taken back with the text restored if it fails.
    const sentAt = now();
    const temp = 'pending-' + sentAt;
    setText('');
    setT((x) => (x ? { ...x, messages: [...x.messages, { id: temp, booking_id: id, side: 'guest', sender_name: '', body, created_at: sentAt }] } : x));
    try {
      const m = await sendMessage(id, body);
      setT((x) => (x ? { ...x, messages: x.messages.map((y) => (y.id === temp ? m : y)) } : x));
    } catch (x) {
      setT((t) => (t ? { ...t, messages: t.messages.filter((y) => y.id !== temp) } : t));
      setText((current) => current || body);
      setError((x as Error).message);
    }
    setBusy(false);
  };

  const h = t ? homes[t.booking.property_id] : undefined;
  const host = h?.host?.name?.split(' ')[0] || 'Your host';
  const msgs = t?.messages || [];
  const lastMine = [...msgs].reverse().find((m) => m.side === 'guest');
  const quick: [IconName, string][] = [
    ['clock', 'Can I check in early?'],
    ['wifi', 'What’s the Wi-Fi?'],
    ['car', 'Is there parking?'],
    ['pin', 'Please share the location'],
  ];

  return (
    <Screen>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={[glass, { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: e.top - 8, paddingHorizontal: 16, paddingBottom: 12, borderBottomLeftRadius: 28, borderBottomRightRadius: 28, borderTopWidth: 0 }]}>
          <IconBtn icon="back" label="Back" size={44} r={15} onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/inbox'))} />
          {h?.host?.picture ? (
            <Image alt="" source={h.host.picture} style={{ width: 44, height: 44, borderRadius: 15 }} />
          ) : (
            <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: colors.amber, alignItems: 'center', justifyContent: 'center' }}>
              <T w={800}>{host[0]}</T>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <T s={16} w={700}>{host}</T>
            <T s={13} c={colors.ink2}>Host · usually replies in an hour</T>
          </View>
        </View>
        {t ? (
          <Tap label="Trip details" onPress={() => router.push({ pathname: '/trip', params: { id } })} style={[solid, { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, marginHorizontal: 16, paddingVertical: 8, paddingLeft: 8, paddingRight: 12, borderRadius: 20 }]}>
            <Image alt="" source={img(h?.image, 200)} style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.fill }} />
            <T s={13.5} w={600} style={{ flex: 1 }} lines={1}>
              {t.booking.property_name} · {span(t.booking.check_in, t.booking.check_out)} · {stage({ ...t.booking, guests: 0, total: 0, created_at: '' }).label}
            </T>
            <Icon name="chev" size={18} color={colors.ink2} />
          </Tap>
        ) : null}
        <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'flex-end', gap: 8, padding: 16 }} onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })} keyboardShouldPersistTaps="handled">
          {!t && !error ? <Loading /> : null}
          {t && !msgs.length ? (
            <View style={{ alignItems: 'center', gap: 6, paddingVertical: 24 }}>
              <Icon name="chat" size={30} color={colors.ink2} />
              <T s={15} c={colors.ink2} align="center">Ask {host} anything about your stay. They’ll get a notification.</T>
            </View>
          ) : null}
          {msgs.map((m, i) => (
            <View key={m.id} style={{ gap: 8 }}>
              {i === 0 || day(msgs[i - 1].created_at) !== day(m.created_at) ? (
                <View style={{ alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 10, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.7)' }}>
                  <T s={13} w={700} c={colors.ink2}>{dayLabel(m.created_at)}</T>
                </View>
              ) : null}
              <Bubble m={m} mine={m.side === 'guest'} seen={m === lastMine && (t?.otherReadAt || 0) >= m.created_at} />
            </View>
          ))}
        </ScrollView>
        {error ? <T s={14} c={colors.dangerInk} style={{ marginHorizontal: 16, marginBottom: 6 }}>{error}</T> : null}
        <View style={[glass, { paddingTop: 10, paddingHorizontal: 14, paddingBottom: Math.max(e.bottom - 10, 14), borderTopLeftRadius: 28, borderTopRightRadius: 28, borderBottomWidth: 0 }]}>
          {!msgs.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 10 }} keyboardShouldPersistTaps="handled">
              {quick.map(([ic, q]) => (
                <Tap key={q} label={q} onPress={() => send(q)} style={[solid, { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: 19 }]}>
                  <Icon name={ic} size={16} />
                  <T s={14} w={600}>{q}</T>
                </Tap>
              ))}
            </ScrollView>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
            <View style={{ flex: 1, minHeight: 46, maxHeight: 120, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 23, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line, justifyContent: 'center' }}>
              <TextInput
                value={text}
                onChangeText={setText}
                multiline
                maxLength={2000}
                placeholder="Message"
                placeholderTextColor={colors.ink3}
                accessibilityLabel="Message"
                style={{ fontFamily: font[400], fontSize: 16, color: colors.ink, paddingVertical: 0, outlineWidth: 0 } as object}
              />
            </View>
            <Tap label="Send" onPress={() => send()} style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center', opacity: text.trim() && !busy ? 1 : 0.5 }}>
              <Icon name="send" size={20} color="#fff" />
            </Tap>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}
