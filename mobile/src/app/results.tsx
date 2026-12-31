import { Image } from "expo-image";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from "react-native";
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  ZoomIn,
  useReducedMotion,
} from "react-native-reanimated";
import Svg, { Path, Rect } from "react-native-svg";
import { getHomes, img, money, type Home } from "@/api";
import { favourite, matches, ratingText } from "@/filter";
import { ListingCard, Pop, PressScale, Segment } from "@/motion";
import { colors, glass } from "@/theme";
import { nights, range, useSearch } from "@/trip";
import { Empty, IconBtn, T, useEdges } from "@/ui";
import {
  DepthHost,
  photoMorph,
  photoTag,
  SkelListing,
  SkelRowCard,
  staggerDelay,
} from "@/anim";

// A stable spot for each home on the drawn map, from its id.
function spot(id: string) {
  let n = 0;
  for (const c of id) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return {
    x: 0.1 + ((n % 1000) / 1000) * 0.66,
    y: 0.24 + (((n >> 10) % 1000) / 1000) * 0.3,
  };
}

type Mode = "map" | "list";

// Gomzo results: a List / Map switch under the search bar. On the map, homes sit in a row of cards
// along the bottom; swiping the row lights up that home's pin, and tapping a pin brings its card in.
export default function Results() {
  const e = useEdges();
  const still = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const s = useSearch();
  const n = nights(s.checkIn, s.checkOut);
  const [homes, setHomes] = useState<Home[] | null>(null);
  const [mode, setMode] = useState<Mode>("map");
  const [sel, setSel] = useState(0);
  const row = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    getHomes()
      .then(setHomes)
      .catch(() => setHomes([]));
  }, []);
  const list = useMemo(() => (homes ? matches(homes, s) : []), [homes, s]);
  const card = width - 56;
  const step = card + 16;
  const price = (h: Home) => money(n ? h.price * n : h.price);

  const toPin = (i: number) => {
    setSel(i);
    row.current?.scrollTo({ x: i * step, animated: !still });
  };
  const head = e.top + 124;

  return (
    <DepthHost>
      <View style={{ flex: 1, backgroundColor: colors.map }}>
        <View style={StyleSheet.absoluteFill}>
          <Svg
            width={width}
            height={height}
            viewBox="0 0 390 844"
            preserveAspectRatio="xMidYMid slice"
          >
            <Rect width={390} height={844} fill={colors.map} />
            <Path
              d="M0 200 C 90 240 140 170 230 220 S 360 290 400 250"
              stroke="#cfe0ec"
              strokeWidth={30}
              fill="none"
            />
            <Path
              d="M250 340 h120 v90 h-120z M30 380 h90 v70 h-90z"
              fill="#d6e6cf"
            />
            <Path
              d="M40 0 L120 844 M0 500 L390 410 M250 0 L330 844 M0 330 L390 320"
              stroke="#fff"
              strokeWidth={9}
              fill="none"
            />
            <Path d="M0 640 L390 720" stroke="#f3e2b5" strokeWidth={12} />
          </Svg>
          {list.map((h, i) => {
            const p = spot(h.id);
            const on = i === sel && mode === "map";
            return (
              <Animated.View
                key={h.id}
                entering={
                  still
                    ? undefined
                    : ZoomIn.delay(staggerDelay(i, 150)).springify().damping(14)
                }
                style={{
                  position: "absolute",
                  left: p.x * width,
                  top: p.y * height,
                  zIndex: on ? 3 : 1,
                  alignItems: "center",
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${h.name}, ${price(h)}`}
                  onPress={() => toPin(i)}
                >
                  {on ? (
                    <Pop key={`on-${h.id}`}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 6,
                          paddingVertical: 8,
                          paddingLeft: 8,
                          paddingRight: 13,
                          borderRadius: 20,
                          backgroundColor: colors.green,
                          boxShadow: "0px 6px 16px rgba(0,0,0,0.25)",
                        }}
                      >
                        <Image
                          alt=""
                          source={img(h.image, 100)}
                          style={{ width: 24, height: 24, borderRadius: 12 }}
                        />
                        <T s={13.5} w={800} c="#fff">
                          {price(h)}
                        </T>
                      </View>
                    </Pop>
                  ) : (
                    <View
                      style={{
                        paddingVertical: 7,
                        paddingHorizontal: 12,
                        borderRadius: 16,
                        backgroundColor: "#fff",
                        boxShadow: "0px 4px 10px rgba(0,0,0,0.14)",
                      }}
                    >
                      <T s={13} w={800}>
                        {price(h)}
                      </T>
                    </View>
                  )}
                </Pressable>
                <View
                  style={{
                    width: 8,
                    height: 8,
                    marginTop: 3,
                    borderRadius: 4,
                    backgroundColor: on ? colors.green : colors.ink,
                  }}
                />
              </Animated.View>
            );
          })}
        </View>

        {mode === "list" ? (
          <Animated.View
            entering={still ? undefined : FadeIn.duration(220)}
            exiting={still ? undefined : FadeOut.duration(160)}
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: "#f6f4ef", zIndex: 4 },
            ]}
          >
            <ScrollView
              contentContainerStyle={{
                paddingTop: head + 8,
                paddingHorizontal: 16,
                paddingBottom: e.bottom + 30,
              }}
              showsVerticalScrollIndicator={false}
            >
              <T s={13} c={colors.ink2} style={{ marginBottom: 16 }}>
                {n
                  ? `Total for ${n} ${n === 1 ? "night" : "nights"}, before GST`
                  : "Prices per night, before GST"}
              </T>
              {!homes ? (
                <>
                  <SkelListing width={width - 32} />
                  <SkelListing width={width - 32} />
                </>
              ) : null}
              {homes && !list.length ? (
                <Empty
                  title="No homes match"
                  text="Try other dates, fewer filters or another area."
                  action="Change search"
                  onPress={() => router.push("/search")}
                />
              ) : null}
              {list.map((h, i) => (
                <Animated.View
                  key={h.id}
                  entering={
                    still
                      ? undefined
                      : FadeInDown.delay(staggerDelay(i))
                          .springify()
                          .damping(18)
                  }
                >
                  <ListingCard h={h} n={n} width={width - 32} />
                </Animated.View>
              ))}
            </ScrollView>
          </Animated.View>
        ) : null}

        <Animated.View
          entering={still ? undefined : FadeInDown.springify().damping(18)}
          style={{
            position: "absolute",
            left: 16,
            right: 16,
            top: e.top - 8,
            zIndex: 6,
            gap: 8,
          }}
        >
          <View
            style={[
              glass,
              {
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                padding: 6,
                borderRadius: 24,
                backgroundColor: "rgba(255,255,255,0.94)",
              },
            ]}
          >
            <IconBtn
              icon="back"
              label="Back"
              size={44}
              r={18}
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/(tabs)")
              }
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change search"
              onPress={() => router.push("/search")}
              style={{ flex: 1, paddingHorizontal: 4 }}
            >
              <T s={15} w={800} lines={1}>
                {homes
                  ? `${list.length} ${list.length === 1 ? "home" : "homes"}`
                  : "Homes"}{" "}
                in {s.area || "Pune"}
              </T>
              <T s={13} c={colors.ink2} lines={1}>
                {[
                  s.checkIn ? range(s.checkIn, s.checkOut) : "Any week",
                  `${s.guests} ${s.guests === 1 ? "guest" : "guests"}`,
                ].join(" · ")}
              </T>
            </Pressable>
            <IconBtn
              icon="filter"
              label="Filters"
              size={44}
              r={18}
              onPress={() => router.push("/filters")}
            />
          </View>
          <View style={{ width: 200 }}>
            <Segment
              h={36}
              value={mode}
              onChange={setMode}
              items={[
                { key: "map", label: "Map" },
                { key: "list", label: "List" },
              ]}
            />
          </View>
        </Animated.View>

        {mode === "map" && list.length ? (
          <Animated.View
            entering={
              still ? undefined : FadeInUp.delay(250).springify().damping(18)
            }
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: e.bottom + 4,
              zIndex: 5,
            }}
          >
            <ScrollView
              ref={row}
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={step}
              decelerationRate="fast"
              contentContainerStyle={{ paddingHorizontal: 28, gap: 16 }}
              onMomentumScrollEnd={(ev) =>
                setSel(
                  Math.max(
                    0,
                    Math.min(
                      list.length - 1,
                      Math.round(ev.nativeEvent.contentOffset.x / step),
                    ),
                  ),
                )
              }
            >
              {list.map((h, i) => (
                <PressScale
                  key={h.id}
                  label={h.name}
                  onPress={() =>
                    router.push({
                      pathname: "/home/[id]",
                      params: { id: h.id, from: "map" },
                    })
                  }
                  style={[
                    glass,
                    {
                      width: card,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 16,
                      padding: 8,
                      borderRadius: 24,
                      backgroundColor: "rgba(255,255,255,0.96)",
                      borderWidth: i === sel ? 2 : 1,
                      borderColor: i === sel ? colors.green : colors.line,
                    },
                  ]}
                >
                  <Animated.View
                    sharedTransitionTag={photoTag("map", h.id)}
                    sharedTransitionStyle={photoMorph}
                    style={{ borderRadius: 18, overflow: "hidden" }}
                  >
                    <Image
                      alt=""
                      source={img(h.image, 400)}
                      style={{
                        width: 120,
                        height: 90,
                        borderRadius: 18,
                        backgroundColor: colors.fill,
                      }}
                      contentFit="cover"
                    />
                  </Animated.View>
                  <View style={{ flex: 1, justifyContent: "center", gap: 2 }}>
                    {favourite(h) ? (
                      <T s={12} w={700} c={colors.green}>
                        {favourite(h)}
                      </T>
                    ) : null}
                    <T s={16} w={700} lines={1}>
                      {h.name}
                    </T>
                    <T s={13} c={colors.ink2} lines={1}>
                      {ratingText(h)} · {h.area}
                    </T>
                    <T s={15} w={800}>
                      {price(h)}{" "}
                      <T s={13} w={500} c={colors.ink2}>
                        {n
                          ? `for ${n} ${n === 1 ? "night" : "nights"}`
                          : "night"}
                      </T>
                    </T>
                  </View>
                </PressScale>
              ))}
            </ScrollView>
          </Animated.View>
        ) : null}
        {mode === "map" && homes && !list.length ? (
          <View
            style={{
              position: "absolute",
              left: 16,
              right: 16,
              bottom: e.bottom + 10,
              zIndex: 5,
            }}
          >
            <View
              style={[
                glass,
                { borderRadius: 24, backgroundColor: "rgba(255,255,255,0.95)" },
              ]}
            >
              <Empty
                title="No homes match"
                text="Try other dates, fewer filters or another area."
                action="Change search"
                onPress={() => router.push("/search")}
              />
            </View>
          </View>
        ) : null}
        {!homes && mode === "map" ? (
          <View
            style={{
              position: "absolute",
              left: 28,
              bottom: e.bottom + 4,
              zIndex: 5,
            }}
          >
            <SkelRowCard width={card} />
          </View>
        ) : null}
      </View>
    </DepthHost>
  );
}
