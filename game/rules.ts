import { areaIndex, type Location, type Mode } from "./catalog";
export type FlightMode = Mode | "guide";
export type Axis = -1 | 0 | 1;
export interface FlightInput {
  steer: Axis;
  line: Axis;
}
export interface Point {
  x: number;
  y: number;
}
export interface Flyer extends Point {
  vx: number;
  tension: number;
  progress: number;
  strain: number;
  lineLength: number;
}
export interface MatchSpec {
  id: string;
  mode: FlightMode;
  location: Location;
}
export interface MatchState {
  spec: MatchSpec;
  time: number;
  roundTime: number;
  wind: number;
  player: Flyer;
  rival: Flyer;
  scores: [number, number];
  cuts: number;
  cross: Point | null;
  drift: number;
  lost: "player" | "rival" | null;
  event: "cut" | "snap" | null;
  round: number;
  finished: boolean;
}
export const anchors = {
  player: { x: 0.17, y: 0.84 },
  rival: { x: 0.85, y: 0.84 },
};
export const band = [0.47, 0.75] as const;
const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n));
const flyer = (x: number, y: number, tension: number): Flyer => ({
  x,
  y,
  vx: 0,
  tension,
  progress: 0,
  strain: 0,
  lineLength: 0.5,
});
export function start(spec: MatchSpec): MatchState {
  return {
    spec,
    time: 0,
    roundTime: 0,
    wind: 0,
    player: flyer(0.34, 0.27, 0.38),
    rival: flyer(spec.mode === "guide" ? 0.42 : 0.64, 0.33, 0.45),
    scores: [0, 0],
    cuts: 0,
    cross: null,
    drift: 0,
    lost: null,
    event: null,
    round: 1,
    finished: false,
  };
}
export function windAt(location: Location, t: number) {
  const i = areaIndex(location);
  return (
    Math.sin(t * (0.19 + i * 0.016) + i * 0.68 + 0.7) * (0.44 + i * 0.031) +
    Math.sin(t * 0.59 + i) * 0.14
  );
}
function intersection(a: Point, b: Point, c: Point, d: Point): Point | null {
  const rx = b.x - a.x,
    ry = b.y - a.y,
    sx = d.x - c.x,
    sy = d.y - c.y,
    det = rx * sy - ry * sx;
  if (Math.abs(det) < 0.00001) return null;
  const u = ((c.x - a.x) * sy - (c.y - a.y) * sx) / det,
    v = ((c.x - a.x) * ry - (c.y - a.y) * rx) / det;
  return u > 0.15 && u <= 1 && v > 0.15 && v <= 1
    ? { x: a.x + u * rx, y: a.y + u * ry }
    : null;
}
function fly(
  k: Flyer,
  steer: number,
  line: number,
  wind: number,
  dt: number,
  t: number,
  offset: number,
): Flyer {
  const vx = k.vx + (steer * 0.36 + wind * 0.038 - k.vx) * Math.min(1, dt * 5);
  const tension = clamp(
    k.tension + line * dt * 0.32 + wind * Math.cos(t * 0.6) * dt * 0.008,
    0.05,
    1,
  );
  const lineLength = clamp(k.lineLength - line * dt * 0.19, 0.1, 0.95);
  return {
    ...k,
    x: clamp(k.x + vx * dt, 0.06, 0.94),
    vx,
    tension,
    lineLength,
    y:
      k.y +
      (0.15 +
        (0.95 - lineLength) * 0.32 +
        Math.sin(t * 1.4 + offset) * 0.018 -
        k.y) *
        Math.min(1, dt * 2),
    strain: tension > 0.9 ? k.strain + dt : 0,
  };
}
export function botInput(s: MatchState) {
  const guide = s.spec.mode === "guide";
  const target = guide ? 0.41 : 0.37 + 0.2 * Math.sin(s.time * 0.32 + 0.6);
  const desired = guide ? 0.34 : 0.52 + 0.3 * Math.sin(s.time * 0.72 + 1.9);
  return {
    steer: clamp((target - s.rival.x) * 7, -1, 1),
    line: clamp((desired - s.rival.tension) * 6, -1, 1),
  };
}
export const timed = (mode: FlightMode) =>
  mode === "duel" || mode === "preview";
