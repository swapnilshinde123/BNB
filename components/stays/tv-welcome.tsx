"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import { COLOR_SETS, LAYOUTS, type ScreenPayload } from "@/lib/tv-themes";
import { AmenityIcon } from "./amenity-icon";
const colorSet = (id: string) => COLOR_SETS.find((c) => c.id === id) ?? COLOR_SETS[0];
const layoutId = (id: string) => LAYOUTS.find((l) => l.id === id)?.id ?? "showcase";
const AMENITY_NOTE: [RegExp, string][] = [[/wi-?fi/i, "Fast and free"], [/air ?con|\bac\b/i, "Stay cool"], [/\btv\b/i, "Streaming"], [/kitchen|cooking/i, "Cook in"], [/washing|laundry/i, "Available"], [/parking/i, "Free"], [/workspace|desk/i, "Desk & chair"], [/balcony/i, "Fresh air"], [/lift/i, "In the building"], [/gym/i, "In the building"], [/pool/i, "In the building"], [/hot water|geyser/i, "All day"], [/fridge/i, "Stay chilled"]];
// Short labels so amenity names fit their column instead of being cut ("Dedicated …").
const amenityLabel = (a: string) => a.replace(/^Air conditioning$/i, "AC").replace(/^Washing machine$/i, "Washer").replace(/^Dedicated workspace$/i, "Workspace").replace(/^Free parking.*$/i, "Parking").replace(/^Wireless internet$|^Wifi$/i, "Wi-Fi");
const amenityNote = (a: string) => AMENITY_NOTE.find(([re]) => re.test(a))?.[1] ?? "Available";

const W = 1920, H = 1080;

function useClock(tz: string) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return { time: "", date: "" };
  return {
    time: new Intl.DateTimeFormat("en-IN", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(now),
    date: new Intl.DateTimeFormat("en-IN", { timeZone: tz, weekday: "long", day: "numeric", month: "long" }).format(now),
  };
}

const fmt = (iso: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(new Date(`${iso}T00:00:00Z`));
const nightsBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const to12h = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };

function weatherIcon(sym: string) {
  const s = sym.replace(/_(day|night|polartwilight)$/, "");
  if (s.includes("thunder")) return "⛈️";
  if (s.includes("snow") || s.includes("sleet")) return "❄️";
  if (s.includes("rain")) return "🌧️";
  if (s === "fog") return "🌫️";
  if (s === "clearsky") return "☀️";
  if (s === "fair") return "🌤️";
  if (s === "partlycloudy") return "⛅";
  return "☁️";
}


