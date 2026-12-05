"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { welcomeCoins } from "../game/rewards";

export function CoinFlight({ outgoing = false }: { outgoing?: boolean }) {
  return (
    <span
      className={"coin-shower " + (outgoing ? "outgoing" : "incoming")}
      aria-hidden="true"
    >
      {Array.from({ length: 12 }, (_, i) => (
        <i
          key={i}
          style={
            {
              "--dx": (((i * 7) % 12) - 5.5) * 10 + "px",
              "--dy": (outgoing ? -1 : 1) * (72 + (i % 4) * 14) + "px",
              "--delay": i * 62 + "ms",
            } as CSSProperties
          }
        >
          ◆
        </i>
      ))}
    </span>
  );
}

// Keep the authoritative balance available to assistive technology while the
// visual counter follows the coins into the wallet.
export function WalletBalance({
  coins,
  welcome,
}: {
  coins: number;
  welcome: boolean;
}) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!welcome) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const start = performance.now();
    function tick(now: number) {
      const progress = reduced
        ? 1
        : Math.max(0, Math.min(1, (now - start - 330) / 930));
      setCount(Math.round(welcomeCoins * progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [welcome]);
  return (
    <>
      <span className="coin" aria-hidden="true">
        ◆
      </span>
      {welcome ? Math.max(0, coins - welcomeCoins + count) : coins}
      {welcome && (
        <>
          <CoinFlight />
          <span className="welcome-grant">+1,000 welcome coins</span>
        </>
      )}
    </>
  );
}
