"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { clientDiagnostic } from "./useSectionVisit";
import { authClient } from "../lib/auth-client";
import { withAssetTimeout } from "../game/assets";
import { profiles } from "../game/profile";
import { readEntry, type Entry } from "../game/access";
import { imageAsset } from "./Canvas";
import League from "./League";

function startupTasks() {
  const images = [
    "ahmedabad-sunset",
    "jaipur-sunset",
    "flight-atlas",
    "flight-atlas-portrait",
  ];
  const fonts = [
    "400 1em Barlow",
    "500 1em Barlow",
    "600 1em Barlow",
    "700 1em Barlow",
    '600 1em "Barlow Condensed"',
    '700 1em "Barlow Condensed"',
    '800 1em "Barlow Condensed"',
    'italic 800 1em "Barlow Condensed"',
  ];
  return [
    ...images.map((name) => imageAsset(name)),
    ...fonts.map((font) => withAssetTimeout(document.fonts.load(font))),
    withAssetTimeout(import("../game/showroomViewer")),
    withAssetTimeout(Promise.resolve().then(() => profiles.read())),
  ];
}
export function GameEntry({ newPilot }: { newPilot: boolean }) {
  const { data: session, isPending } = authClient.useSession();
  const accountId = session?.user.id ?? "";
  const scope = useSyncExternalStore(
    profiles.subscribe,
    profiles.scope,
    () => null,
  );
  useEffect(() => {
    if (!isPending) {
      profiles.select(accountId);
    }
  }, [accountId, isPending]);
  const [progress, setProgress] = useState(0);
  const [assetsReady, ready] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [painted, setPainted] = useState(false);
  const [entry, setEntry] = useState<Entry | null>(null);
  const firstPaint = useCallback(() => setPainted(true), []);
  useEffect(() => {
    let active = true,
      completed = 0;
    const began = performance.now();
    const tasks = startupTasks();
    Promise.allSettled(
      tasks.map((task) =>
        task.finally(() => {
          if (active)
            setProgress(Math.round((++completed / tasks.length) * 95));
        }),
      ),
    ).then((results) => {
      if (!active) return;
      setEntry(readEntry(new URLSearchParams(window.location.search)));
      const failed = results.some((r) => r.status === "rejected");
      clientDiagnostic(
        failed ? "Asset loading failed" : "Assets loaded",
        performance.now() - began,
      );
      if (failed) setFailed(true);
      else ready(true);
    });
    return () => {
      active = false;
    };
  }, [attempt]);
  useEffect(() => {
    if (painted && entry)
      window.history.replaceState(window.history.state, "", "/");
  }, [painted, entry]);
  useEffect(() => {
    const error = () => clientDiagnostic("Browser runtime error");
    const rejection = () => clientDiagnostic("Unhandled browser rejection");
    window.addEventListener("error", error, { once: true });
    window.addEventListener("unhandledrejection", rejection, { once: true });
    return () => {
      window.removeEventListener("error", error);
      window.removeEventListener("unhandledrejection", rejection);
    };
  }, []);
  const loadingPercent = progress + (!isPending ? 4 : 0);
  return (
    <>
      {assetsReady && scope === accountId && (painted || !isPending) && (
        <League
          newPilot={newPilot}
          starting={!painted}
          key={session?.user.id || "guest"}
          user={session?.user}
          entry={entry?.open === "atlas" && !session ? null : entry}
          onReady={firstPaint}
        />
      )}
      {!painted && (
        <div className="game-loader" aria-labelledby="loading-title">
          <div className="loader-flight" aria-hidden="true">
            <div className="loader-kite">
              <i />
            </div>
          </div>
          <h1 id="loading-title">PATANGBAAAZ</h1>
          <div className="loader-status">
            <span role="status">
              {failed
                ? "Some assets could not load"
                : progress < 95
                  ? "Preparing the rooftops"
                  : "Preparing your flight"}
            </span>
            <b>{loadingPercent}%</b>
          </div>
          <progress
            aria-label="Game loading"
            max={100}
            value={loadingPercent}
          />
          {failed && (
            <div className="actions">
              <button
                className="outline"
                onClick={() => {
                  setFailed(false);
                  setProgress(0);
                  retry((n) => n + 1);
                }}
              >
                Retry loading
              </button>
              <button
                className="outline"
                onClick={() => {
                  ready(true);
                  // ScenePainter draws the basic backdrop synchronously. Don't
                  // wait on a second request for the same stalled image.
                  if (!isPending && scope === accountId) firstPaint();
                }}
              >
                Continue with basic scenery
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
