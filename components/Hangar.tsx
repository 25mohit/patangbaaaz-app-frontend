import { useState } from "react";
import { CoinFlight } from "./CoinFeedback";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
} from "lucide-react";
import { items, type ShopItem } from "../game/catalog";
import type { Profile } from "../game/profile";
interface Props {
  guest: boolean;
  item: ShopItem;
  profile: Profile;
  note: string;
  select: (item: ShopItem) => void;
  act: () => Promise<boolean>;
}
export function Hangar({ guest, item, profile, note, select, act }: Props) {
  const [busy, setBusy] = useState(false);
  const [purchased, setPurchased] = useState("");
  async function activate() {
    if (busy) return;
    setBusy(true);
    try {
      if (await act()) setPurchased(item.id);
    } finally {
      setBusy(false);
    }
  }
  const group = items.filter((i) => i.kind === item.kind),
    index = group.indexOf(item);
  const owned = profile.owned.includes(item.id),
    equipped = profile.loadout[item.kind] === item.id;
  function cycle(direction: number) {
    setPurchased("");
    select(group[(index + direction + group.length) % group.length]);
  }
  return (
    <section className="hangar">
      <header className="screen-heading">
        <div className="overline">Equipment</div>
        <h1>Kite Shop</h1>
      </header>
      <div className="gear-console">
        <div className="gear-tabs">
          {(["kite", "reel"] as const).map((k) => (
            <button
              disabled={busy}
              key={k}
              aria-pressed={k === item.kind}
              onClick={() => {
                setPurchased("");
                select(items.find((i) => i.id === profile.loadout[k])!);
              }}
            >
              {k === "kite" ? "Paper kites" : "Manjha reels"}
            </button>
          ))}
        </div>
        <div className="item-switch">
          <button
            className="icon"
            disabled={busy}
            aria-label="Previous item"
            onClick={() => cycle(-1)}
          >
            <ChevronLeft />
          </button>
          <strong>
            {String(index + 1).padStart(2, "0")}{" "}
            <em>/ {String(group.length).padStart(2, "0")}</em>
          </strong>
          <button
            className="icon"
            disabled={busy}
            aria-label="Next item"
            onClick={() => cycle(1)}
          >
            <ChevronRight />
          </button>
        </div>
        <article key={item.id}>
          <div className="overline">
            <span className="swatch" style={{ background: item.colors[0] }} />
            {owned ? "Owned" : item.price + " coins"}
            {item.price === 0 ? " · Starter" : ""}
          </div>
          <h2>{item.name}</h2>
          <button
            className="gold-button"
            disabled={
              busy ||
              equipped ||
              (!guest && !owned && profile.coins < item.price)
            }
            onClick={activate}
          >
            {equipped ? (
              <>
                <Check /> Equipped
              </>
            ) : guest ? (
              owned ? (
                "Log in to equip"
              ) : (
                "Log in to buy"
              )
            ) : owned ? (
              <>
                Equip <ArrowRight />
              </>
            ) : profile.coins >= item.price ? (
              <>
                <Coins /> Buy · {item.price} coins
              </>
            ) : (
              "Need " + (item.price - profile.coins) + " more coins"
            )}
            {purchased === item.id && <CoinFlight outgoing />}
          </button>
        </article>
        <p className="gear-foot" role="status">
          {note || "Cosmetic equipment · Equal flight performance"}
        </p>
      </div>
    </section>
  );
}
