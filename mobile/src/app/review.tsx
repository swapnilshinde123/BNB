import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Icon, type IconName } from '@/icon';
import { SAMPLE } from '@/sample';
import { colors, font, solid } from '@/theme';
import { Btn, Glass, Page, T, TopBar, useEdges } from '@/ui';

const WORDS = ['', 'Poor', 'Okay', 'Good', 'Great', 'Loved it'];
const TAGS: [IconName, string][] = [
  ['check', 'Clean'],
  ['user', 'Great host'],
  ['pin', 'Location'],
  ['wifi', 'Fast Wi-Fi'],
];

export default function Review() {
  const e = useEdges();
  const [stars, setStars] = useState(5);
  const [text, setText] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  return (
    <View style={{ flex: 1 }}>
      <Page bottom={120}>
        <TopBar title="Rate your stay" />
        <Glass style={{ marginTop: 16, padding: 22, borderRadius: 30, alignItems: 'center' }}>
          <Image alt="" source={SAMPLE.trip.photo} style={{ width: 72, height: 72, borderRadius: 22 }} />
          <T s={24} w={800} align="center" style={{ marginTop: 12 }}>How was {SAMPLE.trip.home}?</T>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} accessibilityLabel={`${n} stars`} onPress={() => setStars(n)} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="star" size={34} color={colors.star} fill={n <= stars ? colors.star : 'none'} />
              </Pressable>
            ))}
          </View>
          <T s={14} w={700} c={colors.ink2} style={{ marginTop: 4 }}>{WORDS[stars]}</T>
        </Glass>
        <View style={{ gap: 8, marginTop: 12 }}>
          <T s={13} w={700} c={colors.ink2}>Tell other guests about it</T>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            placeholder="Clean, quiet and the host replied in minutes…"
            placeholderTextColor={colors.ink2}
            accessibilityLabel="Your review"
            style={{ height: 130, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 22, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.line, fontFamily: font[400], fontSize: 15, color: colors.ink, textAlignVertical: 'top', outlineWidth: 0 } as object}
          />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {TAGS.map(([ic, t]) => {
            const on = tags.includes(t);
            return (
              <Pressable key={t} accessibilityLabel={t} accessibilityState={{ selected: on }} onPress={() => setTags(on ? tags.filter((x) => x !== t) : [...tags, t])} style={[on ? { backgroundColor: colors.ink } : solid, { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: 19 }]}>
                <Icon name={ic} size={16} color={on ? '#fff' : colors.ink} />
                <T s={14} w={600} c={on ? '#fff' : colors.ink}>{t}</T>
              </Pressable>
            );
          })}
        </View>
      </Page>
      <Btn label="Post review" s={16} style={{ position: 'absolute', left: 16, right: 16, bottom: e.bottom }} onPress={() => router.back()} />
    </View>
  );
}
