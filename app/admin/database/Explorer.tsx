"use client";
import Link from "next/link";
import { useOperations, type Namespace } from "../AdminShell";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Braces,
  List,
  Pencil,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { post, request } from "../AdminAccess";

import {
  collectionHref,
  rememberCollection,
  type CollectionView as Tab,
} from "./collection-navigation";
type Row = { id: string; version: string; json: string };
type Result = { rows: Row[]; hasMore: boolean };
type Schema = {
  count: number;
  fields: { name: string; types: string[] }[];
  indexes: {
    name: string;
    keys: string[];
    unique: boolean;
    expiresAfter?: number;
  }[];
};
const tabs = ["documents", "schema", "indexes"] as const;
const label = (s: string) => s[0].toUpperCase() + s.slice(1);
function useRead<T>(
  path: string,
  body: string | undefined,
  revision: number,
  onExpired: () => void,
) {
  const key = JSON.stringify([path, body, revision]);
  const [state, setState] = useState<{
    key: string;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    const ctrl = new AbortController();
    request<T>(path, {
      signal: ctrl.signal,
      ...(body !== undefined && {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
      }),
    })
      .then((data) => {
        if (!ctrl.signal.aborted) setState({ key, data });
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) {
          if (e.status === 401) onExpired();
          else setState({ key, error: e.message });
        }
      });
    return () => ctrl.abort();
  }, [path, body, key, onExpired]);
  return state?.key === key ? state : undefined;
}
function displayType(type: string, value: unknown) {
  if (
    type === "$date" &&
    value &&
    typeof value === "object" &&
    "$numberLong" in value
  ) {
    const d = new Date(Number(value.$numberLong));
    if (!Number.isNaN(d.valueOf())) return 'ISODate("' + d.toISOString() + '")';
  }
  const names: Record<string, string> = {
    $oid: "ObjectId",
    $numberInt: "Int32",
    $numberLong: "Long",
    $numberDouble: "Double",
    $numberDecimal: "Decimal128",
  };
  return (names[type] ?? type.slice(1)) + "(" + JSON.stringify(value) + ")";
}

function JsonPreview({ document }: { document: Record<string, unknown> }) {
  const json = JSON.stringify(document, null, 2);
  if (json.length > 100_000) return <pre>{json}</pre>;
  const pieces = json.split(
    /("(?:\\.|[^"\\])*"\s*:|"(?:\\.|[^"\\])*"|\b(?:true|false|null)\b|-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)/g,
  );
  return (
    <pre>
      {pieces.map((part, i) =>
        i % 2 === 0 ? (
          part
        ) : (
          <span
            key={i}
            className={
              part.endsWith(":")
                ? "dx-key"
                : part.startsWith('"')
                  ? "dx-string"
                  : "dx-typed"
            }
          >
            {part}
          </span>
        ),
      )}
    </pre>
  );
}

function Field({ name, value }: { name: string; value: unknown }) {
  if (value && typeof value === "object") {
    const pairs = Object.entries(value),
      type = pairs.length === 1 ? pairs[0][0] : "";
    if (type.startsWith("$"))
      return (
        <div className="dx-field">
          <b>{name}</b>
          <span className="dx-typed">{displayType(type, pairs[0][1])}</span>
        </div>
      );
    return (
      <details className="dx-field-group">
        <summary>
          <b>{name}</b>{" "}
          <span>
            {Array.isArray(value) ? "Array" : "Object"} ({pairs.length})
          </span>
        </summary>
        <div>
          {pairs.map(([k, v]) => (
            <Field key={k} name={k} value={v} />
          ))}
        </div>
      </details>
    );
  }
  return (
    <div className="dx-field">
      <b>{name}</b>
      <span className={typeof value === "string" ? "dx-string" : "dx-typed"}>
        {JSON.stringify(value)}
      </span>
    </div>
  );
}

