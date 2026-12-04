import type { Location, Outfit } from "./catalog";
import {
  capacity,
  roundSeconds,
  startRound,
  stepRound,
  type Seat,
  type SkyMatch,
} from "./freeForAll";
import type { FlightInput } from "./rules";

type Room = {
  code: string;
  location: Location;
  host: string;
  seats: Seat[];
  match: SkyMatch | null;
};
type Message =
  | { kind: "state"; room: Room }
  | { kind: "closed" }
  | { kind: "join"; id: string; name: string; outfit: Outfit }
  | { kind: "reject"; id: string; reason: string }
  | { kind: "ready" | "leave" | "away"; id: string }
  | { kind: "input"; id: string; value: FlightInput };
type View = { room: Room | null; waiting: boolean; error: string };
const idle: FlightInput = { steer: 0, line: 0 };
const makeId = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) =>
    n.toString(36),
  ).join("-");
const botNames = ["Tara", "Kabir", "Meera", "Arjun"];

function availableName(name: string, seats: Seat[]) {
  let display = name;
  for (
    let n = 2;
    seats.some((p) => p.name.toLowerCase() === display.toLowerCase());
    n++
  )
    display = name + " " + n;
  return display;
}

export class PreviewRoom {
  id = makeId();
  private view: View = { room: null, waiting: false, error: "" };
  private listeners = new Set<() => void>();
  private channel: BroadcastChannel | null = null;
  private interval: ReturnType<typeof setInterval> | null = null;
  private code = "";
  private lastSeen = 0;
  private tickAt = 0;
  private readonly inputs: Record<string, FlightInput> = {};
  private readonly inputAt: Record<string, number> = {};

