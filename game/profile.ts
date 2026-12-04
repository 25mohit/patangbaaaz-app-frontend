import {
  items,
  itemById,
  skies,
  outfits,
  type Sky,
  type Outfit,
} from "./catalog";
export interface Settings {
  muted: boolean;
  music: number;
  effects: number;
}
export interface Profile {
  version: 1;
  settings: Settings;
  sky: Sky;
  outfit: Outfit;
  guide: "new" | "complete" | "dismissed";
  coins: number;
  owned: string[];
  loadout: { kite: string; reel: string };
  lastReward: string | null;
}
export interface ProfileAdapter {
  select(user?: string): void;
  scope(): string | null;
  read(): Profile;
  update(change: (current: Profile) => Profile): void;
  subscribe(listener: () => void): () => void;
}
export interface ShopAdapter {
  purchase(id: string): void;
  equip(id: string): void;
}
export const saveKey = "patang-league.profile.v1";
export const starter: Profile = {
  version: 1,
  settings: { muted: false, music: 0.45, effects: 0.65 },
  sky: "sunset",
  outfit: "kurta",
  guide: "new",
  coins: 0,
  owned: ["suraj", "cotton"],
  loadout: { kite: "suraj", reel: "cotton" },
  lastReward: null,
};
function parse(raw: string | null): Profile {
  if (!raw) return starter;
  try {
    const p = JSON.parse(raw);
    if (p?.version !== 1) return starter;
    const owned = Array.from(
      new Set([
        ...starter.owned,
        ...items.filter((i) => p.owned?.includes(i.id)).map((i) => i.id),
      ]),
    );
    const valid = (id: string, kind: string, fallback: string) =>
      owned.includes(id) && itemById(id)?.kind === kind ? id : fallback;
    const volume = (v: number, d: number) =>
      Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : d;
    return {
      version: 1,
      owned,
      sky:
        typeof p.sky === "string" && Object.hasOwn(skies, p.sky)
          ? p.sky
          : starter.sky,
      outfit:
        typeof p.outfit === "string" && Object.hasOwn(outfits, p.outfit)
          ? p.outfit
          : starter.outfit,
      coins: Number.isSafeInteger(p.coins) && p.coins >= 0 ? p.coins : 0,
      guide: ["complete", "dismissed"].includes(p.guide) ? p.guide : "new",
      lastReward: typeof p.lastReward === "string" ? p.lastReward : null,
      settings: {
        muted: p.settings?.muted === true,
        music: volume(p.settings?.music, 0.45),
        effects: volume(p.settings?.effects, 0.65),
      },
      loadout: {
        kite: valid(p.loadout?.kite, "kite", "suraj"),
        reel: valid(p.loadout?.reel, "reel", "cotton"),
      },
    };
  } catch {
    return starter;
  }
}
let selectedScope: string | null = null;
let activeKey = saveKey;
let current = starter,
  hydrated = false;
const listeners = new Set<() => void>();
function reload() {
  try {
    current = parse(localStorage.getItem(activeKey));
  } catch {}
}
function storageEvent(e: StorageEvent) {
  if (e.key === activeKey || e.key === null) {
    reload();
    listeners.forEach((fn) => fn());
  }
}
export const profiles: ProfileAdapter = {
  scope: () => selectedScope,
  select(user) {
    selectedScope = user ?? "";
    activeKey = user ? saveKey + "." + user : saveKey;
    try {
      const legacy = localStorage.getItem(saveKey);
      if (
        user &&
        legacy &&
        !localStorage.getItem(activeKey) &&
        !localStorage.getItem(saveKey + ".migrated")
      ) {
        localStorage.setItem(activeKey, legacy);
        localStorage.setItem(saveKey + ".migrated", user);
      }
    } catch {}
    reload();
    hydrated = true;
    listeners.forEach((fn) => fn());
  },
  read() {
    if (typeof window !== "undefined" && !hydrated) {
      reload();
      hydrated = true;
    }
    return current;
  },
  update(change) {
    const next = change(this.read());
    if (next === current) return;
    current = next;
    try {
      localStorage.setItem(activeKey, JSON.stringify(next));
    } catch {}
    listeners.forEach((fn) => fn());
  },
  subscribe(fn) {
    if (listeners.size === 0) window.addEventListener("storage", storageEvent);
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
      if (!listeners.size) window.removeEventListener("storage", storageEvent);
    };
  },
};
export const shop: ShopAdapter = {
  purchase(id) {
    profiles.update((p) => {
      const i = itemById(id);
      return !i || p.owned.includes(id) || p.coins < i.price
        ? p
        : { ...p, coins: p.coins - i.price, owned: [...p.owned, id] };
    });
  },
  equip(id) {
    profiles.update((p) =>
      p.owned.includes(id)
        ? { ...p, loadout: { ...p.loadout, [itemById(id).kind]: id } }
        : p,
    );
  },
};
