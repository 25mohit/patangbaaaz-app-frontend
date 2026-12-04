import { areaId, cities, type CityId, type Mode } from "./catalog";

export const guestRooftop = (city: CityId) => areaId(cities[city].areas[0]);
export type Destination =
  | "atlas"
  | "shop"
  | "settings"
  | "guide"
  | "help"
  | "profile"
  | "leaderboard";
export type Entry = {
  open: Destination;
  city?: CityId;
  area?: string;
  mode?: Mode;
};

export function entryQuery(entry: Entry | null) {
  if (!entry) return "";
  const params = new URLSearchParams({ open: entry.open });
  if (entry.city) params.set("city", entry.city);
  if (entry.area) params.set("area", entry.area);
  if (entry.mode) params.set("mode", entry.mode);
  return "?" + params.toString();
}

// Only named game screens and catalog entries can be post-login destinations.
export function readEntry(params: URLSearchParams): Entry | null {
  const open = params.get("open");
  if (
    open === "profile" ||
    open === "leaderboard" ||
    open === "settings" ||
    open === "guide" ||
    open === "shop" ||
    open === "help"
  )
    return { open };
  if (open !== "atlas") return null;
  const city = params.get("city");
  if (city !== "ahmedabad" && city !== "jaipur") return null;
  const area = params.get("area");
  if (!cities[city].areas.some((name) => areaId(name) === area) || !area)
    return null;
  const mode = params.get("mode");
  return {
    open,
    city,
    area,
    mode: mode === "duel" || mode === "preview" ? mode : "free",
  };
}