  snapshot = () => this.view;
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private update(view: View) {
    this.view = view;
    for (const fn of this.listeners) fn();
  }
  private publish(room: Room) {
    this.update({ room, waiting: false, error: "" });
    this.send({ kind: "state", room });
  }
  private send(message: Message) {
    this.channel?.postMessage(message);
  }
  private fail(error: string) {
    this.disconnect();
    this.update({ room: null, waiting: false, error });
  }
  private connect(code: string) {
    this.disconnect();
    this.code = code;
    this.lastSeen = performance.now();
    if (typeof BroadcastChannel !== "undefined") {
      this.channel = new BroadcastChannel("patangbaaaz.preview." + code);
      this.channel.onmessage = (e: MessageEvent<Message>) =>
        this.receive(e.data);
    }
    this.interval = setInterval(() => this.tick(), 50);
  }
  create(name: string, location: Location, outfit: Outfit) {
    const code = Array.from(
      crypto.getRandomValues(new Uint8Array(6)),
      (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32],
    ).join("");
    this.connect(code);
    this.publish({
      code,
      location,
      host: this.id,
      seats: [{ id: this.id, name, outfit, bot: false, ready: false }],
      match: null,
    });
  }
  join(code: string, name: string, outfit: Outfit) {
    this.connect(code.trim().toUpperCase());
    if (!this.channel) {
      this.fail(
        "Joining another tab requires a browser with BroadcastChannel support.",
      );
      return;
    }
    // A reloaded guest tab can reclaim its seat in an ongoing match.
    try {
      const key = "patangbaaaz.seat." + this.code;
      const navigation = performance.getEntriesByType("navigation")[0] as
        | PerformanceNavigationTiming
        | undefined;
      if (navigation?.type === "reload")
        this.id = sessionStorage.getItem(key) ?? this.id;
      sessionStorage.setItem(key, this.id);
    } catch {}
    this.update({ room: null, waiting: true, error: "" });
    this.send({ kind: "join", id: this.id, name, outfit });
  }
  private receive(msg: Message) {
    const room = this.view.room;
    if (room?.host === this.id) {
      if (msg.kind === "join") {
        if (room.seats.some((p) => p.id === msg.id)) {
          const match =
            room.match && !room.match.finished
              ? {
                  ...room.match,
                  pilots: room.match.pilots.map((p) =>
                    p.id === msg.id ? { ...p, withdrawn: false } : p,
                  ),
                }
              : room.match;
          this.publish({ ...room, match });
          return;
        }
        if (room.match || room.seats.length >= capacity) {
          this.send({
            kind: "reject",
            id: msg.id,
            reason: room.match
              ? "This match has already started."
              : "This room is full.",
          });
          return;
        }
        this.publish({
          ...room,
          seats: [
            ...room.seats,
            {
              id: msg.id,
              name: availableName(msg.name, room.seats),
              outfit: msg.outfit,
              bot: false,
              ready: false,
            },
          ],
        });
      } else if (msg.kind === "ready" && !room.match) {
        this.publish({
          ...room,
          seats: room.seats.map((p) =>
            p.id === msg.id ? { ...p, ready: !p.ready } : p,
          ),
        });
      } else if (msg.kind === "input" && room.match) {
        this.inputs[msg.id] = msg.value;
        this.inputAt[msg.id] = performance.now();
      } else if (msg.kind === "away") {
        this.inputs[msg.id] = idle;
      } else if (msg.kind === "leave") {
        this.inputs[msg.id] = idle;
        const match =
          room.match && !room.match.finished
            ? {
                ...room.match,
                pilots: room.match.pilots.map((p) =>
                  p.id === msg.id ? { ...p, withdrawn: true } : p,
                ),
              }
            : room.match;
        this.publish({
          ...room,
          match,
          seats: room.seats.filter((p) => p.id !== msg.id),
        });
      }
    } else if (
      msg.kind === "state" &&
      msg.room.code === this.code &&
      msg.room.seats.some((p) => p.id === this.id)
    ) {
      this.lastSeen = performance.now();
      const previous = room?.match;
      const next =
        previous?.finished && msg.room.match?.id === previous.id
          ? { ...msg.room, match: previous }
          : msg.room;
      this.update({ room: next, waiting: false, error: "" });
    } else if (msg.kind === "closed") this.fail("The host closed the room.");
    else if (msg.kind === "reject" && msg.id === this.id) this.fail(msg.reason);
  }
  private tick() {
    const room = this.view.room,
      now = performance.now();
    if (!room || room.host !== this.id) {
      if (now - this.lastSeen > (this.view.waiting ? 3500 : 12000))
        this.fail(
          this.view.waiting
            ? "Room not found. Check the code and keep the host tab open in this browser."
            : "Connection to the host was lost.",
        );
      return;
    }
    if (!room.match || room.match.finished) {
      if (now - this.lastSeen >= 1000) {
        this.send({ kind: "state", room });
        this.lastSeen = now;
      }
      return;
    }
    // Fixed-size physics steps also catch up when the host tab is throttled.
    let match = room.match;
    for (const id of Object.keys(this.inputs))
      if (id !== this.id && now - this.inputAt[id] > 1200)
        this.inputs[id] = idle;
    let elapsed = Math.min(
      (now - this.tickAt) / 1000,
      roundSeconds - match.time,
    );
    this.tickAt = now;
    while (elapsed > 0.000001) {
      const dt = Math.min(elapsed, 1 / 30);
      match = stepRound(match, room.location, this.inputs, dt);
      if (match.finished) break;
      elapsed -= dt;
    }
    if (roundSeconds - match.time < 0.000001)
      match = { ...match, time: roundSeconds };
    this.publish({ ...room, match });
  }
  fill() {
    const room = this.view.room;
    if (!room || room.host !== this.id || room.match) return;
    const seats = [...room.seats];
    for (const name of botNames) {
      if (seats.length === capacity) break;
      if (!seats.some((p) => p.id === "bot-" + name))
        seats.push({
          id: "bot-" + name,
          name: availableName(name, seats),
          bot: true,
          ready: true,
        });
    }
    this.publish({ ...room, seats });
  }
  removeBots() {
    const room = this.view.room;
    if (room && room.host === this.id && !room.match)
      this.publish({ ...room, seats: room.seats.filter((p) => !p.bot) });
  }
  ready() {
    const msg = { kind: "ready", id: this.id } as const;
    if (this.view.room?.host === this.id) this.receive(msg);
    else this.send(msg);
  }
  start() {
    const room = this.view.room;
    if (
      !room ||
      room.host !== this.id ||
      room.match ||
      room.seats.length < 2 ||
      !room.seats.every((p) => p.ready)
    )
      return;
    this.tickAt = performance.now();
    this.publish({ ...room, match: startRound(room.seats) });
  }
  lobby() {
    const room = this.view.room;
    if (!room || room.host !== this.id || !room.match || !room.match.finished)
      return;
    this.publish({
      ...room,
      match: null,
      seats: room.seats.map((p) => ({ ...p, ready: p.bot })),
    });
  }
  input(value: FlightInput) {
    if (this.id === this.view.room?.host) this.inputs[this.id] = value;
    else this.send({ kind: "input", id: this.id, value });
  }
  pageHide = () => {
    const room = this.view.room;
    if (room && room.host !== this.id && room.match && !room.match.finished)
      this.send({ kind: "away", id: this.id });
    else this.leave();
  };
  leave = () => {
    const room = this.view.room;
    if (this.channel && (room || this.view.waiting))
      this.send(
        room?.host === this.id
          ? { kind: "closed" }
          : { kind: "leave", id: this.id },
      );
    this.disconnect();
  };
  private disconnect() {
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
    this.channel?.close();
    this.channel = null;
  }
}
