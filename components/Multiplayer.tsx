"use client";
import { frameSample, useSectionVisit } from "./useSectionVisit";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  LogOut,
  Users,
} from "lucide-react";
import { areaName, cities, type Location } from "../game/catalog";
import {
  anchor,
  capacity,
  cutSeconds,
  pilotColors,
  roundSeconds,
  type SkyMatch,
} from "../game/freeForAll";
import { myPilot } from "../lib/pilot-actions";
import { WalletButton } from "./CoinFeedback";
import { Modal } from "./Modal";
import { CoinAward, EarnCoins, type Wallet } from "./PilotAccount";
import { audio, type LobbySound } from "../game/audio";
import { OnlineRoom } from "../game/onlineRoom";
import { useGameLeaveWarning } from "./useGameLeaveWarning";
import { fly, windAt, type Flyer } from "../game/rules";
import { FlightControls, type Control } from "../game/input";
import { kite, pilot } from "../game/art";
import { scaleCanvas } from "./Canvas";

function Sky({ client }: { client: OnlineRoom }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!;
    let view = scaleCanvas(el);
    let frame = 0;
    let last: SkyMatch | null = null;
    let received = 0,
      elapsed = 0,
      lastFrame = 0;
    const sample = frameSample("multi");
    const poses = new Map<string, { kite: Flyer; dx: number; dy: number }>();
    function draw(now: number) {
      frame = requestAnimationFrame(draw);
      const room = client.snapshot().room;
      const match = room?.match;
      if (!match || !room) return;
      if (!match.finished) sample.tick(now);
      if (match !== last) {
        const continuous =
          last?.id === match.id &&
          now - lastFrame < 500 &&
          now - received < 600;
        for (const p of match.pilots) {
          const old = continuous ? poses.get(p.id) : undefined;
          poses.set(p.id, {
            kite: p.kite,
            dx: old ? old.kite.x + old.dx - p.kite.x : 0,
            dy: old ? old.kite.y + old.dy - p.kite.y : 0,
          });
        }
        last = match;
        received = now;
        elapsed = 0;
      }
      // Predict only motion briefly between snapshots. The server decides all cuts and results.
      const ahead = Math.min((now - received) / 1000, 0.4);
      const dt = Math.min(ahead - elapsed, 0.05);
      const time = match.time + ahead;
      const wind = windAt(room.location, time);
      const decay = Math.exp(-Math.min((now - lastFrame) / 1000, 0.1) * 16);
      elapsed = ahead;
      lastFrame = now;
      const { w, h, c } = view;
      c.clearRect(0, 0, w, h);
      for (const p of match.pilots) {
        if (p.withdrawn) continue;
        const color = pilotColors[p.slot],
          a = anchor(p.slot, match.pilots.length);
        const ax = a.x * w,
          ay = a.y * h;
        pilot(
          c,
          ax,
          ay,
          Math.min(1, w / 850),
          p.bot,
          time,
          p.outfit ?? "kurta",
        );
        if (p.eliminated) continue;
        const mine = p.id === client.id;
        const pose = poses.get(p.id)!;
        const input = mine ? client.currentInput() : room.inputs?.[p.id];
        if (dt > 0)
          pose.kite = fly(
            pose.kite,
            input?.steer ?? 0,
            input?.line ?? 0,
            wind,
            dt,
            time,
            p.slot,
          );
        pose.dx *= decay;
        pose.dy *= decay;
        const x = (pose.kite.x + pose.dx) * w,
          y = (pose.kite.y + pose.dy) * h;
        c.beginPath();
        c.moveTo(ax, ay);
        c.lineTo(x, y);
        c.strokeStyle = "#18343a";
        c.lineWidth = mine ? 4 : 3;
        c.stroke();
        c.strokeStyle = color;
        c.lineWidth = mine ? 2.5 : 1.5;
        c.stroke();
        kite(
          c,
          x,
          y,
          Math.max(15, Math.min(31, w * 0.041)),
          pose.kite.vx * 0.7,
          [color, "#fff1cc", color],
          time,
        );
        c.font = "600 14px Barlow, sans-serif";
        c.textAlign = "center";
        const label = mine ? "You" : p.name;
        const width = c.measureText(label).width + 12,
          cx = Math.max(width / 2, Math.min(w - width / 2, x)),
          top = y - 43 - (p.slot % 2) * 13;
        c.fillStyle = "#1c3037";
        c.fillRect(cx - width / 2, top, width, 19);
        c.fillStyle = mine ? "#ffd06b" : "#fff5d8";
        c.fillText(label, cx, top + 14);
      }
    }
    frame = requestAnimationFrame(draw);
    const observer = new ResizeObserver(() => {
      view = scaleCanvas(el);
    });
    observer.observe(el);
    return () => {
      sample.close();
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [client]);
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label="Multiplayer rooftop arena"
      className="multi-canvas"
    />
  );
}

