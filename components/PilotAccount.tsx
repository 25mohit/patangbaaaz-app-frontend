"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { audio } from "../game/audio";
import { CoinFlight } from "./CoinFeedback";
import { Coins } from "lucide-react";
import { completeProfileStep, myPilot } from "../lib/pilot-actions";
import { duelPrizes, stepCoins, type Step } from "../game/rewards";
import { authClient } from "../lib/auth-client";

export type Wallet = Awaited<ReturnType<typeof myPilot>>;
export function useWallet(
  id: string | undefined,
  newPilot: boolean,
  visible = true,
) {
  const announced = useRef(false);
  const [welcome, setWelcome] = useState(false);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [error, setError] = useState("");
  const accept = useCallback(
    (next: Wallet) => {
      if (next.id === id)
        setWallet((prev) =>
          prev && prev.revision > next.revision ? prev : next,
        );
    },
    [id],
  );
  const refresh = useCallback(() => {
    if (!id || !visible) return;
    myPilot()
      .then((next) => {
        accept(next);
        setError("");
        if (
          !newPilot ||
          announced.current ||
          next.id !== id ||
          next.revision !== 0
        )
          return;
        announced.current = true;
        const url = new URL(window.location.href);
        url.searchParams.delete("welcome");
        window.history.replaceState(window.history.state, "", url);
        const key = "patangbaaaz.welcome-shown." + id;
        try {
          if (localStorage.getItem(key)) return;
          localStorage.setItem(key, "1");
        } catch {}
        setWelcome(true);
        audio.coinSound();
      })
      .catch(() => setError("Could not load your wallet."));
  }, [id, accept, visible, newPilot]);
  useEffect(() => {
    refresh();
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);
  useEffect(() => {
    if (welcome) {
      const t = setTimeout(() => setWelcome(false), 2300);
      return () => clearTimeout(t);
    }
  }, [welcome]);
  return { wallet, accept, refresh, error, welcome };
}
export function CoinAward({ amount }: { amount: number }) {
  return (
    <div className="reward coin-award" role="status">
      <Coins /> +{amount} coins earned
      {amount > 0 && <CoinFlight />}
    </div>
  );
}
export function EarnCoins() {
  return (
    <section className="earn-coins">
      <ul>
        <li>Register a pilot for 1,000 welcome coins.</li>
        <li>
          Verify your email (+{stepCoins.email}), add a mobile number (+
          {stepCoins.mobile}), and share a game post (+{stepCoins.social}). Each
          step pays once.
        </li>
        <li>
          Win a Bot Duel on Easy (+{duelPrizes.easy}), Medium (+
          {duelPrizes.medium}) or Hard (+{duelPrizes.hard}).
        </li>
        <li>
          In multiplayer, the first cut earns 5 coins per starting pilot. Each
          later cut adds another 5 per pilot. Both finalists earn 10 per pilot,
          and the winner earns another 15 per pilot. Match coins arrive at full
          time or when one kite remains.
        </li>
      </ul>
    </section>
  );
}
export function PilotProfile({
  wallet,
  accept,
  email,
  verified,
}: {
  wallet: Wallet;
  accept: (w: Wallet) => void;
  email: string;
  verified: boolean;
}) {
  const [mobile, setMobile] = useState(""),
    [link, setLink] = useState(""),
    [busy, setBusy] = useState(false),
    [note, setNote] = useState(""),
    [award, setAward] = useState<{ step: Step; amount: number } | null>(null);
  async function submit(step: Step, value = "") {
    setBusy(true);
    setNote("");
    setAward(null);
    try {
      if (step === "email" && !verified) {
        const result = await authClient.sendVerificationEmail({
          email,
          callbackURL: "/profile",
        });
        setNote(
          result.error
            ? "Verification email could not be sent. Try again later."
            : "Verification requested. Open the link, then claim your coins.",
        );
        return;
      }
      const result = await completeProfileStep(step, value);
      accept(result.pilot);
      setNote(result.error);
      if (result.amount) {
        setAward({ step, amount: result.amount });
        audio.coinSound();
      }
    } catch {
      setNote("Could not complete this step. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="pilot-profile">
      <p>{email}</p>
      <div className="profile-step">
        <strong>Verify email · {stepCoins.email} coins</strong>
        <button
          className="outline"
          disabled={busy || wallet.emailReward}
          onClick={() => submit("email")}
        >
          {wallet.emailReward
            ? "Claimed"
            : verified
              ? "Claim verified email reward"
              : "Send verification email"}
        </button>
      </div>
      <form
        className="profile-step"
        onSubmit={(e) => {
          e.preventDefault();
          void submit("mobile", mobile);
        }}
      >
        <label>
          Mobile number · {stepCoins.mobile} coins
          <input
            type="tel"
            autoComplete="tel"
            placeholder="+91…"
            required
            maxLength={22}
            disabled={!!wallet.mobile}
            value={wallet.mobile || mobile}
            onChange={(e) => setMobile(e.target.value)}
          />
        </label>
        <button className="outline" disabled={busy || !!wallet.mobile}>
          {wallet.mobile ? "Claimed" : "Save mobile number"}
        </button>
      </form>
      <form
        className="profile-step"
        onSubmit={(e) => {
          e.preventDefault();
          void submit("social", link);
        }}
      >
        <a
          href="https://twitter.com/intent/tweet?text=Fly%20with%20me%20on%20PATANGBAAAZ&url=https%3A%2F%2Fpatangbaaaz.in"
          target="_blank"
          rel="noreferrer"
        >
          Share PATANGBAAAZ on X ↗
        </a>
        <label>
          Social post link · {stepCoins.social} coins
          <input
            type="url"
            placeholder="https://…"
            required
            disabled={!!wallet.social}
            value={wallet.social || link}
            onChange={(e) => setLink(e.target.value)}
          />
        </label>
        <button className="outline" disabled={busy || !!wallet.social}>
          {wallet.social ? "Claimed" : "Submit post link"}
        </button>
      </form>
      {note && <p role="status">{note}</p>}
      {award && <CoinAward key={award.step} amount={award.amount} />}
    </div>
  );
}