// Fills the whole screen at any size or shape (720p, 4K, 16:10, ultra-wide, a laptop window) with no black bars:
// the design keeps its 1920x1080 proportions on the short side and the layout stretches along the long side.
function Scaler({ children, bg }: { children: ReactNode; bg: string }) {
  const [box, setBox] = useState({ s: 0, w: W, h: H });
  useEffect(() => {
    const fit = () => {
      const iw = window.innerWidth, ih = window.innerHeight, s = Math.min(iw / W, ih / H);
      // Very tall or very wide windows keep a sensible shape (4:3 up to 21:9) and centre the rest.
      setBox({ s, w: Math.min(iw / s, H * 2.4), h: Math.min(ih / s, W * 0.75) });
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <div style={{ position: "fixed", inset: 0, background: bg, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: box.w, height: box.h, flex: "none", transform: `scale(${box.s})`, opacity: box.s ? 1 : 0, transition: "opacity .4s" }}>{children}</div>
    </div>
  );
}

function Panel({ children, style, glass }: { children: ReactNode; style?: CSSProperties; glass?: boolean }) {
  return (
    <div style={{ background: glass ? "rgba(0,0,0,.45)" : "var(--panel)", backdropFilter: glass ? "blur(18px)" : undefined, borderRadius: 32, padding: 40, border: "1px solid color-mix(in srgb, var(--accent) 18%, transparent)", ...style }}>
      {children}
    </div>
  );
}

const Eyebrow = ({ children }: { children: ReactNode }) => (
  <div style={{ fontSize: 22, letterSpacing: 4, textTransform: "uppercase", color: "var(--accent)", fontWeight: 600, marginBottom: 16 }}>{children}</div>
);

export function TvWelcome({ data, embedded = false }: { data: ScreenPayload; embedded?: boolean }) {
  const p = data.property;
  const c = colorSet(p.colorSet);
  const layout = layoutId(p.layout);
  const clock = useClock(p.timezone);
  const stay = data.stay;
  const guest = stay?.guestName?.split(" ")[0];
  const photo = p.photoUrls[0];

  const vars = { "--bg": c.bg, "--panel": c.panel, "--text": c.text, "--muted": c.muted, "--accent": c.accent } as CSSProperties;

  const greeting = stay ? (guest ? `Welcome, ${guest}!` : "Welcome!") : `Welcome to ${p.name}`;
  const sub = stay
    ? stay.isCheckoutDay ? `We hope you enjoyed your stay. Check-out is at ${to12h(p.checkOutTime)} today.` : `We're so glad you're here. Make yourself at home.`
    : p.tagline || "We look forward to hosting you.";

  const brandSpace = <span aria-hidden="true" style={{ width: 238, height: 64, flexShrink: 0, borderRight: "2px solid currentColor" }} />;
  const TopBar = (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        {layout !== "mirror" && brandSpace}
        <div>
          <div style={{ fontSize: 34, fontWeight: 700 }}>{p.name}</div>
          {p.address && <div style={{ fontSize: 22, color: "var(--muted)" }}>{p.address}</div>}
        </div>
      </div>
      <div style={{ textAlign: "right", display: "flex", gap: 40, alignItems: "center" }}>
        {data.weather && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 40 }}>
            <span>{weatherIcon(data.weather.now.symbol)}</span><span style={{ fontWeight: 600 }}>{data.weather.now.temp}°</span>
          </div>
        )}
        <div>
          <div style={{ fontSize: 52, fontWeight: 700, lineHeight: 1 }}>{clock.time}</div>
          <div style={{ fontSize: 22, color: "var(--muted)", marginTop: 6 }}>{clock.date}</div>
        </div>
      </div>
    </div>
  );

  const StayCard = stay && (
    <div style={{ display: "flex", gap: 48 }}>
      {[["Check-in", fmt(stay.checkIn), to12h(p.checkInTime)], ["Check-out", fmt(stay.checkOut), to12h(p.checkOutTime)]].map(([k, d, t]) => (
        <div key={k}>
          <div style={{ fontSize: 22, color: "var(--muted)", textTransform: "uppercase", letterSpacing: 3 }}>{k}</div>
          <div style={{ fontSize: 40, fontWeight: 700, marginTop: 6 }}>{d}</div>
          <div style={{ fontSize: 26, color: "var(--accent)" }}>{t}</div>
        </div>
      ))}
      <div>
        <div style={{ fontSize: 22, color: "var(--muted)", textTransform: "uppercase", letterSpacing: 3 }}>Stay</div>
        <div style={{ fontSize: 40, fontWeight: 700, marginTop: 6 }}>{nightsBetween(stay.checkIn, stay.checkOut)} night{nightsBetween(stay.checkIn, stay.checkOut) === 1 ? "" : "s"}</div>
      </div>
    </div>
  );

  const Wifi = (compact = false, wide = false) => data.wifi && (
    <div style={{ display: "flex", gap: 32, alignItems: "center" }}>
      <div style={{ background: "#fff", borderRadius: 20, width: wide ? 154 : compact ? 200 : 250, height: wide ? 154 : compact ? 200 : 250, boxSizing: "border-box", display: "grid", placeItems: "center", flex: "none" }}><QRCodeSVG value={data.wifi.qr} size={wide ? 130 : compact ? 172 : 222} level="M" /></div>
      <div style={{ minWidth: 0 }}>
        <Eyebrow>Wi-Fi · scan to join</Eyebrow>
        <div style={{ fontSize: 22, color: "var(--muted)" }}>Network</div>
        <div style={{ fontSize: wide ? 26 : compact ? 32 : 38, fontWeight: 700, overflowWrap: "anywhere" }}>{data.wifi.ssid}</div>
        {!!data.wifi.password && (<><div style={{ fontSize: 22, color: "var(--muted)", marginTop: 14 }}>Password</div><div style={{ fontSize: wide ? 26 : compact ? 32 : 38, fontWeight: 700, fontFamily: "ui-monospace, monospace", overflowWrap: "anywhere" }}>{data.wifi.password}</div></>)}
      </div>
    </div>
  );

  const rules = [
    ...(p.quietHours ? [`Quiet hours ${p.quietHours}`] : []),
    ...(p.maxGuests ? [`Max ${p.maxGuests} guests`] : []),
    ...p.houseRules,
  ];
  const Rules = (max = 6, columns = false) => (stay?.isCheckoutDay && p.checkoutSteps.length ? (
    <div>
      <Eyebrow>Before you leave</Eyebrow>
      <ol style={{ margin: 0, paddingLeft: 36, columnCount: columns ? 2 : undefined, columnGap: 48, fontSize: columns ? 24 : 28, lineHeight: columns ? 1.35 : 1.6 }}>{p.checkoutSteps.slice(0, max).map((s) => <li key={s}>{s}</li>)}</ol>
    </div>
  ) : rules.length ? (
    <div>
      <Eyebrow>House rules</Eyebrow>
      <ul style={{ margin: 0, padding: 0, listStyle: "none", columnCount: columns ? 2 : undefined, columnGap: 48, fontSize: columns ? 24 : 28, lineHeight: columns ? 1.35 : 1.65 }}>
        {rules.slice(0, max).map((r) => <li key={r} style={{ breakInside: "avoid" }}><span style={{ color: "var(--accent)", marginRight: 14 }}>•</span>{r}</li>)}
      </ul>
    </div>
  ) : null);

  const Amenities = p.amenities.length > 0 && (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
      {p.amenities.slice(0, 6).map((a) => (
        <span key={a} style={{ fontSize: 22, padding: "8px 18px", borderRadius: 999, background: "color-mix(in srgb, var(--accent) 14%, transparent)" }}><span style={{ display: "inline-flex", verticalAlign: "-3px", marginRight: 8, color: "var(--accent)" }}><AmenityIcon name={a} size={22} /></span>{a}</span>
      ))}
    </div>
  );

  const Contact = (p.hostName || p.hostWhatsapp) && (
    <div style={{ fontSize: 26, color: "var(--muted)" }}>
      Need anything? <span style={{ color: "var(--text)", fontWeight: 600 }}>{p.hostName || "Your host"}</span>
      {p.hostWhatsapp && <> · <span style={{ color: "var(--accent)" }}>WhatsApp {p.hostWhatsapp.replace(/^91(?=\d{10}$)/, "+91 ")}</span></>}
    </div>
  );

  const Forecast = data.weather && data.weather.days.length > 0 && (
    <div>
      <Eyebrow>Forecast</Eyebrow>
      <div style={{ display: "flex", gap: 36 }}>
        {data.weather.days.map((d, i) => (
          <div key={d.date} style={{ textAlign: "center" }}>
            <div style={{ fontSize: 22, color: "var(--muted)" }}>{i === 0 ? "Today" : new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" }).format(new Date(`${d.date}T00:00:00Z`))}</div>
            <div style={{ fontSize: 48, margin: "4px 0" }}>{weatherIcon(d.symbol)}</div>
            <div style={{ fontSize: 26 }}><b>{d.max}°</b> <span style={{ color: "var(--muted)" }}>{d.min}°</span></div>
          </div>
        ))}
      </div>
    </div>
  );

  const Greeting = (size = 120) => (
    <div>
      <h1 style={{ fontSize: size, lineHeight: 1.02, margin: 0, fontWeight: 800, letterSpacing: -2, fontFamily: "'Plus Jakarta Sans', Inter, sans-serif" }}>{greeting}</h1>
      <p style={{ fontSize: 34, color: "var(--muted)", margin: "24px 0 0" }}>{sub}</p>
    </div>
  );

  let body: ReactNode;
  if (layout === "showcase") {
    const subtitle = [p.type, p.tag].filter(Boolean).join(" · ");
    const contactLine = p.hostWhatsapp ? `WhatsApp ${p.hostName || "your host"} on ${p.hostWhatsapp.replace(/^91(?=\d{10}$)/, "+91 ")}` : `Message ${p.hostName || "your host"} on the Gomzo app`;
    const ruleIcons: [RegExp, string][] = [[/smok/i, "🚭"], [/part|loud|music/i, "🔇"], [/pet/i, "🐾"], [/guest/i, "👥"], [/quiet/i, "🌙"], [/ac|light|switch/i, "💡"], [/shoe/i, "👟"]];
    const ruleIcon = (r: string) => ruleIcons.find(([re]) => re.test(r))?.[1] ?? "•";
    const extraRules = [...(p.maxGuests ? [`Max ${p.maxGuests} guests`] : []), ...(p.quietHours ? [`Quiet ${p.quietHours}`] : [])];
    // One tidy row of chips: house rules first, then guests and quiet hours, never more than fit on the line.
    const fitRules = p.houseRules.filter((r) => r.length <= 30), shortRules = [...fitRules.slice(0, 2), ...extraRules, ...fitRules.slice(2, 6)].slice(0, 8);
    const dayTime = (iso: string, t: string) => `${fmt(iso)}, ${to12h(t)}`;
    // The welcome line sizes itself to its text: a short "Welcome, Priya!" stays big, a long home name fits on one line.
    const welcomeText = stay ? `Welcome${guest ? ", " + guest : ""}!` : `Welcome to ${p.name}`;
    const welcomeSize = Math.round(Math.max(58, Math.min(86, 1480 / Math.max(10, welcomeText.length))));
    const label = { fontSize: 22, letterSpacing: 4, textTransform: "uppercase" as const, color: "var(--muted)" };
    body = (
      <div style={{ display: "grid", gridTemplateColumns: "minmax(400px, 24%) minmax(0, 1fr)", height: "100%", background: "radial-gradient(120% 90% at 85% 0%, color-mix(in srgb, var(--panel) 85%, #ffffff 6%) 0%, var(--bg) 55%), var(--bg)" }}>
        <div style={{ position: "relative" }}>
          {/* The photo fades smoothly into the background from 40% of its width, with no hard edge. */}
          <div style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: "118%", background: photo ? `center/cover url("${photo}")` : "linear-gradient(160deg, var(--panel), var(--accent))", WebkitMaskImage: "linear-gradient(90deg, #000 0%, #000 40%, rgba(0,0,0,.55) 68%, transparent 100%)", maskImage: "linear-gradient(90deg, #000 0%, #000 40%, rgba(0,0,0,.55) 68%, transparent 100%)" }} />
        </div>
        <div style={{ padding: "64px 64px 52px 56px", display: "grid", gridTemplateColumns: "minmax(0, 1fr) 430px", gridTemplateRows: "auto 1fr auto", columnGap: 48, rowGap: 0, minHeight: 0, minWidth: 0 }}>
          <div style={{ gridColumn: 1, gridRow: "1 / 3", display: "flex", flexDirection: "column", minHeight: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}><div style={{ fontSize: 46, fontWeight: 700, letterSpacing: -1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</div></div>
            {subtitle && <div style={{ ...label, color: "var(--text)", fontSize: 22, marginTop: 12 }}>{subtitle}</div>}
            {p.address && <div style={{ ...label, color: "var(--accent)", fontSize: 22, marginTop: 8 }}>{p.address}</div>}
            <h1 style={{ fontSize: welcomeSize, lineHeight: 1.08, margin: "40px 0 0", fontWeight: 700, letterSpacing: -1.5, maxWidth: 1000 }}>{stay ? <>Welcome{guest ? ", " : ""}<span style={{ color: "var(--accent)" }}>{guest ? guest + "!" : "!"}</span></> : <>Welcome to <span style={{ color: "var(--accent)" }}>{p.name}</span></>}</h1>
            <p style={{ fontSize: 29, lineHeight: 1.45, color: "var(--text)", opacity: .92, margin: "22px 0 0", maxWidth: 900 }}>{stay?.isCheckoutDay ? `We hope you loved your stay. Check-out is at ${to12h(p.checkOutTime)} today.` : p.tagline || `Make yourself at home. If you need anything, ${p.hostWhatsapp ? "message " + (p.hostName || "your host") + " on WhatsApp" : "message " + (p.hostName || "your host") + " on Gomzo"}.`}</p>
            {stay && <div style={{ marginTop: 36, border: "2px solid color-mix(in srgb, var(--text) 16%, transparent)", background: "color-mix(in srgb, var(--text) 5%, transparent)", borderRadius: 28, padding: "26px 32px", display: "grid", gridTemplateColumns: "1.1fr 1fr", gap: 28, maxWidth: 900 }}>
              <div><div style={label}>Your stay</div><div style={{ fontSize: 34, fontWeight: 600, marginTop: 8, whiteSpace: "nowrap" }}>{fmt(stay.checkIn)} → {fmt(stay.checkOut)}</div><div style={{ ...label, marginTop: 12 }}>{nightsBetween(stay.checkIn, stay.checkOut)} night{nightsBetween(stay.checkIn, stay.checkOut) === 1 ? "" : "s"}</div></div>
              <div><div style={label}>{stay.isCheckoutDay ? "Checkout today" : "Checkout"}</div><div style={{ fontSize: 34, fontWeight: 600, marginTop: 8, whiteSpace: "nowrap" }}>{dayTime(stay.checkOut, p.checkOutTime)}</div></div>
            </div>}
            {!stay && data.nextStay && <div style={{ ...label, marginTop: 40 }}>Next guest arrives {fmt(data.nextStay.checkIn)}</div>}
          </div>
          <div style={{ gridColumn: 2, gridRow: 1, alignSelf: "start" }}>
            {data.wifi ? <div style={{ border: "2px solid color-mix(in srgb, var(--text) 16%, transparent)", background: "color-mix(in srgb, var(--text) 6%, transparent)", borderRadius: 36, padding: "40px 32px", textAlign: "center" }}>
              <div style={{ fontSize: 36, fontWeight: 600 }}>Connect to Wi-Fi</div>
              <div style={{ ...label, fontSize: 21, marginTop: 12, lineHeight: 1.5 }}>Scan the QR code with your phone</div>
              <div style={{ background: "#fff", borderRadius: 20, width: 264, height: 264, boxSizing: "border-box", margin: "26px auto 0", display: "grid", placeItems: "center" }}><QRCodeSVG value={data.wifi.qr} size={228} level="M" /></div>
              <div style={{ ...label, marginTop: 30 }}>Network</div><div style={{ fontSize: 32, fontWeight: 600, marginTop: 6, overflowWrap: "anywhere" }}>{data.wifi.ssid}</div>
              {!!data.wifi.password && <><div style={{ ...label, marginTop: 22 }}>Password</div><div style={{ fontSize: 32, fontWeight: 600, marginTop: 6, overflowWrap: "anywhere" }}>{data.wifi.password}</div></>}
            </div> : <div style={{ textAlign: "right" }}><div style={{ fontSize: 64, fontWeight: 700 }}>{clock.time}</div><div style={{ fontSize: 26, color: "var(--muted)" }}>{clock.date}</div>{data.weather && <div style={{ fontSize: 40, marginTop: 18 }}>{weatherIcon(data.weather.now.symbol)} {data.weather.now.temp}°</div>}</div>}
          </div>
          <div style={{ gridColumn: 1, gridRow: 3, display: "flex", flexDirection: "column", gap: 30 }}>
            {stay?.isCheckoutDay && p.checkoutSteps.length ? <div><div style={{ ...label, color: "var(--accent)" }}>Before you leave</div><div style={{ display: "flex", flexWrap: "wrap", gap: "14px 40px", marginTop: 16, fontSize: 28 }}>{p.checkoutSteps.slice(0, 5).map((x, i) => <span key={x}><b style={{ color: "var(--accent)" }}>{i + 1}.</b> {x}</span>)}</div></div>
            : p.amenities.length > 0 && <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 24, maxWidth: 960 }}>{p.amenities.slice(0, 5).map((a) => <div key={a} style={{ minWidth: 0 }}>
              <div style={{ width: 60, height: 60, borderRadius: 16, display: "grid", placeItems: "center", background: "color-mix(in srgb, var(--accent) 22%, var(--panel))", color: "var(--accent)" }}><AmenityIcon name={a} size={30} /></div>
              <div style={{ fontSize: 24, fontWeight: 600, marginTop: 14, lineHeight: 1.2, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere" }}>{amenityLabel(a)}</div><div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontSize: 20, color: "var(--muted)", marginTop: 6 }}>{amenityNote(a)}</div></div>)}</div>}
            {shortRules.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 10, height: 44, overflow: "hidden", maxWidth: "100%" }}>{shortRules.map((r) => <span key={r} style={{ flex: "none", display: "inline-flex", alignItems: "center", gap: 8, whiteSpace: "nowrap", fontSize: 19, padding: "8px 15px", borderRadius: 999, background: "color-mix(in srgb, var(--text) 7%, transparent)", border: "1px solid color-mix(in srgb, var(--text) 12%, transparent)" }}><span style={{ fontSize: 18 }}>{ruleIcon(r)}</span>{r}</span>)}</div>}
          </div>
          <div style={{ gridColumn: 2, gridRow: 3, alignSelf: "end", borderLeft: "2px solid color-mix(in srgb, var(--text) 18%, transparent)", paddingLeft: 30 }}>
            <div style={{ fontSize: 28, fontWeight: 600 }}>Need anything?</div>
            <div style={{ fontSize: 22, color: "var(--muted)", marginTop: 8, lineHeight: 1.4 }}>{contactLine}</div>
          </div>
        </div>
      </div>
    );
  } else if (layout === "spotlight") {
    body = (
      <div style={{ display: "flex", flexDirection: "column", height: "100%", padding: 72, gap: 40 }}>
        {TopBar}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", gap: 36 }}>
          {Greeting(150)}
          {StayCard}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: data.wifi ? "1.3fr 1fr" : "1fr", gap: 32 }}>
          {data.wifi && <Panel style={{ padding: 32 }}>{Wifi(true)}</Panel>}
          <Panel style={{ padding: 32 }}>{Rules(4) ?? Forecast}</Panel>
        </div>
      </div>
    );
  } else if (layout === "mirror") {
    body = (
      <div style={{ display: "grid", gridTemplateColumns: "38% minmax(0, 1fr)", height: "100%" }}>
        <div style={{ background: photo ? `center/cover url("${photo}")` : "linear-gradient(135deg, var(--panel), var(--accent))", position: "relative" }}>
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, transparent 60%, var(--bg))" }} />
        </div>
        <div style={{ minWidth: 0, padding: "44px 56px", display: "flex", flexDirection: "column", gap: 22 }}>
          {TopBar}
          {Greeting(76)}
          {StayCard}
          {data.wifi && <Panel style={{ padding: "18px 24px" }}>{Wifi(true, true)}</Panel>}
          {Rules(5, true)}

          {Contact}
        </div>
      </div>
    );
  } else if (layout === "photo") {
    body = (
      <div style={{ height: "100%", position: "relative", background: photo ? `center/cover url("${photo}")` : "radial-gradient(circle at 30% 30%, var(--panel), var(--bg))" }}>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,.55) 0%, rgba(0,0,0,.1) 40%, rgba(0,0,0,.75) 100%)" }} />
        <div style={{ position: "relative", height: "100%", padding: 72, display: "flex", flexDirection: "column", justifyContent: "space-between", color: "#fff" }}>
          {TopBar}
          <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 40, alignItems: "end" }}>
            <Panel glass>{Greeting(104)}<div style={{ marginTop: 32 }}>{StayCard}</div></Panel>
            <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
              {data.wifi && <Panel glass style={{ padding: 28 }}>{Wifi(true)}</Panel>}
              {Contact && <Panel glass style={{ padding: 24 }}>{Contact}</Panel>}
            </div>
          </div>
        </div>
      </div>
    );
  } else if (layout === "minimal") {
    body = (
      <div style={{ height: "100%", padding: 96, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 30, color: "var(--muted)" }}><span style={{ display: "flex", alignItems: "center", gap: 18 }}>{brandSpace}{p.name}</span><span>{clock.time}</span></div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr auto", alignItems: "center", gap: 80 }}>
          <div>{Greeting(140)}<div style={{ marginTop: 48 }}>{StayCard}</div></div>
          {Wifi()}
        </div>
        <div style={{ height: 6, width: 160, background: "var(--accent)", borderRadius: 3 }} />
      </div>
    );
  } else {
    body = (
      <div style={{ height: "100%", padding: 72, display: "flex", flexDirection: "column", gap: 48 }}>
        {TopBar}
        <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "1.25fr 1fr", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 44 }}>
            {Greeting()}
            {StayCard && <Panel>{StayCard}</Panel>}
            {Amenities}
            {Contact}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
            {data.wifi && <Panel>{Wifi()}</Panel>}
            <Panel style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>{Rules(6) ?? Forecast}</Panel>
          </div>
        </div>
      </div>
    );
  }

  const canvas = (
    <div style={{ ...vars, position: "relative", width: "100%", height: "100%", background: "var(--bg)", color: "var(--text)", fontFamily: "'Plus Jakarta Sans', Inter, system-ui, sans-serif", overflow: "hidden" }}>
      {body}
      <img src="/brand/gomzo-wordmark.png" alt="Gomzo" style={{ position: "absolute", left: 72, top: 82, width: 220, height: 64, objectFit: "contain", pointerEvents: "none" }} />
    </div>
  );
  if (embedded) return <div style={{ width: W, height: H }}>{canvas}</div>;
  return <Scaler bg={c.bg}>{canvas}</Scaler>;
}

export function ScaledPreview({ data, width }: { data: ScreenPayload; width: number }) {
  const s = width / W;
  return (
    <div style={{ width, height: H * s, overflow: "hidden", borderRadius: 12, position: "relative" }}>
      <div style={{ transform: `scale(${s})`, transformOrigin: "top left", position: "absolute" }}><TvWelcome data={data} embedded /></div>
    </div>
  );
}

export function FluidPreview({ data }: { data: ScreenPayload }) {
  const [w, setW] = useState(0);
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return <div ref={setEl} style={{ width: "100%", aspectRatio: "16 / 9" }}>{w > 0 && <ScaledPreview data={data} width={w} />}</div>;
}
