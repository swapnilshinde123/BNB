import { Image } from "expo-image";
import * as Linking from "expo-linking";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, Share, useWindowDimensions, View } from "react-native";
import { getHome, getTakenNights, SITE, whatsapp, type Home } from "@/api";
import { favourite } from "@/filter";
import { Icon, type IconName } from "@/icon";
import { useSaved } from "@/saved";
import { colors, glass, solid } from "@/theme";
import { nights, quote, range, useSearch } from "@/trip";
import { Back, Btn, Empty, IconBtn, Screen, T, Tag, Tap, useEdges } from "@/ui";
import {
  DepthHost,
  Gallery,
  haptic,
  LiquidHeart,
  photoTag,
  Reveal,
  RollingPrice,
  Skel,
} from "@/anim";

const AMENITY: [RegExp, IconName][] = [
  [/wi-?fi|internet/i, "wifi"],
  [/air|ac\b/i, "snow"],
  [/park/i, "car"],
  [/work|desk/i, "desk"],
  [/kitchen|cook/i, "home"],
  [/wash|laundry/i, "gear"],
  [/lift|elevator/i, "list"],
  [/pet/i, "heart"],
  [/key|lock|self/i, "key"],
];

export default function HomeDetails() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const e = useEdges();
  const { width } = useWindowDimensions();
  const s = useSearch();
  const { isSaved, toggle } = useSaved();
  const [home, setHome] = useState<Home | null | undefined>(undefined);
  useEffect(() => {
    getHome(id)
      .then((h) => setHome(h ?? null))
      .catch(() => setHome(null));
    // Warm the calendar now, so Dates opens with taken nights already known.
    getTakenNights(id);
  }, [id]);

  if (home === undefined)
    return (
      <Screen>
        <View
          style={{ paddingTop: e.top, paddingHorizontal: 16 }}
          accessibilityLabel="Loading home"
        >
          <Back />
          <Skel style={{ marginTop: 14, height: 250, borderRadius: 34 }} />
          <Skel
            style={{
              marginTop: 16,
              height: 24,
              width: "70%",
              borderRadius: 12,
              alignSelf: "center",
            }}
          />
          <Skel
            style={{
              marginTop: 10,
              height: 14,
              width: "55%",
              borderRadius: 7,
              alignSelf: "center",
            }}
          />
          <View style={{ flexDirection: "row", gap: 10, marginTop: 16 }}>
            <Skel style={{ flex: 1, height: 74, borderRadius: 24 }} />
            <Skel style={{ flex: 1, height: 74, borderRadius: 24 }} />
            <Skel style={{ flex: 1, height: 74, borderRadius: 24 }} />
          </View>
        </View>
      </Screen>
    );
  if (!home)
    return (
      <Screen>
        <View style={{ paddingTop: e.top, paddingHorizontal: 16 }}>
          <Back />
          <Empty
            title="Home not found"
            text="It may have been taken off Gomzo."
            action="Explore homes"
            onPress={() => router.replace("/(tabs)")}
          />
        </View>
      </Screen>
    );

  const photos = [home.image, ...(home.photos || [])].filter(
    (p, i, a) => p && a.indexOf(p) === i,
  );
  const n = nights(s.checkIn, s.checkOut);
  const q = quote(home.price, n || 1, home.cleaningFee || 0);
  const tag = favourite(home);
  const years = home.host?.since
    ? Math.max(
        1,
        new Date().getFullYear() - new Date(home.host.since).getFullYear(),
      )
    : 0;
  const host = home.host?.name?.split(" ")[0] || "Gomzo";
  const saved = isSaved(home.id);
  const cardW = width - 32 - 20;
  const stat = (big: string, small: string) => (
    <View
      style={[
        solid,
        {
          flex: 1,
          paddingVertical: 14,
          paddingHorizontal: 8,
          borderRadius: 24,
          alignItems: "center",
        },
      ]}
    >
      <T s={22} w={700}>
        {big}
      </T>
      <T s={13} c={colors.ink2}>
        {small}
      </T>
    </View>
  );

  return (
    <DepthHost>
      <Screen>
        <Reveal style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={{
              paddingTop: e.top,
              paddingHorizontal: 16,
              paddingBottom: 140,
            }}
            showsVerticalScrollIndicator={false}
          >
            <View
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              <Back />
              <View style={{ flexDirection: "row", gap: 8 }}>
                <IconBtn
                  icon="share"
                  label="Share"
                  onPress={() =>
                    Share.share({
                      message: `${home.name} on Gomzo: ${SITE}/rooms/${home.id}`,
                    })
                  }
                />
                <Tap
                  label={saved ? "Remove from saved" : "Save"}
                  onPress={() => {
                    haptic.tap();
                    toggle(home.id);
                  }}
                  style={[
                    solid,
                    {
                      width: 48,
                      height: 48,
                      borderRadius: 16,
                      alignItems: "center",
                      justifyContent: "center",
                    },
                  ]}
                >
                  <LiquidHeart on={saved} size={21} />
                </Tap>
              </View>
            </View>
            <View
              style={[glass, { marginTop: 14, padding: 10, borderRadius: 34 }]}
            >
              <Gallery
                photos={photos}
                width={cardW}
                height={230}
                radius={26}
                label={home.name}
                tag={from ? photoTag(from, home.id) : undefined}
              />
              <View
                style={{
                  alignItems: "center",
                  paddingTop: 18,
                  paddingHorizontal: 8,
                  paddingBottom: 10,
                }}
              >
                {tag ? (
                  <View style={{ alignSelf: "center" }}>
                    <Tag label={tag} />
                  </View>
                ) : null}
                <T
                  s={26}
                  w={800}
                  ls={-0.5}
                  align="center"
                  style={{ marginTop: 10 }}
                >
                  {home.name}
                </T>
                <T
                  s={15}
                  c={colors.ink2}
                  align="center"
                  style={{ marginTop: 4 }}
                >
                  {home.type || "Entire home"} in {home.area} · {home.guests}{" "}
                  guests · {home.beds || 1} bedroom
                </T>
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
              {stat(Number(home.rating) > 0 ? home.rating : "New", "Rating")}
              {stat(String(home.reviews || 0), "Reviews")}
              {stat(years ? `${years} yr` : "New", "Hosting")}
            </View>
            <View
              style={[
                solid,
                {
                  flexDirection: "row",
                  gap: 12,
                  alignItems: "center",
                  marginTop: 12,
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  borderRadius: 24,
                },
              ]}
            >
              {home.host?.picture ? (
                <Image
                  alt=""
                  source={home.host.picture}
                  style={{ width: 44, height: 44, borderRadius: 14 }}
                />
              ) : (
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 14,
                    backgroundColor: colors.greenTint,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <T w={800} c={colors.green}>
                    {host[0]}
                  </T>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <T s={15} w={700}>
                  Hosted by {host}
                </T>
                <T s={13} c={colors.ink2}>
                  Replies in about an hour
                </T>
              </View>
              <Btn
                label="Message"
                kind="black"
                h={36}
                s={14}
                style={{ backgroundColor: colors.ink, paddingHorizontal: 16 }}
                onPress={() =>
                  Linking.openURL(
                    whatsapp(`Hi, I have a question about ${home.name}`),
                  )
                }
              />
            </View>
            {home.offerPercent ? (
              <View
                style={{
                  flexDirection: "row",
                  gap: 12,
                  marginTop: 12,
                  paddingVertical: 14,
                  paddingHorizontal: 16,
                  borderRadius: 22,
                  backgroundColor: "rgba(232,240,235,0.9)",
                }}
              >
                <Icon name="award" size={22} color={colors.green} />
                <T s={14} lh={20} c={colors.greenInk} style={{ flex: 1 }}>
                  <T s={14} w={700} c={colors.greenInk}>
                    {home.offerTitle || `${home.offerPercent}% off`}
                  </T>{" "}
                  applied at checkout.
                </T>
              </View>
            ) : null}
            {home.description ? (
              <View
                style={[
                  solid,
                  { marginTop: 12, padding: 18, borderRadius: 26 },
                ]}
              >
                <T s={17} w={800}>
                  About this home
                </T>
                <T
                  s={15}
                  lh={22}
                  c={colors.ink2}
                  style={{ marginTop: 6 }}
                  lines={8}
                >
                  {home.description}
                </T>
              </View>
            ) : null}
            {home.amenities?.length ? (
              <View style={{ marginTop: 12 }}>
                <T
                  s={17}
                  w={800}
                  style={{ marginHorizontal: 4, marginBottom: 10 }}
                >
                  What this place offers
                </T>
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}
                >
                  {home.amenities.slice(0, 14).map((a) => (
                    <View
                      key={a}
                      style={[
                        solid,
                        {
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          height: 38,
                          paddingHorizontal: 14,
                          borderRadius: 19,
                        },
                      ]}
                    >
                      <Icon
                        name={AMENITY.find(([r]) => r.test(a))?.[1] || "check"}
                        size={16}
                      />
                      <T s={14} w={600}>
                        {a}
                      </T>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>
        </Reveal>
        <View
          style={[
            glass,
            {
              position: "absolute",
              left: 16,
              right: 16,
              bottom: e.bottom - 6,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingVertical: 10,
              paddingRight: 10,
              paddingLeft: 22,
              borderRadius: 34,
              backgroundColor: "rgba(255,255,255,0.86)",
            },
          ]}
        >
          <View>
            <RollingPrice value={n ? q.stay : home.price} s={22} w={700} />
            <T
              s={13}
              c={colors.ink2}
              onPress={() =>
                router.push({ pathname: "/dates", params: { home: home.id } })
              }
            >
              {n
                ? `${range(s.checkIn, s.checkOut)} · ${n} ${n === 1 ? "night" : "nights"}`
                : "per night · add dates"}
            </T>
          </View>
          <Btn
            label="Reserve"
            s={16}
            style={{ paddingHorizontal: 30 }}
            onPress={() =>
              n
                ? router.push({ pathname: "/request", params: { id: home.id } })
                : router.push({ pathname: "/dates", params: { home: home.id } })
            }
          />
        </View>
      </Screen>
    </DepthHost>
  );
}
