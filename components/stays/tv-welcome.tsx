"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import { COLOR_SETS, LAYOUTS, type ScreenPayload } from "@/lib/tv-themes";
import { AmenityIcon } from "./amenity-icon";
const colorSet = (id: string) => COLOR_SETS.find((c) => c.id === id) ?? COLOR_SETS[0];
const layoutId = (id: string) => LAYOUTS.find((l) => l.id === id)?.id ?? "classic";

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


function Scaler({ children, bg }: { children: ReactNode; bg: string }) {
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / W, window.innerHeight / H));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return (
    <div style={{ position: "fixed", inset: 0, background: bg, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: W, height: H, flex: "none", transform: `scale(${scale})`, opacity: scale ? 1 : 0, transition: "opacity .4s" }}>{children}</div>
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

  const TopBar = (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
        <div style={{ width: 64, height: 64, borderRadius: 16, background: "var(--accent)", color: "var(--bg)", display: "grid", placeItems: "center", fontSize: 34, fontWeight: 800 }}>{p.name[0]}</div>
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

  const Wifi = (compact = false) => data.wifi && (
    <div style={{ display: "flex", gap: 32, alignItems: "center" }}>
      <div style={{ background: "#fff", borderRadius: 20, padding: 14, width: compact ? 200 : 250, height: compact ? 200 : 250, flex: "none" }}><QRCodeSVG value={data.wifi.qr} size={compact ? 172 : 222} level="M" /></div>
      <div>
        <Eyebrow>Wi-Fi · scan to join</Eyebrow>
        <div style={{ fontSize: 22, color: "var(--muted)" }}>Network</div>
        <div style={{ fontSize: compact ? 32 : 38, fontWeight: 700, wordBreak: "break-all" }}>{data.wifi.ssid}</div>
        {!!data.wifi.password && (<><div style={{ fontSize: 22, color: "var(--muted)", marginTop: 14 }}>Password</div><div style={{ fontSize: compact ? 32 : 38, fontWeight: 700, fontFamily: "ui-monospace, monospace", wordBreak: "break-all" }}>{data.wifi.password}</div></>)}
      </div>
    </div>
  );

  const rules = [
    ...(p.quietHours ? [`Quiet hours ${p.quietHours}`] : []),
    ...(p.maxGuests ? [`Max ${p.maxGuests} guests`] : []),
    ...p.houseRules,
  ];
  const Rules = (max = 6) => (stay?.isCheckoutDay && p.checkoutSteps.length ? (
    <div>
      <Eyebrow>Before you leave</Eyebrow>
      <ol style={{ margin: 0, paddingLeft: 36, fontSize: 28, lineHeight: 1.6 }}>{p.checkoutSteps.slice(0, max).map((s) => <li key={s}>{s}</li>)}</ol>
    </div>
  ) : rules.length ? (
    <div>
      <Eyebrow>House rules</Eyebrow>
      <ul style={{ margin: 0, padding: 0, listStyle: "none", fontSize: 28, lineHeight: 1.65 }}>
        {rules.slice(0, max).map((r) => <li key={r}><span style={{ color: "var(--accent)", marginRight: 14 }}>•</span>{r}</li>)}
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
  if (layout === "spotlight") {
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
      <div style={{ display: "grid", gridTemplateColumns: "44% 1fr", height: "100%" }}>
        <div style={{ background: photo ? `center/cover url("${photo}")` : "linear-gradient(135deg, var(--panel), var(--accent))", position: "relative" }}>
          <div style={{ position: "absolute", inset: 0, background: "linear-gradient(90deg, transparent 60%, var(--bg))" }} />
        </div>
        <div style={{ padding: "64px 72px", display: "flex", flexDirection: "column", gap: 36 }}>
          {TopBar}
          {Greeting(100)}
          {StayCard}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 28, flex: 1 }}>
            {data.wifi && <Panel style={{ padding: 28 }}>{Wifi(true)}</Panel>}
            <Panel style={{ padding: 28 }}>{Rules(5)}</Panel>
          </div>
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
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 30, color: "var(--muted)" }}><span>{p.name}</span><span>{clock.time}</span></div>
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
    <div style={{ ...vars, width: W, height: H, background: "var(--bg)", color: "var(--text)", fontFamily: "'Plus Jakarta Sans', Inter, system-ui, sans-serif", overflow: "hidden" }}>{body}</div>
  );
  if (embedded) return canvas;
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
