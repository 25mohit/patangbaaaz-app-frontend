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
export async function leaderboard() {
  return pilot<{ name: string; earned: number }[]>("rankings");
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
