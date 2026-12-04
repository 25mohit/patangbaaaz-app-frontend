import type { Location, Outfit } from "./catalog";
import {
  band,
  fly,
  flyer,
  intersection,
  windAt,
  type Flyer,
  type FlightInput,
} from "./rules";

import { type MatchClaim } from "./rewards";
export const capacity = 5;
export const roundSeconds = 90;
export const cutSeconds = 1.35;
export const pilotColors = [
  "#ff9f46",
  "#52ccff",
  "#f090cf",
  "#9fe67d",
  "#c4a6ff",
];
export type Seat = {
  outfit?: Outfit;
  id: string;
  name: string;
  bot: boolean;
  ready: boolean;
};
export type Competitor = Seat & {
  slot: number;
  withdrawn?: boolean;
  kite: Flyer;
  score: number;
  eliminated: number;
  finalist: boolean;
};
export type FlightEvent = {
  time: number;
  target: string;
  cutter: string | null;
};
export type SkyMatch = {
  id: string;
  finished: boolean;
  winner: string | null;
  time: number;
  pilots: Competitor[];
  progress: Record<string, number>;
  events: FlightEvent[];
};
export function anchor(slot: number, count: number) {
  return { x: 0.12 + (0.76 * slot) / (count - 1), y: 0.84 };
}
function spawn(slot: number, count: number) {
  return flyer(anchor(slot, count).x, 0.2 + 0.036 * slot, 0.53);
}
export function startRound(seats: Seat[]): SkyMatch {
  if (seats.length < 2 || seats.length > capacity)
    throw new Error("A room needs two to five pilots.");
  return {
    id:
      crypto.randomUUID?.() ??
      Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) =>
        part.toString(16).padStart(8, "0"),
      ).join(""),
    finished: false,
    winner: null,
    time: 0,
    progress: {},
    events: [],
    pilots: seats.map((seat, slot) => ({
      ...seat,
      slot,
      kite: spawn(slot, seats.length),
      score: 0,
      eliminated: 0,
      finalist: seats.length === 2,
    })),
  };
}
export function stepRound(
  state: SkyMatch,
  location: Location,
  controls: Record<string, FlightInput>,
  dt: number,
): SkyMatch {
  if (state.finished) return state;
  dt = Math.min(dt, roundSeconds - state.time);
  const time = state.time + dt,
    wind = windAt(location, time);
  const pilots = state.pilots.map((p) => {
    if (p.withdrawn || p.eliminated) return { ...p };
    const target = 0.5 + 0.39 * Math.sin(time * 0.39 + p.slot * 1.9);
    const input = p.bot
      ? {
          steer: Math.max(-1, Math.min(1, (target - p.kite.x) * 6)),
          line: Math.sign(
            0.54 + 0.19 * Math.sin(time * 0.55 + p.slot) - p.kite.tension,
          ),
        }
      : controls[p.id];
    return {
      ...p,
      kite: fly(
        p.kite,
        input?.steer ?? 0,
        input?.line ?? 0,
        wind,
        dt,
        time,
        p.slot,
      ),
    };
  });
  const progress: Record<string, number> = {};
  let events = state.events;
  function down(target: Competitor, cutter: Competitor | null) {
    const active = pilots.filter((p) => !p.withdrawn && !p.eliminated);
    if (active.length < 2) return;
    target.eliminated = pilots.length - active.length + 1;
    const survivors = active.filter((p) => p.id !== target.id);
    if (survivors.length === 2) for (const p of survivors) p.finalist = true;
    if (cutter) cutter.score++;
    events = [
      { time, target: target.id, cutter: cutter?.id ?? null },
      ...events,
    ];
  }
  // Resolve snaps before cuts; a snapped line cannot cut or award a point.
  for (const p of pilots)
    if (!p.withdrawn && !p.eliminated && p.kite.strain >= 0.85) down(p, null);
  const contenders: {
    cutter: Competitor;
    target: Competitor;
    finish: number;
  }[] = [];
  for (const [i, a] of pilots.entries()) {
    for (const b of pilots.slice(i + 1)) {
      if (
        a.withdrawn ||
        b.withdrawn ||
        a.eliminated ||
        b.eliminated ||
        !intersection(
          anchor(a.slot, pilots.length),
          a.kite,
          anchor(b.slot, pilots.length),
          b.kite,
        )
      )
        continue;
      for (const [cutter, target] of [
        [a, b],
        [b, a],
      ]) {
        const key = cutter.slot + "-" + target.slot,
          prev = state.progress[key] ?? 0;
        const t = cutter.kite.tension;
        if (t < band[0]) continue;
        progress[key] = t <= band[1] ? prev + dt : Math.max(0, prev - dt);
        if (progress[key] >= cutSeconds)
          contenders.push({ cutter, target, finish: cutSeconds - prev });
      }
    }
  }
  // Earliest crossing to finish wins. Exact ties resolve by roster order.
  contenders.sort(
    (a, b) =>
      a.finish - b.finish ||
      a.cutter.slot - b.cutter.slot ||
      a.target.slot - b.target.slot,
  );
  for (const { cutter, target } of contenders)
    if (!cutter.eliminated && !target.eliminated) down(target, cutter);
  for (const key of Object.keys(progress)) {
    const [a, b] = key.split("-").map(Number);
    if (pilots[a].eliminated || pilots[b].eliminated) delete progress[key];
  }
  const active = pilots.filter((p) => !p.withdrawn && !p.eliminated);
  if (active.length === 2) for (const p of active) p.finalist = true;
  const finished = active.length <= 1 || roundSeconds - time < 0.000001;
  const leaders = active.filter((p) =>
    active.every((other) => other.score <= p.score),
  );
  const winner = finished && leaders.length === 1 ? leaders[0].id : null;
  return { ...state, time, pilots, progress, events, finished, winner };
}

export function multiplayerClaim(match: SkyMatch, id: string): MatchClaim {
  const p = match.pilots.find((p) => p.id === id);
  if (!match.finished || !p || p.withdrawn) throw new Error("Ineligible pilot");
  const cuts: number[] = [];
  let ordinal = 0;
  for (const e of [...match.events].reverse())
    if (e.cutter) {
      ordinal++;
      if (e.cutter === id) cuts.push(ordinal);
    }
  return {
    kind: "multi",
    id: match.id + "-" + p.slot,
    seats: match.pilots.length,
    cuts,
    finalist: p.finalist,
    winner: p.finalist && match.winner === id,
  };
}
