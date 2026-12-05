"use client";
import { useEffect, useState, type ReactNode } from "react";
import { request } from "./AdminAccess";
import { useOperations } from "./AdminShell";

import { sectionLabel as label } from "../../lib/section-label";
const count = (n: number) => n.toLocaleString();
const percent = (n: number, total: number) =>
  total
    ? ((100 * n) / total).toLocaleString(undefined, {
        maximumFractionDigits: 1,
      }) + "%"
    : "—";
const seconds = (s: number) =>
  s < 60
    ? Math.round(s) + "s"
    : Math.floor(s / 60) + "m " + Math.floor(s % 60) + "s";
type Outcome = {
  starts: number;
  completed: number;
  seats: number;
  duration: number;
  cuts: number;
  wins: number;
  losses: number;
  draws: number;
  withdrawals: number;
};
type Report = {
  since: string | null;
  baselineComplete: boolean;
  audience: {
    _id: boolean;
    active: number;
    baseline: number;
    returned: number;
  }[];
  daily: { _id: string; members: number; guests: number }[];
  features: {
    _id: string;
    members: number;
    guests: number;
    visits: number;
    ms: number;
  }[];
  paths: { _id: { from: string; to: string }; count: number }[];
  games: (Outcome & {
    _id: { mode: string; city: string; area: string; level?: string };
  })[];
  localFlights: {
    _id: { mode: string; city: string; area: string };
    starts: number;
    finished: number;
    left: number;
    wins: number;
    cuts: number;
    seconds: number;
  }[];
  diagnostics: {
    _id: { event: string; detail: string };
    samples: number;
    ms: number;
    frames: number;
    slow: number;
  }[];
  operations: {
    _id: string;
    requests: number;
    rejected: number;
    failed: number;
    ms: number;
  }[];
  actions: { _id: { event: string; detail: string }; count: number }[];
};
function Table({
  title,
  note,
  headers,
  rows,
}: {
  title: string;
  note?: string;
  headers: string[];
  rows: ReactNode[][];
}) {
  return (
    <article className="ops-card insight-card">
      <h2>{title}</h2>
      {note && <p className="ops-caption">{note}</p>}
      {rows.length ? (
        <div className="ops-table-scroll">
          <table aria-label={title}>
            <thead>
              <tr>
                {headers.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="ops-empty">No observations in this period.</p>
      )}
    </article>
  );
}
function Totals({ items }: { items: [string, string, string][] }) {
  return (
    <div className="ops-tiles">
      {items.map(([name, value, note]) => (
        <div className="ops-tile" key={name}>
          <span>{name}</span>
          <strong>{value}</strong>
          <small>{note}</small>
        </div>
      ))}
    </div>
  );
}

function Engagement({ report: r, days }: { report: Report; days: number }) {
  const daily = new Map(r.daily.map((d) => [d._id, d]));
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <Totals
        items={[
          [
            "Active pilots",
            count(r.audience.find((a) => a._id)?.active ?? 0),
            "Distinct signed-in accounts",
          ],
          [
            "Guest browsers",
            count(r.audience.find((a) => !a._id)?.active ?? 0),
            "Distinct anonymous browsers",
          ],
          [
            "Section visits",
            count(r.features.reduce((sum, f) => sum + f.visits, 0)),
            "Visible section entries",
          ],
          [
            "Active pilots today",
            count(daily.get(today)?.members ?? 0),
            "Since midnight UTC",
          ],
        ]}
      />
      <Table
        title="Section engagement"
        headers={[
          "Section",
          "Visits",
          "Pilots",
          "Guest browsers",
          "Avg. visible time",
        ]}
        rows={r.features.map((f) => [
          label(f._id),
          count(f.visits),
          count(f.members),
          count(f.guests),
          seconds(f.ms / f.visits / 1000),
        ])}
      />
      <Table
        title="Returning audience"
        note={`Share of the previous ${days}-day audience seen again in the selected period. ${r.baselineComplete ? "" : "The comparison becomes available after a full baseline has been measured."}`}
        headers={["Audience", "Previous period", "Returned", "Retention"]}
        rows={[true, false].map((member) => {
          const a = r.audience.find((a) => a._id === member);
          return [
            member ? "Signed-in pilots" : "Guest browsers",
            count(a?.baseline ?? 0),
            count(a?.returned ?? 0),
            r.baselineComplete
              ? percent(a?.returned ?? 0, a?.baseline ?? 0)
              : "Collecting baseline",
          ];
        })}
      />
      <div className="ops-grid">
        <Table
          title="Common next steps"
          note="Most frequent transitions between sections during the same page session."
          headers={["From", "To", "Transitions"]}
          rows={r.paths.map((p) => [
            label(p._id.from),
            label(p._id.to),
            count(p.count),
          ])}
        />
        <Table
          title="Daily active audience"
          note="Distinct visitors who viewed a section on each UTC day."
          headers={["Date", "Pilots", "Guest browsers"]}
          rows={Array.from({ length: days }, (_, i) =>
            new Date(Date.parse(today) - i * 86400000)
              .toISOString()
              .slice(0, 10),
          )
            .filter((d) => !r.since || d >= r.since.slice(0, 10))
            .map((d) => [
              d,
              count(daily.get(d)?.members ?? 0),
              count(daily.get(d)?.guests ?? 0),
            ])}
        />
      </div>
    </>
  );
}
function matchGroups(
  rows: Report["games"],
  key: (row: Report["games"][number]) => string,
) {
  const groups = new Map<string, Outcome>();
  for (const row of rows) {
    const name = key(row);
    const group = groups.get(name) ?? {
      starts: 0,
      completed: 0,
      seats: 0,
      duration: 0,
      cuts: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      withdrawals: 0,
    };
    for (const k of Object.keys(group) as (keyof Outcome)[]) group[k] += row[k];
    groups.set(name, group);
  }
  return [...groups.entries()].sort(
    (a, b) => b[1].starts - a[1].starts || a[0].localeCompare(b[0]),
  );
}
function Matches({ report: r }: { report: Report }) {
  const rows = r.games;
  const total = matchGroups(rows, () => "all")[0]?.[1];
  return (
    <>
      <Totals
        items={[
          [
            "Matches started",
            count(total?.starts ?? 0),
            "Distinct server-tracked rounds",
          ],
          [
            "Completed",
            count(total?.completed ?? 0),
            percent(total?.completed ?? 0, total?.starts ?? 0) + " of starts",
          ],
          ["Player kite cuts", count(total?.cuts ?? 0), "In completed matches"],
          [
            "Average duration",
            total?.completed ? seconds(total.duration / total.completed) : "—",
            "Simulated flight time per completion",
          ],
        ]}
      />
      <Table
        title="Match outcomes"
        note="Win rate is pilot wins divided by all pilot outcomes in completed matches, including withdrawals. A five-player match counts once under Starts."
        headers={[
          "Mode",
          "Starts",
          "Completed",
          "Pilot entries",
          "Wins",
          "Losses",
          "Draws",
          "Withdrawals",
          "Win rate",
          "Cuts",
        ]}
        rows={matchGroups(rows, (r) => label(r._id.mode)).map(([mode, m]) => [
          mode,
          m.starts,
          m.completed,
          m.seats,
          m.wins,
          m.losses,
          m.draws,
          m.withdrawals,
          percent(m.wins, m.wins + m.losses + m.draws + m.withdrawals),
          m.cuts,
        ])}
      />
      <Table
        title="City and rooftop"
        headers={[
          "City / area",
          "Starts",
          "Completed",
          "Completion",
          "Player cuts",
          "Avg. duration",
        ]}
        rows={matchGroups(
          rows,
          (r) => label(r._id.city) + " / " + label(r._id.area),
        ).map(([place, m]) => [
          place,
          m.starts,
          m.completed,
          percent(m.completed, m.starts),
          m.cuts,
          m.completed ? seconds(m.duration / m.completed) : "—",
        ])}
      />
      <Table
        title="Bot Duel difficulty"
        headers={["Difficulty", "Starts", "Completed", "Wins", "Win rate"]}
        rows={matchGroups(
          rows.filter((r) => r._id.mode === "duel"),
          (r) => label(r._id.level ?? "unknown"),
        ).map(([level, m]) => [
          level,
          m.starts,
          m.completed,
          m.wins,
          percent(m.wins, m.completed),
        ])}
      />
      <Table
        title="Local flights"
        note="Browser-reported free flights, tutorials and guest duels. Exits count explicit departures; closing the browser can leave a start without an outcome."
        headers={[
          "Mode",
          "Rooftop",
          "Starts",
          "Finished",
          "Exited",
          "Guest duel wins",
          "Player cuts",
          "Recorded flight time",
        ]}
        rows={r.localFlights.map((f) => [
          label(f._id.mode),
          label(f._id.city) + " / " + label(f._id.area),
          f.starts,
          f.finished,
          f.left,
          f._id.mode === "duel" ? f.wins : "—",
          f.cuts,
          seconds(f.seconds),
        ])}
      />
    </>
  );
}
const tabs = [
  "Summary",
  "Player engagement",
  "Matches",
  "Feature health",
] as const;
export function GameInsights({
  children,
  days,
  refreshAt,
}: {
  children: ReactNode;
  days: number;
  refreshAt: string;
}) {
  const [tab, setTab] = useState<(typeof tabs)[number]>("Summary");
  const [state, setState] = useState<{
    days: number;
    data?: Report;
    error?: string;
  }>();
  const { expire } = useOperations();
  useEffect(() => {
    if (tab === "Summary") return;
    const ctrl = new AbortController();
    request<Report>("engagement?days=" + days, { signal: ctrl.signal })
      .then((data) => {
        if (!ctrl.signal.aborted) setState({ days, data });
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) {
          if (e.status === 401) expire();
          else setState({ days, error: e.message });
        }
      });
    return () => ctrl.abort();
  }, [days, expire, refreshAt, tab]);
  const r = state?.days === days ? state.data : undefined;
  return (
    <>
      <nav className="insight-nav" aria-label="Overview reports">
        {tabs.map((t) => (
          <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </nav>
      {tab === "Summary" ? (
        children
      ) : !r ? (
        <p className="ops-empty" role="status">
          {(state?.days === days && state.error) || "Loading report…"}
        </p>
      ) : (
        <>
          <p className="insight-period">
            Last {days} days · UTC{" "}
            {r.since && " · Detailed tracking since " + r.since.slice(0, 10)}
          </p>
          {tab === "Player engagement" ? (
            <Engagement report={r} days={days} />
          ) : tab === "Matches" ? (
            <Matches report={r} />
          ) : (
            <>
              <Table
                title="Feature requests"
                note="Completed requests to measured services. Rejections include invalid input and game-rule conflicts. Room sync traffic is excluded."
                headers={[
                  "Operation",
                  "Requests",
                  "Rejected (4xx)",
                  "Failed (5xx)",
                  "Success rate",
                  "Avg. latency",
                ]}
                rows={r.operations.map((o) => [
                  label(o._id),
                  count(o.requests),
                  count(o.rejected),
                  count(o.failed),
                  percent(o.requests - o.rejected - o.failed, o.requests),
                  Math.round(o.ms / o.requests) + " ms",
                ])}
              />
              <Table
                title="Flight rendering"
                note="Measurements from visible flight frames. A slow frame takes over 50 ms."
                headers={[
                  "Mode",
                  "Frame intervals",
                  "Average FPS",
                  "Slow frames",
                ]}
                rows={r.diagnostics
                  .filter((d) => d.frames > 0)
                  .map((d) => [
                    label(d._id.detail),
                    count(d.frames),
                    d.ms ? ((1000 * d.frames) / d.ms).toFixed(1) : "—",
                    percent(d.slow, d.frames),
                  ])}
              />
              <Table
                title="Client diagnostics"
                headers={["Observation", "Count", "Average load time"]}
                rows={r.diagnostics
                  .filter((d) => !d.frames)
                  .map((d) => [
                    d._id.event,
                    count(d.samples),
                    d._id.event.startsWith("Asset")
                      ? seconds(d.ms / d.samples / 1000)
                      : "—",
                  ])}
              />
              <Table
                title="Completed game actions"
                headers={["Action", "Item, reward or city", "Count"]}
                rows={r.actions.map((a) => [
                  a._id.event,
                  a._id.detail ? label(a._id.detail) : "—",
                  count(a.count),
                ])}
              />
            </>
          )}
        </>
      )}
    </>
  );
}
