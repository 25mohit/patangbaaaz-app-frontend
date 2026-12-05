"use client";
import { useEffect, useState, type FormEvent } from "react";
import { RefreshCw } from "lucide-react";
import { request } from "../AdminAccess";
import { useOperations } from "../AdminShell";
import { sectionLabel } from "../../../lib/section-label";

type Filters = {
  q: string;
  category: string;
  severity: string;
  days: string;
  actor: string;
  match: string;
};
type Cursor = { before: string; id: string };
type Row = {
  id: string;
  at: string;
  category: string;
  severity: string;
  event: string;
  detail: string;
  actor?: string;
  match?: string;
  city?: string;
  area?: string;
  status?: number;
  ms?: number;
  coins?: number;
};
const initial: Filters = {
  q: "",
  category: "",
  severity: "",
  days: "7",
  actor: "",
  match: "",
};
const categories = [
  "gameplay",
  "usage",
  "economy",
  "account",
  "settings",
  "service",
  "system",
  "admin",
  "client",
  "legacy",
];
export default function EventHistory() {
  const { expire } = useOperations();
  const [draft, setDraft] = useState(initial),
    [filter, setFilter] = useState(initial),
    [pages, setPages] = useState<Cursor[]>([]),
    [revision, refresh] = useState(0);
  const [response, setResponse] = useState<{
    key: string;
    rows?: Row[];
    next?: Cursor;
    error?: string;
  }>();
  const cursor = pages.at(-1);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filter, ...cursor }))
    if (value) params.set(key, value);
  const path = "history?" + params.toString(),
    key = path + "#" + revision;
  useEffect(() => {
    const ctrl = new AbortController();
    request<{ rows: Row[]; next?: Cursor }>(path, { signal: ctrl.signal })
      .then((r) => {
        if (!ctrl.signal.aborted) setResponse({ key, ...r });
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) {
          if (e.status === 401) expire();
          else setResponse({ key, error: e.message });
        }
      });
    return () => ctrl.abort();
  }, [key, path, expire]);
  const data = response?.key === key ? response : undefined;
  function apply(e: FormEvent) {
    e.preventDefault();
    setPages([]);
    setFilter({ ...draft });
    refresh((n) => n + 1);
  }
  function narrow(field: "actor" | "match", value: string) {
    const next = { ...filter, [field]: value };
    setDraft(next);
    setFilter(next);
    setPages([]);
  }
  return (
    <div className="ops-content">
      <div className="ops-title">
        <h1>Game events</h1>
        <button
          className="ops-refresh"
          aria-label="Refresh history"
          onClick={() => {
            setPages([]);
            refresh((n) => n + 1);
          }}
        >
          <RefreshCw />
        </button>
      </div>
      <section className="ops-card">
        <form className="history-filters" onSubmit={apply}>
          <label>
            Search
            <input
              type="search"
              maxLength={80}
              value={draft.q}
              onChange={(e) => setDraft({ ...draft, q: e.target.value })}
              placeholder="Event or detail"
            />
          </label>
          <label>
            Category
            <select
              aria-label="Category"
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {sectionLabel(c)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Severity
            <select
              aria-label="Severity"
              value={draft.severity}
              onChange={(e) => setDraft({ ...draft, severity: e.target.value })}
            >
              <option value="">All levels</option>
              {["info", "warning", "error"].map((c) => (
                <option key={c} value={c}>
                  {sectionLabel(c)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Period
            <select
              aria-label="Period"
              value={draft.days}
              onChange={(e) => setDraft({ ...draft, days: e.target.value })}
            >
              {[1, 7, 30, 90].map((d) => (
                <option key={d} value={d}>
                  Last {d} {d === 1 ? "day" : "days"}
                </option>
              ))}
            </select>
          </label>
          <label>
            Player or browser ID
            <input
              value={draft.actor}
              maxLength={150}
              onChange={(e) => setDraft({ ...draft, actor: e.target.value })}
            />
          </label>
          <label>
            Match ID
            <input
              value={draft.match}
              maxLength={210}
              onChange={(e) => setDraft({ ...draft, match: e.target.value })}
            />
          </label>
          <button className="ops-accent">Apply filters</button>
          <button
            type="button"
            className="ops-link"
            onClick={() => {
              setDraft(initial);
              setFilter(initial);
              setPages([]);
            }}
          >
            Clear
          </button>
        </form>
        <p className="ops-caption">
          UTC · Game and service logs are retained for 30 days. Section visits
          are retained for 90 days.
        </p>
        {!data ? (
          <p className="ops-empty" role="status">
            Loading history…
          </p>
        ) : data.error ? (
          <p className="ops-error" role="alert">
            {data.error}
          </p>
        ) : !data.rows?.length ? (
          <p className="ops-empty">No events match these filters.</p>
        ) : (
          <div className="ops-table-scroll">
            <table aria-label="Event history">
              <thead>
                <tr>
                  {[
                    "Time (UTC)",
                    "Category",
                    "Severity",
                    "Event",
                    "Details",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.at.slice(0, 19).replace("T", " ")}</td>
                    <td>{sectionLabel(r.category)}</td>
                    <td>{r.severity}</td>
                    <td>
                      {r.category === "usage" ? sectionLabel(r.event) : r.event}
                    </td>
                    <td className="history-detail">
                      {[
                        r.detail,
                        r.area,
                        r.status && "HTTP " + r.status,
                        r.ms !== undefined && r.ms + " ms",
                        r.coins !== undefined && r.coins + " coins",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      {r.actor && (
                        <button onClick={() => narrow("actor", r.actor!)}>
                          {r.actor}
                        </button>
                      )}
                      {r.match && (
                        <button onClick={() => narrow("match", r.match!)}>
                          Match {r.match}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="history-pages">
          <button
            disabled={!pages.length}
            onClick={() => setPages((p) => p.slice(0, -1))}
          >
            Newer
          </button>
          <span>Page {pages.length + 1}</span>
          <button
            disabled={!data?.next}
            onClick={() => {
              if (data?.next) setPages((p) => [...p, data.next!]);
            }}
          >
            Older
          </button>
        </div>
      </section>
    </div>
  );
}