const actions = [
  ["left", "Steer left", ArrowLeft],
  ["right", "Steer right", ArrowRight],
  ["pull", "Pull in", ArrowUp],
  ["release", "Let out", ArrowDown],
] as const;
export function PilotControls({
  client,
  blocked,
}: {
  client: OnlineRoom;
  blocked: boolean;
}) {
  const [controls] = useState(
    () => new FlightControls((value) => client.input(value)),
  );
  useEffect(() => {
    if (blocked) {
      controls.clear();
      return;
    }
    return controls.listen();
  }, [controls, blocked]);
  function press(e: React.PointerEvent<HTMLButtonElement>, action: Control) {
    if (blocked) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    controls.press(e.pointerId, action);
  }
  return (
    <div className="multi-pads">
      {actions.map(([action, label, Icon]) => (
        <button
          type="button"
          className="outline"
          key={action}
          aria-label={label}
          disabled={blocked}
          onPointerDown={(e) => press(e, action)}
          onLostPointerCapture={(e) => controls.release(e.pointerId)}
          onPointerUp={(e) => controls.release(e.pointerId)}
          onPointerCancel={(e) => controls.release(e.pointerId)}
        >
          <Icon />
          {label}
        </button>
      ))}
    </div>
  );
}

function MatchCountdown({ deadline }: { deadline: number }) {
  const remaining = () =>
    Math.min(10, Math.max(0, Math.ceil((deadline - performance.now()) / 1000)));
  const [seconds, setSeconds] = useState(remaining);
  const lastSound = useRef<number | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function update() {
      clearTimeout(timer);
      const ms = deadline - performance.now();
      const next = Math.min(10, Math.max(0, Math.ceil(ms / 1000)));
      setSeconds(next);
      if (next > 0 && lastSound.current !== next) {
        audio.cue("tick");
        lastSound.current = next;
      }
      if (next > 0) timer = setTimeout(update, ms - (next - 1) * 1000 + 1);
    }
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [deadline]);
  return (
    <div className="multi-countdown" role="timer" aria-label="Match countdown">
      <span>Match starts in</span>
      <strong key={seconds}>{seconds || "Go!"}</strong>
    </div>
  );
}

