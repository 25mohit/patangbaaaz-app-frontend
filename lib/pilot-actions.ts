"use server";
import { headers } from "next/headers";
import { forwardClientAddress } from "./api-ingress";
import { backendURL } from "./backend";
import type { Level, Step } from "../game/rewards";

import type { Location } from "../game/catalog";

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
  for (const name of ["cookie", "origin"]) {
    const value = incoming.get(name);
    if (value) forwarded.set(name, value);
  }
  forwardClientAddress(incoming, forwarded);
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
export async function updateUsername(username: string) {
  return pilot<Wallet>("username", { username });
}
interface Standing {
  name: string;
  earned: number;
  rank: number;
  mine: boolean;
}
interface StandingsPage {
  podium: Standing[];
  field: Standing[];
  own: Standing | null;
  total: number;
  pageSize: number;
}

export async function leaderboard(page: number) {
  const live = await pilot<StandingsPage>("standings?page=" + page);
  return {
    ...live,
    page,
    pages: Math.max(1, Math.ceil((live.total - 3) / live.pageSize)),
  };
}
export async function completeProfileStep(step: Step, value: string) {
  return pilot<{ pilot: Wallet; amount: number; error: string }>(
    "profile-step",
    { step, value },
  );
}
export async function beginDuel(id: string, level: Level, location: Location) {
  await pilot("begin-round", { id, level, location });
}
export async function settleDuel(id: string, inputs: string) {
  return pilot<{ pilot: Wallet; amount: number }>("settle-round", {
    id,
    inputs,
  });
}
export async function buyGear(id: string) {
  return pilot<Wallet>("buy-gear", { id });
}
