"use client";
import type { MatchSpec, MatchState } from "../game/rules";
import type { Location } from "../game/catalog";
import { useEffect } from "react";

let browserId: string | undefined;
let last: { section: string; at: number } | undefined;
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}
function browser() {
  if (browserId) return browserId;
  try {
    browserId = localStorage.getItem("pilot.analytics.browser") || uuid();
    localStorage.setItem("pilot.analytics.browser", browserId);
  } catch {
    browserId ??= uuid();
  }
  return browserId;
}

function sendClient(data: Record<string, unknown>) {
  void fetch("/api/auth/pilot/client-event", {
    method: "POST",
    keepalive: true,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...data, browser: browser() }),
  }).catch(() => {});
}
// Reuse the game's render loop; send interval totals rather than individual frame events.
export function frameSample(mode: string) {
  let last = 0,
    frames = 0,
    slow = 0,
    ms = 0;
  function flush() {
    if (ms >= 1000)
      sendClient({
        kind: "frames",
        browser: browser(),
        id: uuid(),
        mode,
        frames,
        slow,
        ms: Math.round(ms),
      });
    last = 0;
    frames = 0;
    slow = 0;
    ms = 0;
  }
  document.addEventListener("visibilitychange", flush);
  return {
    tick(now: number) {
      if (document.hidden) return;
      if (last && now > last) {
        const interval = now - last;
        frames++;
        ms += interval;
        if (interval > 50) slow++;
      }
      if (ms >= 30000) flush();
      last = now;
    },
    close() {
      document.removeEventListener("visibilitychange", flush);
      flush();
    },
  };
}
export function clientDiagnostic(
  event:
    | "Assets loaded"
    | "Asset loading failed"
    | "Browser runtime error"
    | "Unhandled browser rejection",
  ms = 0,
) {
  sendClient({
    kind: "client",
    id: uuid(),
    event,
    ms: Math.min(86400000, Math.round(ms)),
  });
}
export function localFlight(
  spec: MatchSpec,
  phase: "started" | "left" | "finished",
  state?: MatchState,
) {
  if (spec.mode === "preview") return;
  const result =
    spec.mode === "duel" && phase === "finished" && state
      ? state.scores[0] === state.scores[1]
        ? "draw"
        : state.scores[0] > state.scores[1]
          ? "win"
          : "loss"
      : undefined;
  sendClient({
    kind: "flight",
    id: spec.id,
    mode: spec.mode,
    location: spec.location,
    phase,
    seconds: Math.min(86400, state?.time ?? 0),
    cuts: state?.cuts ?? 0,
    result,
  });
}

// The visit ID and cumulative duration make entry, heartbeat and exit reports idempotent.
export function useSectionVisit(section: string | null, location?: Location) {
  const city = location?.city,
    area = location?.area;
  useEffect(() => {
    if (!section) return;
    let visit: string | undefined, previous: string | undefined;
    let visible = 0,
      since: number | undefined,
      date = "";
    function report() {
      if (!visit) return;
      const visibleMs = Math.min(
        86400000,
        Math.round(
          visible + (since === undefined ? 0 : performance.now() - since),
        ),
      );
      const body = JSON.stringify({
        section,
        visit,
        previous,
        location: city && area ? { city, area } : undefined,
        browser: browser(),
        visibleMs,
      });
      void fetch("/api/auth/pilot/visit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => {});
      last = { section: section!, at: Date.now() };
    }
    function pause() {
      if (since === undefined) return;
      visible += performance.now() - since;
      since = undefined;
      report();
    }
    function show() {
      if (document.hidden) return;
      const today = new Date().toISOString().slice(0, 10);
      if (today !== date) {
        if (visit) pause();
        previous =
          last && last.section !== section && Date.now() - last.at < 1800000
            ? last.section
            : undefined;
        visit = uuid();
        date = today;
        visible = 0;
      }
      since ??= performance.now();
      report();
    }
    function visibility() {
      if (document.hidden) pause();
      else show();
    }
    const initial = setTimeout(show, 0);
    const heartbeat = setInterval(show, 60000);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", pause);
    window.addEventListener("pageshow", visibility);
    return () => {
      clearTimeout(initial);
      clearInterval(heartbeat);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", pause);
      window.removeEventListener("pageshow", visibility);
      pause();
    };
  }, [section, city, area]);
}
