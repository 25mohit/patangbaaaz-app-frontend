"use server";
import { headers } from "next/headers";
import { backendURL } from "./backend";
import type { Level, Step, MatchClaim } from "../game/rewards";

interface Wallet {
  id: string;
  name: string;
  coins: number;
  earned: number;
  mobile: string;
  social: string;
  emailReward: boolean;
  gear: string[];
  revision: number;
}

async function pilot<T>(path: string, data?: unknown): Promise<T> {
  const incoming = await headers();
  const forwarded = new Headers();
  for (const name of ["cookie", "origin", "x-forwarded-for"]) {
    const value = incoming.get(name);
    if (value) forwarded.set(name, value);
  }
  if (data !== undefined) forwarded.set("content-type", "application/json");
  const response = await fetch(backendURL("/api/auth/pilot/" + path), {
    method: data === undefined ? "GET" : "POST",
    headers: forwarded,
    body: JSON.stringify(data),
    cache: "no-store",
  });
  if (!response.ok)
    throw new Error(
      response.status === 401
        ? "Log in to access your pilot profile."
        : "The pilot request could not be completed.",
    );
  return response.json();
}

export async function myPilot() {
  return pilot<Wallet>("wallet");
}
interface Standing {
  name: string;
  earned: number;
  rank: number;
  mine: boolean;
}
function sampleStandings(): Standing[] {
  const rooftops = [
    "Sabarmati",
    "Johari",
    "Maninagar",
    "Bopal",
    "Vastrapur",
    "Chandpole",
    "Navrangpura",
    "Shahpur",
    "Mansarovar",
    "Sanganer",
    "Malviya",
    "Amer",
  ];
  const callsigns = [
    "Flyer",
    "Falcon",
    "Glider",
    "Ace",
    "Kitehawk",
    "Comet",
    "Swift",
    "Sparrow",
    "Kestrel",
    "Harrier",
  ];
  return callsigns.flatMap((callsign, group) =>
    rooftops.map((rooftop, index) => {
      const rank = group * rooftops.length + index + 1;
      return {
        name: rooftop + " " + callsign,
        earned: (rooftops.length * callsigns.length + 1 - rank) * 25,
        rank,
        mine: rank === 8,
      };
    }),
  );
}
interface StandingsPage {
  podium: Standing[];
  field: Standing[];
  own: Standing | null;
  total: number;
  pageSize: number;
}

export async function leaderboard(page: number, preview: boolean) {
  const live = await pilot<StandingsPage>("standings?page=" + page).catch(
    () => null,
  );
  const samplesEnabled = process.env.NODE_ENV !== "production";
  const sample = samplesEnabled && (preview || !live?.total);
  const data = sample ? sampleStandings() : null;
  if (!live && !data) return null;
  const pageSize = live?.pageSize ?? 50;
  const total = data?.length ?? live!.total;
  const pages = Math.max(1, Math.ceil((total - 3) / pageSize));
  const offset = 3 + (page - 1) * pageSize;
  return {
    podium: data ? data.slice(0, 3) : live!.podium,
    field: data ? data.slice(offset, offset + pageSize) : live!.field,
    own: data ? data.find((pilot) => pilot.mine) : live!.own,
    liveAvailable: live !== null,
    sample,
    canPreview: samplesEnabled && !!live?.total,
    page,
    pages,
  };
}
export async function completeProfileStep(step: Step, value: string) {
  return pilot<{ pilot: Wallet; amount: number; error: string }>(
    "profile-step",
    { step, value },
  );
}
export async function beginRound(
  id: string,
  kind: "duel" | "multi",
  level: Level = "easy",
) {
  await pilot("begin-round", { id, kind, level });
}
export async function settleRound(claim: MatchClaim) {
  return pilot<{ pilot: Wallet; amount: number }>("settle-round", claim);
}
export async function buyGear(id: string) {
  return pilot<Wallet>("buy-gear", { id });
}
