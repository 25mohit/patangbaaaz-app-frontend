import type { Location } from "./catalog";
import type { Seat, SkyMatch } from "./freeForAll";
import type { FlightInput } from "./rules";

type Room = {
  code: string;
  location: Location;
  host: string;
  startsAt: number | null;
  joins: number;
  readyChanges?: { revision: number; ready: boolean }[];
  seats: Seat[];
  match: SkyMatch | null;
  inputs?: Record<string, FlightInput>;
  paid: boolean;
  awards: Record<string, number> | null;
};
type View = { room: Room | null; waiting: boolean; error: string };
type Reply = { room: Room | null; id: string; serverNow: number };
type Command = {
  action: string;
  code?: string;
  location?: Location;
  ready?: boolean;
  input?: FlightInput;
};

async function send(command: Command): Promise<Reply> {
  const response = await fetch("/api/auth/pilot/room", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: command.action === "sync" ? AbortSignal.timeout(5000) : undefined,
  });
  const data = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(data.message || "Room request failed."), {
      status: response.status,
    });
  return data;
}

export class OnlineRoom {
  id = "";
  countdownDeadline = 0;
  private view: View = { room: null, waiting: false, error: "" };
  private listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private epoch = 0;
  private syncing = false;
  private lastSync = 0;
  private queue: Promise<void> = Promise.resolve();
  private controls: FlightInput = { steer: 0, line: 0 };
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
  private command(command: Command) {
    const epoch = this.epoch;
    const syncing = command.action === "sync";
    if (syncing && this.syncing) return this.queue;
    if (syncing) this.syncing = true;
    clearTimeout(this.timer);
    this.queue = this.queue.then(async () => {
      if (epoch !== this.epoch) return;
      clearTimeout(this.timer);
      const started = performance.now();
      const sentInput = this.controls;
      if (syncing) this.lastSync = started;
      let failed = false;
      try {
        const data = await send(
          syncing ? { ...command, input: sentInput } : command,
        );
        if (epoch !== this.epoch) return;
        if (
          data.room?.startsAt &&
          data.room.startsAt !== this.view.room?.startsAt
        ) {
          const received = performance.now();
          this.countdownDeadline =
            received +
            data.room.startsAt -
            data.serverNow -
            (received - started) / 2;
        }
        const previous = this.view.room?.match;
        if (
          data.room?.paid &&
          previous?.finished &&
          previous.id === data.room.match?.id
        )
          data.room.match = previous;
        this.id = data.id;
        this.update({ room: data.room, waiting: false, error: "" });
      } catch (error) {
        if (epoch !== this.epoch) return;
        failed = true;
        const status = (error as { status?: number }).status;
        this.update({
          room: status === 401 || status === 404 ? null : this.view.room,
          waiting: false,
          error: error instanceof Error ? error.message : "Room unavailable.",
        });
      }
      if (syncing && epoch === this.epoch) this.syncing = false;
      if (epoch === this.epoch && this.view.room) {
        const room = this.view.room;
        const live = room.match && !room.match.finished;
        const interval = failed
          ? 500
          : live
            ? sentInput !== this.controls
              ? 40
              : 120
            : room.startsAt ||
                room.seats.find((seat) => seat.id === this.id)?.ready
              ? 250
              : 850;
        const delay =
          failed || !live
            ? interval
            : Math.max(0, interval - (performance.now() - started));
        this.timer = setTimeout(
          () => this.command({ action: "sync", code: room.code }),
          delay,
        );
      }
    });
    return this.queue;
  }
  resume() {
    this.update({ ...this.view, waiting: true });
    void this.command({ action: "resume" });
  }
  create(location: Location) {
    this.update({ ...this.view, waiting: true });
    void this.command({ action: "create", location });
  }
  join(code: string) {
    this.update({ ...this.view, waiting: true });
    void this.command({ action: "join", code: code.trim().toUpperCase() });
  }
  currentInput = () => this.controls;
  input(value: FlightInput) {
    if (
      value.steer === this.controls.steer &&
      value.line === this.controls.line
    )
      return;
    this.controls = value;
    const room = this.view.room;
    if (this.syncing || !room?.match || room.match.finished) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(
      () => this.command({ action: "sync", code: room.code }),
      Math.max(0, 40 - (performance.now() - this.lastSync)),
    );
  }
  ready() {
    const room = this.view.room;
    if (room)
      void this.command({
        action: "ready",
        code: room.code,
        ready: !room.seats.find((s) => s.id === this.id)?.ready,
      });
  }
  start() {
    if (this.view.room)
      void this.command({ action: "start", code: this.view.room.code });
  }
  lobby() {
    if (this.view.room)
      void this.command({ action: "lobby", code: this.view.room.code });
  }
  async leave() {
    await this.queue;
    const code = this.view.room?.code;
    this.disconnect();
    if (code) {
      try {
        await send({ action: "leave", code });
      } catch (error) {
        const status = (error as { status?: number }).status;
        if (status !== 404 && status !== 401) {
          void this.command({ action: "sync", code });
          throw error;
        }
      }
    }
    this.update({ room: null, waiting: false, error: "" });
  }
  disconnect = () => {
    this.epoch++;
    this.syncing = false;
    clearTimeout(this.timer);
    this.controls = { steer: 0, line: 0 };
  };
}
