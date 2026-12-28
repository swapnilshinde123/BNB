import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { bookPath, getHome, Home, img, money, openSite, SITE, whatsapp } from '@/api';
import { colors, radius, shadow } from '@/theme';
import { Button, Empty, Heart, Loading, Rating, T } from '@/ui';

const AMENITY_ICONS: [RegExp, keyof typeof Feather.glyphMap][] = [
  [/wi-?fi|internet/i, 'wifi'], [/tv|television/i, 'tv'], [/park/i, 'truck'], [/kitchen|cook/i, 'coffee'], [/ac|air/i, 'wind'],
  [/wash/i, 'refresh-cw'], [/pool|swim/i, 'droplet'], [/work|desk/i, 'monitor'], [/pet/i, 'heart'], [/lift|elevator/i, 'arrow-up'],
  [/power|backup|invert/i, 'zap'], [/security|cctv|guard/i, 'shield'], [/balcony|garden|view/i, 'sun'],
];
const amenityIcon = (a: string) => AMENITY_ICONS.find(([r]) => r.test(a))?.[1] || 'check';

export default function HomeDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [home, setHome] = useState<Home | null | undefined>(undefined);
  const [photo, setPhoto] = useState(0);
  const [more, setMore] = useState(false);
  useEffect(() => {
    getHome(String(id)).then((h) => setHome(h || null)).catch(() => setHome(null));
  }, [id]);

  if (home === undefined) return <View style={{ flex: 1, paddingTop: insets.top }}><Loading label="Opening home…" /></View>;
  if (!home) return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <Empty icon="home" title="Home not found" text="This home may no longer be listed." action={<Button label="Back to Explore" onPress={() => router.back()} style={{ marginTop: 8 }} />} />
    </View>
  );
  const photos = [home.image, ...(home.photos || [])].filter((p, i, a) => p && a.indexOf(p) === i);
  const desc = home.description || '';
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 130 + insets.bottom }} showsVerticalScrollIndicator={false}>
        <View>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={(e) => setPhoto(Math.round(e.nativeEvent.contentOffset.x / width))}>
            {photos.map((p, i) => <Image key={i} alt={`${home.name} photo ${i + 1}`} source={img(p, 1400)} style={{ width, height: 340 + insets.top }} contentFit="cover" transition={200} accessibilityLabel={`${home.name} photo ${i + 1}`} />)}
          </ScrollView>
          <View style={[s.topBar, { top: insets.top + 10 }]}>
            <Pressable style={s.round} onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))} accessibilityLabel="Back"><Feather name="chevron-left" size={22} color={colors.ink} /></Pressable>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable style={s.round} accessibilityLabel="Share this home" onPress={() => Share.share({ message: `${home.name} on Gomzo: ${SITE}/rooms/${home.id}` })}><Feather name="share" size={18} color={colors.ink} /></Pressable>
              <View style={s.round}><Heart id={home.id} /></View>
            </View>
          </View>
          {photos.length > 1 && <View style={s.counter}><T size={12} weight="bold" color="#fff">{photo + 1} / {photos.length}</T></View>}
        </View>

        <View style={s.body}>
          <View style={{ gap: 6 }}>
            {!!home.tag && <T size={12} weight="bold" color={colors.accent} style={{ letterSpacing: 1, textTransform: 'uppercase' }}>{home.tag}</T>}
            <T weight="extrabold" size={26} style={{ lineHeight: 32, letterSpacing: -0.3 }}>{home.name}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Rating home={home} size={15} />
              <T color={colors.inkSoft}>· {home.area}{home.city ? ', ' + home.city : ''}</T>
            </View>
          </View>

          <View style={s.specs}>
            {([['users', home.guests + ' guests'], ['moon', home.beds + (home.beds === 1 ? ' bed' : ' beds')], ['droplet', home.baths + (home.baths === 1 ? ' bath' : ' baths')], ['home', home.type]] as const).map(([icon, label]) => (
              <View key={label} style={s.spec}><Feather name={icon} size={18} color={colors.green} /><T size={13} weight="semibold" lines={1}>{label}</T></View>
            ))}
          </View>

          {!!home.offerPercent && (
            <View style={s.offer}><Feather name="gift" size={20} color={colors.accent} /><View style={{ flex: 1 }}>
              <T weight="bold">{home.offerTitle || `${home.offerPercent}% off your stay`}</T>
              <T size={13} color={colors.inkSoft}>Applied when you request your dates.</T>
            </View></View>
          )}

          {!!home.host?.name && (
            <View style={s.host}>
              {home.host.picture ? <Image alt={home.host.name} source={home.host.picture} style={s.hostPic} /> : <View style={[s.hostPic, s.hostInitial]}><T weight="bold" color="#fff" size={18}>{home.host.name[0]}</T></View>}
              <View style={{ flex: 1 }}><T weight="bold">Hosted by {home.host.name}</T>{!!home.host.since && <T size={13} color={colors.inkSoft}>Hosting since {new Date(home.host.since).getFullYear()}</T>}</View>
            </View>
          )}

          {!!desc && (
            <View style={{ gap: 6 }}>
              <T weight="bold" size={18}>About this home</T>
              <T color={colors.inkSoft} style={{ lineHeight: 23 }} lines={more ? undefined : 5}>{desc}</T>
              {desc.length > 220 && <Pressable onPress={() => setMore(!more)} hitSlop={8}><T weight="bold" style={{ textDecorationLine: 'underline' }}>{more ? 'Show less' : 'Read more'}</T></Pressable>}
            </View>
          )}

          {!!home.amenities?.length && (
            <View style={{ gap: 10 }}>
              <T weight="bold" size={18}>What this place offers</T>
              <View style={s.amenities}>
                {home.amenities.slice(0, 12).map((a) => <View key={a} style={s.amenity}><Feather name={amenityIcon(a)} size={16} color={colors.green} /><T size={14} lines={1} style={{ flex: 1 }}>{a}</T></View>)}
              </View>
            </View>
          )}

          <Pressable style={s.help} onPress={() => Linking.openURL(whatsapp(`Hi Gomzo, I have a question about ${home.name}.`))}>
            <Feather name="message-circle" size={20} color={colors.green} />
            <View style={{ flex: 1 }}><T weight="bold">Questions about this home?</T><T size={13} color={colors.inkSoft}>Ask Gomzo on WhatsApp before you request.</T></View>
            <Feather name="chevron-right" size={20} color={colors.muted} />
          </Pressable>
        </View>
      </ScrollView>

      <View style={[s.bar, { paddingBottom: insets.bottom + 12 }]}>
        <View style={{ flex: 1 }}>
          <T weight="extrabold" size={19}>{money(home.price)} <T size={14} color={colors.inkSoft}>/ night</T></T>
          {!!home.cleaningFee && <T size={12} color={colors.inkSoft}>+ {money(home.cleaningFee)} cleaning</T>}
        </View>
        <Button label="Request to book" kind="accent" onPress={() => openSite(bookPath(home.id))} style={{ paddingHorizontal: 22 }} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  topBar: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  round: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.94)', alignItems: 'center', justifyContent: 'center' },
  counter: { position: 'absolute', right: 16, bottom: 44, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  body: { marginTop: -28, backgroundColor: colors.paper, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, gap: 22 },
  specs: { flexDirection: 'row', gap: 8 },
  spec: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 4, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line },
  offer: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.accentSoft, borderRadius: radius.md, padding: 14 },
  host: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 4 },
  hostPic: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.chip },
  hostInitial: { backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  amenities: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  amenity: { width: '50%', flexDirection: 'row', gap: 10, alignItems: 'center', paddingRight: 10 },
  help: { flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.md, padding: 16, borderWidth: 1, borderColor: colors.line },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 12, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line, ...shadow },
});
