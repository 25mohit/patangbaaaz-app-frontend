"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { GameInsights } from "./GameInsights";
import { RefreshCw } from "lucide-react";
import { request } from "./AdminAccess";
import { useOperations } from "./AdminShell";

type Day = { date: string; accounts: number; receipts: number; coins: number };
type Sample = {
  commands?: number;
  failed?: number;
  latency: number | null;
  at: string;
  data: number;
  storage: number;
  indexes: number;
};
type Collection = {
  name: string;
  documents: number;
  data: number;
  storage: number;
  indexes: number;
  indexCount: number;
};
type Summary = {
  capturedAt: string;
  database: {
    name: string;
    collections: number;
    data: number;
    storage: number;
    indexes: number;
  };
  users: number;
  sessions: number;
  wallets: number;
  balance: number;
  coins: number;
  modes: { mode: string; receipts: number; coins: number }[];
  rooms: { phase: string; rooms: number; seats: number }[];
  days: Day[];
  inventory: Collection[];
  activity: { at: string; event: string; detail: string }[];
  history: Sample[];
};
type Section = "Overview" | "Database";
const number = (value: number) => value.toLocaleString();
function bytes(value: number) {
  if (!value) return "0 B";
  const i = Math.min(4, Math.floor(Math.log(value) / Math.log(1024)));
  return (
    (value / 1024 ** i).toLocaleString(undefined, {
      maximumFractionDigits: 1,
    }) +
    " " +
    ["B", "KiB", "MiB", "GiB", "TiB"][i]
  );
}
const utc = (iso: string) => iso.slice(11, 19) + " UTC";
function Tile({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="ops-tile">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}
function DailyChart({ days }: { days: Day[] }) {
  const [metric, setMetric] = useState<"accounts" | "receipts" | "coins">(
      "receipts",
    ),
    [selected, setSelected] = useState("");
  const labels = {
    accounts: "Registrations",
    receipts: "Pilot receipts",
    coins: "Gameplay coins",
  };
  const max = Math.max(1, ...days.map((d) => d[metric]));
  const focus = days.find((d) => d.date === selected) ?? days[days.length - 1];
  return (
    <article className="ops-card">
      <div className="ops-card-head">
        <h2>Daily activity</h2>
        <select
          aria-label="Chart metric"
          value={metric}
          onChange={(e) => setMetric(e.target.value as typeof metric)}
        >
          {Object.entries(labels).map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <p className="ops-caption">
        {metric === "accounts"
          ? "Accounts by registration date"
          : "Settled pilot receipts by flight start date"}{" "}
        · UTC
      </p>
      <div className="ops-bar-chart">
        <div className="ops-scale">
          <span>{number(max)}</span>
          <span>0</span>
        </div>
        <div className="ops-bars">
          {days.map((d) => (
            <button
              key={d.date}
              aria-label={d.date + ", " + d[metric] + " " + labels[metric]}
              aria-pressed={d === focus}
              onFocus={() => setSelected(d.date)}
              onMouseEnter={() => setSelected(d.date)}
              onClick={() => setSelected(d.date)}
            >
              <i style={{ height: (d[metric] / max) * 100 + "%" }} />
            </button>
          ))}
        </div>
      </div>
      <div className="ops-axis">
        <span>{days[0]?.date}</span>
        <span>{days[days.length - 1]?.date}</span>
      </div>
      {focus && (
        <p className="ops-chart-value">
          {focus.date}{" "}
          <b>
            {number(focus[metric])} {labels[metric].toLowerCase()}
          </b>
        </p>
      )}
    </article>
  );
}
function MeasurementChart({
  rows,
  workload = false,
}: {
  rows: Sample[];
  workload?: boolean;
}) {
  const [metric, setMetric] = useState<
    "data" | "storage" | "indexes" | "commands" | "failed" | "latency"
  >(workload ? "commands" : "storage");
  const format = (v: number) =>
    workload
      ? metric === "latency"
        ? v.toFixed(1) + " ms"
        : number(v)
      : bytes(v);
  const windowEnd = rows.at(-1)?.at;
  rows = rows.filter((r) => typeof r[metric] === "number");
  const max = Math.max(1, ...rows.map((r) => r[metric]!)),
    last = rows.at(-1);
  const end = windowEnd ? Date.parse(windowEnd) : 0;
  const points = rows.map((r) => ({
    x: 5 + 590 * (1 - (end - Date.parse(r.at)) / 3600000),
    y: 95 - (85 * r[metric]!) / max,
    time: Date.parse(r.at),
  }));
  return (
    <article className="ops-card">
      <div className="ops-card-head">
        <h2>{workload ? "Database commands" : "Storage history"}</h2>
        <select
          aria-label={workload ? "Command metric" : "Storage metric"}
          value={metric}
          onChange={(e) => setMetric(e.target.value as typeof metric)}
        >
          {workload ? (
            <>
              <option value="commands">Commands</option>
              <option value="failed">Failed commands</option>
              <option value="latency">Mean latency</option>
            </>
          ) : (
            <>
              <option value="storage">Allocated data</option>
              <option value="data">Logical data</option>
              <option value="indexes">Index storage</option>
            </>
          )}
        </select>
      </div>
      <p className="ops-caption">
        {workload
          ? "Game API driver activity per sample · last hour"
          : "Last hour · one measurement per minute"}
      </p>
      {last ? (
        <>
          <svg
            className="ops-line"
            role="img"
            aria-label={`${rows.length} measurements, latest ${format(last[metric]!)}`}
            viewBox="0 0 600 105"
            preserveAspectRatio="none"
          >
            <path
              d="M0 95H600 M0 52H600 M0 10H600"
              stroke="#d6e1da"
              fill="none"
            />
            <path
              d={points
                .map(
                  (p, i) =>
                    (i && p.time - points[i - 1].time < 90_000 ? "L" : "M") +
                    p.x +
                    " " +
                    p.y,
                )
                .join(" ")}
              stroke="#33815e"
              strokeWidth="2"
              fill="none"
            />
            {points.map((p) => (
              <circle key={p.time} cx={p.x} cy={p.y} r="2" fill="#33815e">
                <title>{utc(new Date(p.time).toISOString())}</title>
              </circle>
            ))}
          </svg>
          <div className="ops-axis">
            <span>−60 min</span>
            <span>{utc(last.at)}</span>
          </div>
          <p className="ops-chart-value">
            {rows.length} samples <b>{format(last[metric]!)} latest</b>
          </p>
        </>
      ) : (
        <p className="ops-empty">Waiting for the first database measurement.</p>
      )}
    </article>
  );
}
function CollectionStatistics({ items }: { items: Collection[] }) {
  return (
    <details className="ops-card ops-collection-stats">
      <summary>Collection statistics</summary>
      <div className="ops-table-scroll">
        <table>
          <thead>
            <tr>
              <th>Collection</th>
              <th>Documents</th>
              <th>Logical data</th>
              <th>Allocated data</th>
              <th>Index storage</th>
              <th>Indexes</th>
            </tr>
          </thead>
          <tbody>
            {items.map((c) => (
              <tr key={c.name}>
                <td>{c.name}</td>
                <td>{number(c.documents)}</td>
                <td>{bytes(c.data)}</td>
                <td>{bytes(c.storage)}</td>
                <td>{bytes(c.indexes)}</td>
                <td>{c.indexCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!items.length && <p>No collections yet.</p>}
    </details>
  );
}

export default function OperationsPanel({ section }: { section: Section }) {
  const { expire } = useOperations();
  const [data, setData] = useState<Summary | null>(null),
    [days, setDays] = useState(7),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    active.current?.abort();
    const ctrl = new AbortController();
    active.current = ctrl;
    setBusy(true);
    try {
      const reply = await request<Summary>(
        "stats?days=" + days + "&scope=" + section.toLowerCase(),
        {
          signal: ctrl.signal,
        },
      );
      if (!ctrl.signal.aborted) {
        setData(reply);
        setError("");
      }
    } catch (e) {
      if (!ctrl.signal.aborted) {
        if ((e as { status?: number }).status === 401) expire();
        else setError((e as Error).message);
      }
    } finally {
      if (active.current === ctrl) {
        active.current = null;
        setBusy(false);
      }
    }
  }, [days, expire, section]);
  useEffect(() => {
    const initial = setTimeout(refresh, 0);
    return () => {
      clearTimeout(initial);
      active.current?.abort();
    };
  }, [refresh]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden && !active.current) void refresh();
    }, 30000);
    return () => clearInterval(timer);
  }, [refresh]);
  if (!data)
    return (
      <p className="ops-empty" role="status">
        {error || "Loading statistics…"}{" "}
        {error && (
          <button className="ops-link" onClick={refresh}>
            Retry
          </button>
        )}
      </p>
    );
  const seats = data.rooms.reduce((sum, r) => sum + r.seats, 0);
  return (
    <>
      {error && (
        <div role="alert" className="ops-error">
          {error} · Showing the last successful reading.
        </div>
      )}
      <div className="ops-title">
        <div>
          <h1>
            {section === "Overview" ? "Game overview" : "Database metrics"}
          </h1>
        </div>
        <div className="ops-page-actions">
          <span className="ops-updated">Updated {utc(data.capturedAt)}</span>
          <button
            className="ops-refresh"
            aria-label="Refresh statistics"
            onClick={refresh}
            disabled={busy}
          >
            <RefreshCw />
          </button>
          {section === "Overview" && (
            <div className="ops-switch">
              {[7, 30].map((n) => (
                <button
                  key={n}
                  aria-pressed={days === n}
                  onClick={() => setDays(n)}
                >
                  {n} days
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {section === "Overview" && (
        <GameInsights days={days} refreshAt={data.capturedAt}>
          <div className="ops-tiles">
            <Tile
              label="Registered pilots"
              value={number(data.users)}
              detail={number(data.sessions) + " unexpired login sessions"}
            />
            <Tile
              label="Occupied room seats"
              value={number(seats)}
              detail={
                number(data.rooms.reduce((s, r) => s + r.rooms, 0)) +
                " occupied rooms"
              }
            />
            <Tile
              label="Circulating coins"
              value={number(data.balance)}
              detail={number(data.wallets) + " pilot wallets"}
            />
            <Tile
              label="Gameplay payouts"
              value={number(data.coins)}
              detail="All-time coins on settled receipts"
            />
          </div>
          <div className="ops-grid">
            <DailyChart days={data.days} />
            <article className="ops-card">
              <h2>Room occupancy</h2>
              <p className="ops-caption">Current persisted multiplayer state</p>
              {["lobby", "countdown", "flying", "results"].map((phase) => {
                const r = data.rooms.find((v) => v.phase === phase);
                return (
                  <div className="ops-row" key={phase}>
                    <span className="ops-phase">{phase}</span>
                    <span>
                      {r?.rooms ?? 0} rooms · <b>{r?.seats ?? 0} seats</b>
                    </span>
                  </div>
                );
              })}
            </article>
          </div>
          <article className="ops-card">
            <h2>Game economy</h2>
            <p className="ops-caption">
              Each receipt records one pilot’s settled result, including
              zero-coin payouts.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Mode</th>
                  <th>Pilot receipts</th>
                  <th>Coins awarded</th>
                </tr>
              </thead>
              <tbody>
                {["duel", "multi"].map((mode) => {
                  const m = data.modes.find((x) => x.mode === mode);
                  return (
                    <tr key={mode}>
                      <td>{mode === "duel" ? "Bot Duel" : "Multiplayer"}</td>
                      <td>{number(m?.receipts ?? 0)}</td>
                      <td>{number(m?.coins ?? 0)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </article>
        </GameInsights>
      )}
      {section === "Database" && (
        <>
          <div className="ops-tiles">
            <Tile
              label="Database"
              value={data.database.name}
              detail={data.database.collections + " collections"}
            />
            <Tile
              label="Logical data"
              value={bytes(data.database.data)}
              detail="Uncompressed document size"
            />
            <Tile
              label="Allocated data"
              value={bytes(data.database.storage)}
              detail="Collection storage on disk"
            />
            <Tile
              label="Index storage"
              value={bytes(data.database.indexes)}
              detail="Allocated index space"
            />
          </div>
          <div className="ops-grid">
            <MeasurementChart rows={data.history} />
            <MeasurementChart rows={data.history} workload />
          </div>
          <CollectionStatistics items={data.inventory} />
        </>
      )}
    </>
  );
}