function Documents({
  collection,
  onExpired,
}: {
  collection: Namespace;
  onExpired: () => void;
}) {
  const [filter, setFilter] = useState("{}"),
    [sort, setSort] = useState("{}"),
    [options, setOptions] = useState(false);
  const [applied, setApplied] = useState({ filter: "{}", sort: "{}" }),
    [offsets, setOffsets] = useState([0]),
    [rev, setRev] = useState(0);
  const [view, setView] = useState<"list" | "json">("list"),
    [action, setAction] = useState<{
      row: Row;
      kind: "update" | "delete";
    } | null>(null),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [editError, setEditError] = useState("");
  const offset = offsets.at(-1)!;
  const result = useRead<Result>(
    "documents",
    JSON.stringify({ name: collection.name, ...applied, offset }),
    rev,
    onExpired,
  );
  function find(e: FormEvent) {
    e.preventDefault();
    setApplied({ filter, sort });
    setOffsets([0]);
    setRev((r) => r + 1);
    setMessage("");
    setAction(null);
  }
  function edit(row: Row, kind: "update" | "delete") {
    setAction({ row, kind });
    setDraft(JSON.stringify(JSON.parse(row.json), null, 2));
    setEditError("");
    setMessage("");
  }
  async function save() {
    if (!action || busy) return;
    if (action.kind === "update") {
      try {
        JSON.parse(draft);
      } catch {
        setEditError("Enter valid JSON before saving.");
        return;
      }
    }
    setBusy(true);
    setEditError("");
    try {
      await post("document-change", {
        action: action.kind,
        name: collection.name,
        id: action.row.id,
        version: action.row.version,
        ...(action.kind === "update" && { json: draft }),
      });
      if (
        action.kind === "delete" &&
        result?.data?.rows.length === 1 &&
        offset > 0
      )
        setOffsets((o) => o.slice(0, -1));
      setMessage(
        action.kind === "delete" ? "Document deleted." : "Document updated.",
      );
      setAction(null);
      setRev((r) => r + 1);
    } catch (e) {
      const error = e as Error & { status?: number };
      if (error.status === 401) onExpired();
      else setEditError(error.message);
    } finally {
      setBusy(false);
    }
  }
  const data = result?.data;
  return (
    <>
      <form className="dx-query" onSubmit={find}>
        <label htmlFor="dx-filter">Filter</label>
        <input
          id="dx-filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          spellCheck={false}
          placeholder={'{ "coins": { "$gte": 100 } }'}
        />
        <button
          type="button"
          className="dx-secondary"
          aria-expanded={options}
          onClick={() => setOptions(!options)}
        >
          Options
        </button>
        <button className="dx-primary" disabled={busy}>
          Find
        </button>
        {options && (
          <div className="dx-options">
            <label>
              Sort{" "}
              <input
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                placeholder={'{ "_id": -1 }'}
                spellCheck={false}
              />
            </label>
            <small>
              Use JSON with quoted fields. Filter by equality, comparisons, $in,
              $nin, $exists, $and, $or or $nor. Sort with 1 or -1.
            </small>
          </div>
        )}
      </form>
      <div className="dx-tools">
        <div className="dx-switch">
          {(["list", "json"] as const).map((v) => (
            <button
              key={v}
              aria-pressed={view === v}
              onClick={() => setView(v)}
            >
              {v === "list" ? <List /> : <Braces />}
              {v === "list" ? "List" : "JSON"}
            </button>
          ))}
        </div>
        <div className="dx-pagination">
          {data && (
            <span>
              {data.rows.length === 1
                ? `Document ${offset + 1}`
                : data.rows.length
                  ? `${offset + 1}–${offset + data.rows.length} documents`
                  : "0 documents"}
            </span>
          )}
          <button
            aria-label="Previous documents"
            disabled={offset === 0 || busy}
            onClick={() => {
              setAction(null);
              setOffsets((o) => o.slice(0, -1));
            }}
          >
            <ArrowLeft />
          </button>
          <button
            aria-label="Next documents"
            disabled={!data?.hasMore || busy}
            onClick={() => {
              setAction(null);
              setOffsets((o) => [...o, offset + data!.rows.length]);
            }}
          >
            <ArrowRight />
          </button>
          <button
            aria-label="Refresh documents"
            disabled={busy}
            onClick={() => {
              setAction(null);
              setMessage("");
              setRev((r) => r + 1);
            }}
          >
            <RefreshCw />
          </button>
        </div>
      </div>
      {message && (
        <p className="dx-notice" role="status">
          {message}
        </p>
      )}
      {collection.access === "read" && (
        <p className="dx-caption">Read-only history</p>
      )}
      {collection.access === "preview" && (
        <p className="dx-caption">Identity metadata · read-only preview</p>
      )}
      {result?.error ? (
        <p role="alert" className="dx-error">
          {result.error}
        </p>
      ) : !data ? (
        <p role="status">Reading documents…</p>
      ) : !data.rows.length ? (
        <p className="dx-empty">No documents match this filter.</p>
      ) : (
        data.rows.map((row) => {
          const doc = JSON.parse(row.json);
          const open = action?.row.id === row.id;
          return (
            <article className="dx-doc" key={row.id}>
              <header>
                <span>
                  <Braces />{" "}
                  <code>
                    {doc._id?.$oid ? displayType("$oid", doc._id.$oid) : row.id}
                  </code>
                </span>
                {collection.access === "manage" && (
                  <div>
                    <button
                      disabled={busy}
                      onClick={() => edit(row, "update")}
                      aria-label={"Edit document " + row.id}
                    >
                      <Pencil />
                      Edit
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => edit(row, "delete")}
                      aria-label={"Delete document " + row.id}
                    >
                      <Trash2 />
                      Delete
                    </button>
                  </div>
                )}
              </header>
              {open ? (
                <div className="dx-editor">
                  <h3>
                    {action.kind === "update"
                      ? "Edit document"
                      : "Delete this document?"}
                  </h3>
                  {action.kind === "update" ? (
                    <label>
                      MongoDB Extended JSON
                      <textarea
                        aria-label="Document JSON"
                        spellCheck={false}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        disabled={busy}
                      />
                    </label>
                  ) : (
                    <p>
                      This permanently removes <code>{row.id}</code> from{" "}
                      <b>{collection.name}</b>.
                    </p>
                  )}
                  {editError && (
                    <p className="dx-error" role="alert">
                      {editError}
                    </p>
                  )}
                  <div className="dx-actions">
                    <button
                      className="dx-secondary"
                      disabled={busy}
                      onClick={() => setAction(null)}
                    >
                      Cancel
                    </button>
                    <button
                      className={
                        action.kind === "delete" ? "dx-danger" : "dx-primary"
                      }
                      disabled={busy}
                      onClick={save}
                    >
                      {busy
                        ? "Saving…"
                        : action.kind === "update"
                          ? "Save changes"
                          : "Confirm delete"}
                    </button>
                  </div>
                </div>
              ) : view === "json" ? (
                <JsonPreview document={doc} />
              ) : (
                <div className="dx-fields">
                  {Object.entries(doc).map(([k, v]) => (
                    <Field key={k} name={k} value={v} />
                  ))}
                </div>
              )}
            </article>
          );
        })
      )}
    </>
  );
}
function Metadata({
  name,
  tab,
  onExpired,
}: {
  name: string;
  tab: Tab;
  onExpired: () => void;
}) {
  const [rev, setRev] = useState(0);
  const result = useRead<Schema>(
    "collection?name=" + encodeURIComponent(name),
    undefined,
    rev,
    onExpired,
  );
  return (
    <>
      <div className="dx-tools">
        <span>
          {tab === "schema"
            ? `Field types from ${result?.data?.count ?? "…"} sampled documents (up to 50)`
            : "MongoDB index definitions"}
        </span>
        <button
          aria-label="Refresh metadata"
          onClick={() => setRev((r) => r + 1)}
        >
          <RefreshCw />
        </button>
      </div>
      {result?.error ? (
        <p className="dx-error" role="alert">
          {result.error}
        </p>
      ) : !result?.data ? (
        <p role="status">Loading metadata…</p>
      ) : tab === "schema" ? (
        <table>
          <thead>
            <tr>
              <th>Field</th>
              <th>BSON types</th>
            </tr>
          </thead>
          <tbody>
            {result.data.fields.map((f) => (
              <tr key={f.name}>
                <td>
                  <code>{f.name}</code>
                </td>
                <td>{f.types.join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Index</th>
              <th>Key pattern</th>
              <th>Properties</th>
            </tr>
          </thead>
          <tbody>
            {result.data.indexes.map((i) => (
              <tr key={i.name}>
                <td>{i.name}</td>
                <td>
                  <code>{i.keys.join(", ")}</code>
                </td>
                <td>
                  {[
                    i.unique && "Unique",
                    i.expiresAfter !== undefined &&
                      "TTL " + i.expiresAfter + "s",
                  ]
                    .filter(Boolean)
                    .join(" · ") || "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
export default function Explorer({ name, tab }: { name: string; tab: Tab }) {
  const { catalog, expire } = useOperations();
  const collection = catalog.collections.find((c) => c.name === name);
  useEffect(() => {
    if (collection) rememberCollection(catalog.database, collection.name);
  }, [catalog.database, collection]);
  if (!collection)
    return (
      <>
        <h1>Collection unavailable</h1>
        <Link className="ops-link" href="/admin/database">
          View collections
        </Link>
      </>
    );
  return (
    <>
      <div className="ops-title">
        <h1>{name}</h1>
      </div>
      <section className="dx">
        <nav className="dx-tabs" aria-label="Collection views">
          {tabs.map((t) => (
            <Link
              href={collectionHref(name, t)}
              scroll={false}
              aria-current={tab === t ? "page" : undefined}
              key={t}
            >
              {label(t)}
            </Link>
          ))}
        </nav>
        {tab === "documents" ? (
          collection.access === "metadata" ? (
            <p className="dx-empty">
              Authentication records are protected. View the schema or indexes
              for this collection.
            </p>
          ) : (
            <Documents key={name} collection={collection} onExpired={expire} />
          )
        ) : (
          <Metadata key={name + tab} name={name} tab={tab} onExpired={expire} />
        )}
      </section>
    </>
  );
}