export function Multiplayer({
  coins,
  welcome,
  location,
  onExit,
  onPaid,
}: {
  coins: number | null;
  welcome: boolean;
  onPaid: (pilot: Wallet) => void;
  location: Location;
  onExit: () => void;
}) {
  const [client] = useState(() => new OnlineRoom());
  const { room, waiting, error } = useSyncExternalStore(
    client.subscribe,
    client.snapshot,
    client.snapshot,
  );
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [earnOpen, setEarnOpen] = useState(false);
  const match = room?.match;
  const done = !!match?.finished;
  useGameLeaveWarning(!!room);
  const membership = useRef<{
    id: string;
    joins: number;
    seatCount: number;
    readyRevision: number;
    startsAt: number | null;
  } | null>(null);
  const joins = room?.joins ?? 0,
    startsAt = room?.startsAt ?? null;
  const myId = room ? client.id : "";
  const matchId = match?.id;
  const readyChanges = room?.readyChanges;
  const seatCount = room?.seats.length ?? 0;
  useEffect(() => {
    const previous = membership.current;
    if (previous && myId && previous.id === myId) {
      const arrivals = joins - previous.joins;
      // A replacement can join before the next poll and leave the seat count unchanged.
      const departures = previous.seatCount + arrivals - seatCount;
      const sounds: LobbySound[] = [];
      for (let i = 0; i < Math.min(departures, capacity - 1); i++)
        sounds.push("leave");
      for (let i = 0; i < Math.min(arrivals, capacity - 1); i++)
        sounds.push("join");
      for (const change of readyChanges ?? []) {
        if (change.revision > previous.readyRevision)
          sounds.push(change.ready ? "ready" : "unready");
      }
      if (sounds.length) void audio.lobbySounds(sounds);
      if (previous.startsAt && matchId && !startsAt) audio.cue("launch");
    }
    membership.current = myId
      ? {
          id: myId,
          joins,
          seatCount,
          startsAt,
          readyRevision: readyChanges?.at(-1)?.revision ?? 0,
        }
      : null;
  }, [myId, joins, seatCount, startsAt, matchId, readyChanges]);
  const ownSeat = match?.pilots.find((p) => p.id === client.id);
  const [receipt, setReceipt] = useState<{ id: string; amount: number } | null>(
      null,
    ),
    [failure, setFailure] = useState(false),
    [retry, setRetry] = useState(0);
  const finalMatch = done && room?.paid ? match : null;
  const award = room?.awards?.[client.id];
  const sounded = useRef("");
  useEffect(() => {
    if (!finalMatch || sounded.current === finalMatch.id) return;
    sounded.current = finalMatch.id;
    audio.cue(
      finalMatch.winner === client.id
        ? "win"
        : finalMatch.winner
          ? "loss"
          : "draw",
    );
  }, [finalMatch, client.id]);
  useEffect(() => {
    if (!finalMatch || award === undefined || finalMatch.id === receipt?.id)
      return;
    const amount = award,
      id = finalMatch.id;
    let live = true;
    async function settle() {
      try {
        const pilot = await myPilot();
        if (live) {
          onPaid(pilot);
          if (amount > 0) audio.coinSound();
          setReceipt({ id, amount });
          setFailure(false);
        }
      } catch {
        if (live) setFailure(true);
      }
    }
    void settle();
    return () => {
      live = false;
    };
  }, [finalMatch, award, onPaid, retry, receipt?.id]);
  const host = room?.host === client.id;
  const me = room?.seats.find((p) => p.id === client.id);
  const current = ownSeat;
  const crossing =
    match &&
    current &&
    match.pilots
      .map((target) => ({
        target,
        seconds: match.progress[current.slot + "-" + target.slot] ?? 0,
      }))
      .sort((a, b) => b.seconds - a.seconds)[0];
  const ranks = match
    ? [...match.pilots].sort(
        (a, b) =>
          Number(!!a.withdrawn) - Number(!!b.withdrawn) ||
          Number(!!a.eliminated) - Number(!!b.eliminated) ||
          b.eliminated - a.eliminated ||
          b.score - a.score ||
          a.slot - b.slot,
      )
    : [];
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (confirm) dialog.current?.showModal();
  }, [confirm]);
  useEffect(() => {
    client.resume();
    return client.disconnect;
  }, [client]);
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.repeat || confirm || earnOpen) return;
      e.preventDefault();
      if (room || waiting) setConfirm(true);
      else onExit();
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [confirm, earnOpen, room, waiting, onExit]);
  const venue = room?.location ?? location;
  const feedback = match?.events[0];
  function eventText(event: NonNullable<typeof feedback>) {
    const who = (id: string) => match?.pilots.find((p) => p.id === id)?.name;
    return event.cutter
      ? who(event.cutter) + " cut " + who(event.target) + " · +1"
      : who(event.target) + " snapped their line · No point";
  }
  const [leaveError, setLeaveError] = useState("");
  const inFlight = !!match && !done;
  useSectionVisit(
    earnOpen
      ? "earnCoins"
      : confirm
        ? "leave"
        : !room
          ? "multi-entry"
          : done
            ? "multi-results"
            : match
              ? "multi-flight"
              : startsAt
                ? "multi-countdown"
                : "multi-lobby",
    venue,
  );
  const lobby = room && !match && !startsAt ? room : null;
  return (
    <main
      className={"multi-screen" + (inFlight || startsAt ? " multi-flying" : "")}
      style={
        { "--roof": 'url("/' + venue.city + '-sunset.webp")' } as CSSProperties
      }
    >
      <header className="multi-header">
        <button
          className="back-key"
          onClick={() => (room || waiting ? setConfirm(true) : onExit())}
        >
          {inFlight ? <LogOut /> : <ArrowLeft />}
          {inFlight ? "Exit flight" : "Choose your flight"}
        </button>
        {!lobby && (
          <span>
            {cities[venue.city].name} · {areaName(venue)}
          </span>
        )}
        <WalletButton
          coins={coins}
          welcome={welcome}
          onEarnCoins={() => setEarnOpen(true)}
        />
      </header>
      {earnOpen && (
        <Modal title="How to earn more coins" close={() => setEarnOpen(false)}>
          <EarnCoins />
        </Modal>
      )}
      {error && (
        <p className="multi-error" role="alert">
          {error}
        </p>
      )}
      {!room && (
        <section className="multi-panel" aria-label="Multiplayer">
          <h1>Multiplayer</h1>
          <p>
            Create a room for two to five pilots, or enter a room code to join
            from your device.
          </p>
          <button
            disabled={waiting}
            className="gold-button"
            onClick={() => client.create(location)}
          >
            Create room <ArrowRight />
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              client.join(code);
            }}
          >
            <label>
              Join by code
              <input
                required
                maxLength={6}
                minLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
            </label>
            <button disabled={waiting} className="outline">
              {waiting ? "Finding room…" : "Join room"}
            </button>
          </form>
        </section>
      )}
      {startsAt !== null && (
        <MatchCountdown key={startsAt} deadline={client.countdownDeadline} />
      )}
      {lobby && (
        <section className="multi-panel">
          <div className="overline">
            <Users /> {lobby.seats.length} / {capacity} pilots
          </div>
          <h1>Room lobby</h1>
          <p>
            Room code <strong className="room-token">{lobby.code}</strong>
          </p>
          <section
            className="room-rooftop"
            aria-labelledby="room-rooftop-title"
          >
            <h2 id="room-rooftop-title">Host’s rooftop</h2>
            <dl>
              <div>
                <dt>City</dt>
                <dd>
                  {cities[lobby.location.city].name},{" "}
                  {cities[lobby.location.city].region}
                </dd>
              </div>
              <div>
                <dt>Area</dt>
                <dd>{areaName(lobby.location)}</dd>
              </div>
            </dl>
          </section>
          <ol className="multi-list" aria-label="Room pilots">
            {lobby.seats.map((p, i) => (
              <li key={p.id}>
                <i style={{ background: pilotColors[i] }} />
                <span>
                  {p.name}
                  {p.id === client.id ? " (you)" : ""}
                  <small>{p.id === lobby.host ? "Host" : "Pilot"}</small>
                </span>
                <b>{p.ready ? "Ready" : "Not ready"}</b>
              </li>
            ))}
          </ol>
          <div className="actions">
            <button className="outline" onClick={() => client.ready()}>
              {me?.ready ? "Undo ready" : "Mark ready"}
            </button>
            {host && (
              <button
                className="gold-button"
                disabled={
                  lobby.seats.length < 2 || !lobby.seats.every((p) => p.ready)
                }
                onClick={() => client.start()}
              >
                Start match <ArrowRight />
              </button>
            )}
          </div>
          <p>
            {host
              ? "Everyone must mark ready. Last kite flying wins. Cuts pay increasing coins at match end. Both finalists earn a bonus."
              : "The host starts the match when everyone is ready."}
          </p>
        </section>
      )}
      {inFlight && match && current && (
        <section className="multi-flight" aria-label="Multiplayer">
          <Sky client={client} />
          <div className="multi-board">
            <strong>{Math.ceil(roundSeconds - match.time)}s</strong>
            <ol aria-label="Live scores">
              {ranks.map((p) => (
                <li key={p.id}>
                  <i style={{ background: pilotColors[p.slot] }} />
                  {p.id === client.id ? "You" : p.name}
                  {p.withdrawn ? " (left)" : ""} <b>{p.score}</b>
                </li>
              ))}
            </ol>
          </div>
          <div className="multi-hud">
            <div>
              {current.eliminated
                ? "Kite eliminated · Spectating"
                : "Tension " +
                  Math.round(current.kite.tension * 100) +
                  "% · Target 47–75%"}
            </div>
            <p role="status">
              {feedback && match.time - feedback.time < 4
                ? eventText(feedback)
                : crossing && crossing.seconds > 0
                  ? "Crossing " +
                    crossing.target.name +
                    " · " +
                    Math.floor((100 * crossing.seconds) / cutSeconds) +
                    "%"
                  : "Cross another pilot’s string and hold tension to cut."}
            </p>
            <PilotControls
              client={client}
              blocked={confirm || earnOpen || !!current.eliminated}
            />
          </div>
        </section>
      )}
      {done && match && (
        <section className="multi-panel">
          <div className="overline">Full time · {room?.code}</div>
          <h1>Match results</h1>
          <p>
            {match.winner
              ? match.pilots.find((p) => p.id === match.winner)?.name + " wins"
              : "Time expired · Tied leaders"}
          </p>
          {receipt?.id === match.id ? (
            <CoinAward amount={receipt.amount} />
          ) : failure ? (
            <button className="outline" onClick={() => setRetry((n) => n + 1)}>
              Retry coin settlement
            </button>
          ) : (
            <p role="status">Settling coins…</p>
          )}
          <ol className="multi-list" aria-label="Final standings">
            {ranks.map((p, i) => (
              <li key={p.id}>
                <i style={{ background: pilotColors[p.slot] }} />
                <span>
                  {p.withdrawn ? "Left" : i + 1} · {p.name}
                  {p.id === client.id ? " (you)" : ""}
                  <small>
                    {p.finalist ? "Finalist · " : ""}
                    {room?.awards?.[p.id] === undefined
                      ? "Settling…"
                      : room.awards[p.id] + " coins"}
                  </small>
                </span>
                <b>{p.score}</b>
              </li>
            ))}
          </ol>
          {match.events.length > 0 && (
            <details>
              <summary>Cuts and snaps</summary>
              <ul>
                {match.events.map((e, i) => (
                  <li key={i}>{eventText(e)}</li>
                ))}
              </ul>
            </details>
          )}
          {host ? (
            <button className="gold-button" onClick={() => client.lobby()}>
              Back to lobby
            </button>
          ) : (
            <p>Waiting for the host to return to the lobby.</p>
          )}
        </section>
      )}
      {confirm && (
        <dialog
          ref={dialog}
          aria-labelledby="multi-leave"
          onCancel={(e) => {
            e.preventDefault();
            setConfirm(false);
          }}
        >
          <div className="modal-inner">
            <h2 id="multi-leave">
              {inFlight ? "Leave this flight?" : "Leave this room?"}
            </h2>
            <p>
              {host
                ? "Another pilot takes over as host if anyone remains."
                : room
                  ? "The other pilots can continue without you."
                  : "Cancel joining this room."}
            </p>
            {leaveError && <p role="alert">{leaveError}</p>}
            <div className="actions">
              <button
                className="primary"
                autoFocus
                onClick={() => setConfirm(false)}
              >
                Stay
              </button>
              <button
                className="outline"
                onClick={async () => {
                  try {
                    await client.leave();
                    onExit();
                  } catch {
                    setLeaveError("Could not leave the room. Try again.");
                  }
                }}
              >
                {inFlight ? "Leave flight" : "Leave room"}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </main>
  );
}