export const payout = (s: MatchState) =>
  s.finished && s.spec.mode === "duel" ? 10 + 5 * s.cuts : 0;
export function advance(
  s: MatchState,
  input: FlightInput,
  dt: number,
): MatchState {
  if (s.finished) return s;
  const time = s.time + dt;
  if (timed(s.spec.mode) && time >= 90)
    return { ...s, time: 90, finished: true };
  const wind = windAt(s.spec.location, time);
  if (s.drift > 0) {
    const drift = Math.max(0, s.drift - dt);
    if (drift > 0) return { ...s, time, wind, drift };
    return {
      ...start(s.spec),
      time,
      wind,
      scores: s.scores,
      cuts: s.cuts,
      round: s.round + 1,
    };
  }
  const ai = botInput(s),
    player = fly(s.player, input.steer, input.line, wind, dt, time, 0),
    rival = fly(s.rival, ai.steer, ai.line, wind, dt, time, 1.1);
  const solo = s.spec.mode === "free";
  const cross = solo
    ? null
    : intersection(anchors.player, player, anchors.rival, rival);
  for (const k of [player, rival]) {
    if (!cross || k.tension < band[0]) k.progress = 0;
    else if (k.tension <= band[1])
      k.progress += dt / (k === player ? 1.35 : 1.8);
    else k.progress = Math.max(0, k.progress - dt * 0.5);
  }
  const next: MatchState = {
    ...s,
    time,
    wind,
    roundTime: s.roundTime + dt,
    player,
    rival,
    cross,
  };
  let lost: MatchState["lost"] = null,
    event: MatchState["event"] = null;
  if (player.strain >= 0.85) {
    lost = "player";
    event = "snap";
  } else if (!solo && rival.strain >= 0.85) {
    lost = "rival";
    event = "snap";
  } else if (player.progress >= 1) {
    lost = "rival";
    event = "cut";
  } else if (rival.progress >= 1) {
    lost = "player";
    event = "cut";
  }
  if (!lost) return next;
  const scores: [number, number] = [...s.scores];
  if (!solo) scores[lost === "player" ? 1 : 0]++;
  return {
    ...next,
    lost,
    event,
    drift: 1.65,
    cross: null,
    scores,
    cuts: s.cuts + (lost === "rival" && event === "cut" ? 1 : 0),
  };
}
export interface MatchTransport {
  snapshot(): MatchState;
  step(input: FlightInput, seconds: number): MatchState;
}
export function localMatch(spec: MatchSpec): MatchTransport {
  let state = start(spec);
  return {
    snapshot: () => state,
    step(input, dt) {
      state = advance(state, input, dt);
      return state;
    },
  };
}
export const sampleCode = "PATANG";
export interface Room {
  code: string;
  role: "host" | "guest";
  ready: boolean;
  simulatedReady: true;
  state: "lobby" | "ready" | "playing";
}
export interface RoomAdapter {
  create(): Room;
  join(code: string): Room | null;
  ready(room: Room): Room;
  launch(room: Room): Room;
}
export const rooms: RoomAdapter = {
  create: () => ({
    code: sampleCode,
    role: "host",
    ready: false,
    simulatedReady: true,
    state: "lobby",
  }),
  join(code) {
    return code.trim().toUpperCase() === sampleCode
      ? { ...this.create(), role: "guest" }
      : null;
  },
  ready: (r) => ({ ...r, ready: !r.ready, state: r.ready ? "lobby" : "ready" }),
  launch: (r) => (r.ready ? { ...r, state: "playing" } : r),
};
