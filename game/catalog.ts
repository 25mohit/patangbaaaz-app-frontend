export const cities = {
  ahmedabad: {
    name: "Ahmedabad",
    region: "Gujarat",
    areas: ["Maninagar", "Navrangpura", "Vastrapur", "Bopal", "Shahpur"],
  },
  jaipur: {
    name: "Jaipur",
    region: "Rajasthan",
    areas: [
      "Johari Bazaar",
      "Raja Park",
      "Malviya Nagar",
      "Mansarovar",
      "Bapu Nagar",
    ],
  },
} as const;
export type CityId = keyof typeof cities;
export const skies = {
  sunset: "Golden sunset",
  blue: "Blue sky",
  dusk: "Violet dusk",
} as const;
export const outfits = {
  kurta: "Kurta",
  kediyu: "Gujarati Kediyu",
  banyan: "Torn baniyan & kaccha",
} as const;
export type Sky = keyof typeof skies;
export type Outfit = keyof typeof outfits;
export type Location = { city: CityId; area: string };
export const areaId = (name: string) => name.toLowerCase().replaceAll(" ", "-");
export const defaultLocation: Location = {
  city: "ahmedabad",
  area: "maninagar",
};
export const areaName = (loc: Location) =>
  cities[loc.city].areas.find((n) => areaId(n) === loc.area) ?? "";
export const areaIndex = (loc: Location) =>
  cities[loc.city].areas.findIndex((n) => areaId(n) === loc.area) +
  (loc.city === "jaipur" ? 5 : 0);
export type ItemKind = "kite" | "reel";
export interface ShopItem {
  id: string;
  name: string;
  kind: ItemKind;
  price: number;
  colors: readonly [string, string, string];
}
export const items: ShopItem[] = [
  {
    id: "suraj",
    name: "Suraj Patang",
    kind: "kite",
    price: 0,
    colors: ["#ee6743", "#ffb34a", "#fff0c2"],
  },
  {
    id: "mor",
    name: "Peacock Blue",
    kind: "kite",
    price: 10,
    colors: ["#197c86", "#52c9bd", "#f8e8ae"],
  },
  {
    id: "gulabi",
    name: "Gulabi Paper",
    kind: "kite",
    price: 20,
    colors: ["#c64c70", "#ee899b", "#ffdc9d"],
  },
  {
    id: "jamun",
    name: "Jamun Wing",
    kind: "kite",
    price: 30,
    colors: ["#604e91", "#ae93cd", "#ffdf9e"],
  },
  {
    id: "cotton",
    name: "Cotton Manjha",
    kind: "reel",
    price: 0,
    colors: ["#433f3c", "#bd9166", "#f0d5a5"],
  },
  {
    id: "indigo",
    name: "Indigo Manjha",
    kind: "reel",
    price: 10,
    colors: ["#344d8a", "#7286bd", "#e8d8ac"],
  },
  {
    id: "kesari",
    name: "Kesari Manjha",
    kind: "reel",
    price: 15,
    colors: ["#a65020", "#f5a447", "#ffe3a1"],
  },
];
export const itemById = (id: string) => items.find((i) => i.id === id)!;
export type Mode = "free" | "duel" | "preview";
export const modes = {
  free: {
    name: "Free Flight",
    tag: "SOLO",
    desc: "Find your rhythm in an open sky.",
  },
  duel: {
    name: "Bot Duel",
    tag: "90 SEC",
    desc: "Go string to string with a rival.",
  },
  preview: {
    name: "Multiplayer",
    tag: "2–5 PILOTS · LOCAL PREVIEW",
    desc: "Create a room or join with a code.",
  },
} as const;
