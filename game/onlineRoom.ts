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
type Reply = {
  room: Room | null;
  id: string;
  serverNow: number;
  revision?: number;
};
type Command = {
  action: string;
  stream?: boolean;
  code?: string;
  location?: Location;
  ready?: boolean;
  input?: FlightInput;
};

async function send(command: Command, signal?: AbortSignal) {
  const response = await fetch("/api/auth/pilot/room", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: signal ?? AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const retry =
      response.headers.get("retry-after") ??
      response.headers.get("x-retry-after");
    throw Object.assign(new Error(data.message || "Room request failed."), {
      status: response.status,
      retryMs:
        response.status === 429
          ? Math.max(1000, (Number(retry) || 10) * 1000)
          : 0,
    });
  }
  return response;
}

async function* roomFrames(response: Response) {
  const reader = response
    .body!.pipeThrough(new TextDecoderStream())
    .getReader();
  let pending = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      pending += value;
      const lines = pending.split("\n");
      pending = lines.pop()!;
      for (const line of lines) if (line) yield JSON.parse(line) as Reply;
    }
  } finally {
    reader.releaseLock();
  }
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
  private stream?: AbortController;
  private fallbackUntil = 0;
  private retryAt = 0;
  private revision = -1;
  private serverNow = 0;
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
  private apply(data: Reply, latency: number) {
    const revision = data.revision ?? 0;
    if (
      data.room &&
      this.view.room?.code === data.room.code &&
      (revision < this.revision ||
        (revision === this.revision && data.serverNow < this.serverNow))
    )
      return;
    this.revision = revision;
    this.serverNow = data.serverNow;
    if (data.room?.startsAt && data.room.startsAt !== this.view.room?.startsAt)
      this.countdownDeadline =
        performance.now() + data.room.startsAt - data.serverNow - latency;
    const previous = this.view.room?.match;
    if (
      data.room?.paid &&
      previous?.finished &&
      previous.id === data.room.match?.id
    )
      data.room.match = previous;
    this.id = data.id;
    this.update({ room: data.room, waiting: false, error: "" });
  }
  private schedule(delay: number) {
    clearTimeout(this.timer);
    const code = this.view.room?.code;
    if (code)
      this.timer = setTimeout(
        () => this.command({ action: "sync", code }),
        Math.max(delay, this.retryAt - performance.now()),
      );
  }
  private async follow(
    frames: AsyncGenerator<Reply>,
    controller: AbortController,
    epoch: number,
  ) {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => controller.abort(), 5000);
    };
    try {
      arm();
      for await (const frame of frames) {
        if (epoch !== this.epoch || this.stream !== controller) break;
        arm();
        this.apply(frame, 0);
      }
    } catch {
      if (this.stream === controller)
        this.fallbackUntil = performance.now() + 30_000;
    } finally {
      clearTimeout(timeout);
      controller.abort();
      if (this.stream === controller) {
        this.stream = undefined;
        this.schedule(50);
      }
    }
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
      if (started < this.retryAt) {
        if (syncing) this.syncing = false;
        if (this.view.waiting)
          this.update({
            ...this.view,
            waiting: false,
            error: "Please try again shortly.",
          });
        this.schedule(this.retryAt - started);
        return;
      }
      const input = this.controls;
      const subscribe =
        syncing && !this.stream && started >= this.fallbackUntil;
      const controller = subscribe ? new AbortController() : undefined;
      let handshake: ReturnType<typeof setTimeout> | undefined;
      let failed = false;
      try {
        if (controller) {
          this.stream = controller;
          handshake = setTimeout(() => controller.abort(), 4500);
        }
        if (syncing) this.lastSync = started;
        const response = await send(
          syncing ? { ...command, input, stream: subscribe } : command,
          controller?.signal,
        );
        if (epoch !== this.epoch) return;
        if (
          controller &&
          response.headers.get("content-type")?.includes("application/x-ndjson")
        ) {
          const frames = roomFrames(response);
          const first = await frames.next();
          if (first.done)
            throw new Error("Room stream ended before its first update.");
          if (epoch !== this.epoch) return;
          this.apply(first.value, (performance.now() - started) / 2);
          void this.follow(frames, controller, epoch);
        } else {
          const reply = (await response.json()) as Reply;
          if (epoch !== this.epoch) return;
          if (controller) {
            this.stream = undefined;
            this.fallbackUntil = performance.now() + 30_000;
          }
          this.apply(reply, (performance.now() - started) / 2);
        }
      } catch (error) {
        if (epoch !== this.epoch) return;
        failed = true;
        if (controller) {
          this.stream = undefined;
          controller.abort();
          this.fallbackUntil = performance.now() + 30_000;
        }
        const { status, retryMs } = error as {
          status?: number;
          retryMs?: number;
        };
        this.retryAt = performance.now() + (retryMs || 0);
        if (status === 401 || status === 404) {
          this.stream?.abort();
          this.stream = undefined;
        }
        this.update({
          room: status === 401 || status === 404 ? null : this.view.room,
          waiting: false,
          error: error instanceof Error ? error.message : "Room unavailable.",
        });
      } finally {
        clearTimeout(handshake);
        if (syncing && epoch === this.epoch) this.syncing = false;
      }
      const room = this.view.room;
      if (!room || epoch !== this.epoch) return;
      if (failed) this.schedule(500);
      else if (
        syncing &&
        input !== this.controls &&
        room.match &&
        !room.match.finished
      )
        this.schedule(40);
      else if (!this.stream)
        this.schedule(
          room.match?.finished ? 2000 : room.match || room.startsAt ? 180 : 650,
        );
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
    this.schedule(Math.max(0, 40 - (performance.now() - this.lastSync)));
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
        const { status, retryMs } = error as {
          status?: number;
          retryMs?: number;
        };
        if (status !== 404 && status !== 401) {
          this.retryAt = performance.now() + (retryMs || 0);
          this.schedule(0);
          throw error;
        }
      }
    }
    this.update({ room: null, waiting: false, error: "" });
  }
  disconnect = () => {
    this.epoch++;
    this.stream?.abort();
    this.stream = undefined;
    this.revision = -1;
    this.serverNow = 0;
    this.syncing = false;
    clearTimeout(this.timer);
    this.controls = { steer: 0, line: 0 };
  };
}
