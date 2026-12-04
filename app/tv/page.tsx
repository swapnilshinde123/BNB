"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TvWelcome } from "@/components/stays/tv-welcome";
import type { ScreenPayload } from "@/lib/tv-themes";

const TOKEN_KEY = "gomzo_tv_token";
const CACHE_KEY = "gomzo_tv_cache";
const REFRESH_MS = 60_000;

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
  del: (k: string) => { try { localStorage.removeItem(k); } catch { /* storage unavailable */ } },
};

type Pairing = { code: string; pollToken: string; expiresAt: string };

export default function TvPage() {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [screen, setScreen] = useState<ScreenPayload | null>(null);
  const [offline, setOffline] = useState(false);
  const [pairing, setPairing] = useState<Pairing | null>(null);
  const [pairError, setPairError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  useEffect(() => {
    setToken(store.get(TOKEN_KEY));
    const cached = store.get(CACHE_KEY);
    if (cached) try { setScreen(JSON.parse(cached)); } catch { /* ignore corrupt cache */ }
    // Keep the panel awake where supported (Android WebView / Chrome)
    (navigator as Navigator & { wakeLock?: { request: (t: string) => Promise<unknown> } }).wakeLock?.request("screen").catch(() => {});
  }, []);

  const refresh = useCallback(async (t: string) => {
    try {
      const res = await fetch("/api/tv/screen", { headers: { authorization: `Bearer ${t}` }, cache: "no-store" });
      if (res.status === 401) {
        store.del(TOKEN_KEY); store.del(CACHE_KEY);
        setScreen(null); setToken(null);
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as ScreenPayload;
      setScreen(data); setOffline(false);
      store.set(CACHE_KEY, JSON.stringify(data));
    } catch {
      setOffline(true);
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    refresh(token);
    const t = setInterval(() => refresh(token), REFRESH_MS);
    // Catch up straight away when the TV wakes, the page comes back to the front, or the internet returns.
    const now = () => { if (document.visibilityState !== "hidden") refresh(token); };
    document.addEventListener("visibilitychange", now);
    window.addEventListener("online", now);
    window.addEventListener("focus", now);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", now); window.removeEventListener("online", now); window.removeEventListener("focus", now); };
  }, [token, refresh]);

  const startPairing = useCallback(async () => {
    setPairError(null);
    try {
      const res = await fetch("/api/tv/pair", { method: "POST" });
      if (!res.ok) throw new Error(res.status === 429 ? "Too many attempts. Wait a few minutes." : "Could not reach server");
      setPairing(await res.json());
    } catch (e) {
      setPairError(e instanceof Error ? e.message : "Could not reach server");
      setTimeout(startPairing, 15_000);
    }
  }, []);

  useEffect(() => {
    if (token !== null) return;
    if (!pairing) { startPairing(); return; }
    clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch("/api/tv/pair/status", { headers: { authorization: `Bearer ${pairing.pollToken}` }, cache: "no-store" });
        const s = await res.json();
        if (s.status === "paired" && s.deviceToken) {
          store.set(TOKEN_KEY, s.deviceToken);
          setPairing(null); setToken(s.deviceToken);
        } else if (s.status === "expired") {
          setPairing(null);
        }
      } catch { /* retry next tick */ }
    }, 3000);
    return () => clearInterval(pollRef.current);
  }, [token, pairing, startPairing]);

  if (token === undefined) return <div style={{ position: "fixed", inset: 0, background: "#000" }} />;

  if (token && screen) {
    return (
      <>
        <TvWelcome data={screen} />
        {offline && <div title="Offline — showing last saved screen" style={{ position: "fixed", right: 16, bottom: 16, width: 14, height: 14, borderRadius: 7, background: "#f59f00", opacity: 0.8 }} />}
      </>
    );
  }

    return (
    <div style={{ position: "fixed", inset: 0, background: "radial-gradient(circle at 25% 15%, #2f4a3b, #17241d 62%)", color: "#f6f2e9", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif", textAlign: "center", padding: 24 }}>
      <div>
        <img src="/brand/gomzo-wordmark.png" alt="Gomzo" style={{ height: "clamp(32px, 4vw, 64px)", background: "#f6f2e9", padding: "10px 18px", borderRadius: 14 }} />
        <h1 style={{ fontSize: "clamp(28px, 4vw, 64px)", margin: "4vh 0 8px", fontWeight: 800 }}>Connect this TV</h1>
        <p style={{ fontSize: "clamp(16px, 1.8vw, 28px)", color: "#b9c4b4", margin: 0 }}>Open <b style={{ color: "#fff" }}>admin.gomzo.co</b> → <b style={{ color: "#fff" }}>TV screen</b> → <b style={{ color: "#fff" }}>Connect a TV</b> and enter:</p>
        <div style={{ margin: "5vh 0", display: "flex", gap: "1.2vw", justifyContent: "center" }}>
          {(pairing?.code ?? "······").split("").map((ch, i) => (
            <span key={i} style={{ width: "clamp(48px, 7vw, 130px)", height: "clamp(64px, 9vw, 160px)", display: "grid", placeItems: "center", fontSize: "clamp(36px, 6vw, 110px)", fontWeight: 800, background: "rgba(255,255,255,.07)", border: "2px solid rgba(233,138,98,.45)", borderRadius: 20, fontFamily: "ui-monospace, monospace" }}>{ch}</span>
          ))}
        </div>
        <p style={{ fontSize: "clamp(14px, 1.4vw, 22px)", color: pairError ? "#ffb4a2" : "#b9c4b4" }}>{pairError ?? "Waiting for the host… the code refreshes automatically."}</p>
      </div>
    </div>
  );
}
