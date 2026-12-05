"use client";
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
import { areaName, cities, type Location, type Outfit } from "../game/catalog";
import {
  anchor,
  capacity,
  cutSeconds,
  multiplayerClaim,
  pilotColors,
  roundSeconds,
  type SkyMatch,
} from "../game/freeForAll";
import { matchCoins } from "../game/rewards";
import { beginRound, settleRound } from "../lib/pilot-actions";
import { CoinAward, type Wallet } from "./PilotAccount";
import { audio } from "../game/audio";
import { PreviewRoom } from "../game/previewRoom";
import { FlightControls, type Control } from "../game/input";
import { kite, pilot } from "../game/art";
import { scaleCanvas } from "./Canvas";

function Sky({ match, id }: { match: SkyMatch; id: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(match);
  useEffect(() => {
    latest.current = match;
  }, [match]);
  useEffect(() => {
    const el = ref.current!;
    let view = scaleCanvas(el);
    let last: SkyMatch | null = null;
    let frame = 0;
    function draw() {
      frame = requestAnimationFrame(draw);
      const match = latest.current;
      if (last === match) return;
      last = match;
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
          match.time,
          p.outfit ?? "kurta",
        );
        if (p.eliminated) continue;
        const x = p.kite.x * w,
          y = p.kite.y * h,
          mine = p.id === id;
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
          p.kite.vx * 0.7,
          [color, "#fff1cc", color],
          match.time,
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
    draw();
    const observer = new ResizeObserver(() => {
      view = scaleCanvas(el);
      last = null;
    });
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [id]);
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
function PilotControls({
  client,
  blocked,
}: {
  client: PreviewRoom;
  blocked: boolean;
}) {
  const [controls] = useState(() => new FlightControls());
  useEffect(() => {
    if (blocked) return;
    const stop = controls.listen();
    const timer = setInterval(() => client.input(controls.read()), 50);
    const neutral = () => {
      controls.clear();
      client.input(controls.read());
    };
    window.addEventListener("blur", neutral);
    return () => {
      clearInterval(timer);
      stop();
      neutral();
      window.removeEventListener("blur", neutral);
    };
  }, [client, controls, blocked]);
  function press(e: React.PointerEvent<HTMLButtonElement>, action: Control) {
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

export function MultiplayerPreview({
  location,
  outfit,
  onExit,
  onPaid,
}: {
  onPaid: (pilot: Wallet) => void;
  location: Location;
  outfit: Outfit;
  onExit: () => void;
}) {
  const [client] = useState(() => new PreviewRoom());
  const { room, waiting, error } = useSyncExternalStore(
    client.subscribe,
    client.snapshot,
    client.snapshot,
  );
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState(false);
  const match = room?.match;
  const done = !!match?.finished;
  const ownSeat = match?.pilots.find((p) => p.id === client.id);
  const roundId = match && ownSeat ? match.id + "-" + ownSeat.slot : undefined;
  const [receipt, setReceipt] = useState<{ id: string; amount: number } | null>(
      null,
    ),
    [failure, setFailure] = useState(false),
    [retry, setRetry] = useState(0);
  const permit = useRef<Promise<void> | null>(null);
  useEffect(() => {
    if (!roundId) return;
    permit.current = beginRound(roundId, "multi");
    void permit.current.catch(() => {});
  }, [roundId]);
  const finalMatch = done ? match : null;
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
    if (!finalMatch || finalMatch.id === receipt?.id) return;
    let live = true;
    async function settle() {
      try {
        const claim = multiplayerClaim(finalMatch!, client.id);
        await permit.current?.catch(() => beginRound(claim.id, "multi"));
        const result = await settleRound(claim);
        if (live) {
          onPaid(result.pilot);
          if (result.amount > 0) audio.coinSound();
          setReceipt({ id: finalMatch!.id, amount: result.amount });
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
  }, [finalMatch, client, onPaid, retry, receipt?.id]);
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
    window.addEventListener("pagehide", client.pageHide);
    return () => {
      window.removeEventListener("pagehide", client.pageHide);
      client.leave();
    };
  }, [client]);
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.repeat || confirm) return;
      e.preventDefault();
      if (room || waiting) setConfirm(true);
      else onExit();
    }
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [confirm, room, waiting, onExit]);
  const venue = room?.location ?? location;
  const feedback = match?.events[0];
  function eventText(event: NonNullable<typeof feedback>) {
    const who = (id: string) => match?.pilots.find((p) => p.id === id)?.name;
    return event.cutter
      ? who(event.cutter) + " cut " + who(event.target) + " · +1"
      : who(event.target) + " snapped their line · No point";
  }
  const pilotName = name.trim() || "Guest pilot";
  const inFlight = !!match && !done;
  return (
    <main
      className={"multi-screen" + (inFlight ? " multi-flying" : "")}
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
        <span>
          {cities[venue.city].name} · {areaName(venue)}
        </span>
      </header>
      {!room && (
        <section className="multi-panel" aria-label="Multiplayer preview">
          <h1>Multiplayer preview</h1>
          <p>
            Fly with 2–5 pilots. Join from another tab in this browser, or fill
            empty seats with simulated pilots.
          </p>
          <label>
            Pilot name
            <input
              maxLength={16}
              value={name}
              placeholder="Your name"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button
            disabled={waiting}
            className="gold-button"
            onClick={() =>
              client.create(name.trim() || "Host pilot", location, outfit)
            }
          >
            Create room <ArrowRight />
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              client.join(code, pilotName, outfit);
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
          {error && <p role="alert">{error}</p>}
        </section>
      )}
      {room && !match && (
        <section className="multi-panel">
          <div className="overline">
            <Users /> {room.seats.length} / {capacity} pilots
          </div>
          <h1>Room lobby</h1>
          <p>
            Room code <strong className="room-token">{room.code}</strong>
          </p>
          <ol className="multi-list" aria-label="Room pilots">
            {room.seats.map((p, i) => (
              <li key={p.id}>
                <i style={{ background: pilotColors[i] }} />
                <span>
                  {p.name}
                  {p.id === client.id ? " (you)" : ""}
                  <small>
                    {p.bot
                      ? "Simulated pilot"
                      : p.id === room.host
                        ? "Host"
                        : "Pilot"}
                  </small>
                </span>
                <b>{p.ready ? "Ready" : "Not ready"}</b>
              </li>
            ))}
          </ol>
          {host && room.seats.length < capacity && (
            <button className="outline" onClick={() => client.fill()}>
              Fill empty seats with simulated pilots
            </button>
          )}
          {host && room.seats.some((p) => p.bot) && (
            <button className="outline" onClick={() => client.removeBots()}>
              Remove simulated pilots
            </button>
          )}
          <div className="actions">
            <button className="outline" onClick={() => client.ready()}>
              {me?.ready ? "Undo ready" : "Mark ready"}
            </button>
            {host && (
              <button
                className="gold-button"
                disabled={
                  room.seats.length < 2 || !room.seats.every((p) => p.ready)
                }
                onClick={() => client.start()}
              >
                Start preview <ArrowRight />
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
        <section className="multi-flight" aria-label="Multiplayer preview">
          <Sky match={match} id={client.id} />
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
              blocked={confirm || !!current.eliminated}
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
                    {p.bot ? "Simulated · " : ""}
                    {p.finalist ? "Finalist · " : ""}
                    {p.withdrawn
                      ? 0
                      : matchCoins(multiplayerClaim(match, p.id))}{" "}
                    coins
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
                ? "Leaving closes this room for every pilot."
                : room
                  ? "The other pilots can continue without you."
                  : "Cancel joining this room."}
            </p>
            <div className="actions">
              <button
                className="primary"
                autoFocus
                onClick={() => setConfirm(false)}
              >
                Stay
              </button>
              <button className="outline" onClick={onExit}>
                {inFlight ? "Leave flight" : "Leave room"}
              </button>
            </div>
          </div>
        </dialog>
      )}
    </main>
  );
}
