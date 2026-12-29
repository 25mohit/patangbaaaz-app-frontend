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
function preferences(p: Profile) {
  return {
    outfit: p.outfit,
    sky: p.sky,
    guide: p.guide,
    ...p.settings,
    ...p.loadout,
  };
}
type Preferences = ReturnType<typeof preferences>;
type Sync = {
  owner: string;
  dirty: Partial<Preferences>;
  busy: boolean;
  timer?: ReturnType<typeof setTimeout>;
};
let sync: Sync | null = null;
function savePending(task: Sync) {
  try {
    sessionStorage.setItem(
      saveKey + ".pending." + task.owner,
      JSON.stringify(task.dirty),
    );
  } catch {}
}
function schedule(task: Sync, delay = 0) {
  clearTimeout(task.timer);
  task.timer = setTimeout(() => void syncPreferences(task), delay);
}
async function syncPreferences(task: Sync) {
  if (task !== sync || task.busy) return;
  task.busy = true;
  const changes = { ...task.dirty };
  let delay = 0;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch("/api/auth/pilot/preferences", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        owner: task.owner,
        initial: preferences(current),
        changes,
      }),
      keepalive: true,
      signal: controller.signal,
    });
    if (task !== sync) return;
    if (response.status === 400 && Object.keys(changes).length) {
      for (const key of Object.keys(changes) as (keyof Preferences)[]) {
        if (task.dirty[key] === changes[key]) delete task.dirty[key];
      }
      savePending(task);
      schedule(task);
      return;
    }
    if (!response.ok) throw new Error("Preference sync unavailable");
    const data = (await response.json()) as {
      owner: string;
      preferences: Preferences;
      owned: string[];
    };
    if (task !== sync || data.owner !== task.owner) return;
    for (const key of Object.keys(changes) as (keyof Preferences)[]) {
      if (task.dirty[key] === changes[key]) delete task.dirty[key];
    }
    savePending(task);
    const next = { ...data.preferences, ...task.dirty };
    current = {
      ...current,
      outfit: next.outfit,
      sky: next.sky,
      guide: next.guide,
      owned: data.owned,
      settings: { muted: next.muted, music: next.music, effects: next.effects },
      loadout: { kite: next.kite, reel: next.reel },
    };
    try {
      localStorage.setItem(activeKey, JSON.stringify(current));
    } catch {}
    listeners.forEach((fn) => fn());
  } catch {
    delay = 5000;
  } finally {
    clearTimeout(timeout);
    task.busy = false;
    if (task === sync && (delay || Object.keys(task.dirty).length))
      schedule(task, delay);
  }
}
function refreshPreferences() {
  if (sync) schedule(sync);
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
    if (selectedScope === (user ?? "")) return;
    if (sync) clearTimeout(sync.timer);
    sync = null;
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
    if (user) {
      const task: Sync = { owner: user, busy: false, dirty: {} };
      try {
        task.dirty =
          JSON.parse(
            sessionStorage.getItem(saveKey + ".pending." + user) || "{}",
          ) ?? {};
      } catch {}
      sync = task;
      schedule(task);
    }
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
    if (sync) {
      const previous = preferences(current),
        values = preferences(next);
      for (const key of Object.keys(values) as (keyof Preferences)[]) {
        if (previous[key] !== values[key])
          Object.assign(sync.dirty, { [key]: values[key] });
      }
      if (Object.keys(sync.dirty).length) {
        savePending(sync);
        schedule(sync);
      }
    }
    current = next;
    try {
      localStorage.setItem(activeKey, JSON.stringify(next));
    } catch {}
    listeners.forEach((fn) => fn());
  },
  subscribe(fn) {
    if (!listeners.size) {
      window.addEventListener("storage", storageEvent);
      window.addEventListener("focus", refreshPreferences);
      window.addEventListener("online", refreshPreferences);
    }
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
      if (!listeners.size) {
        window.removeEventListener("storage", storageEvent);
        window.removeEventListener("focus", refreshPreferences);
        window.removeEventListener("online", refreshPreferences);
      }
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
