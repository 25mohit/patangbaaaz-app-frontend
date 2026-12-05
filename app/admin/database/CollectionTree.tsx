"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Layers3, Search } from "lucide-react";
import { collectionHref } from "./collection-navigation";
import type { Namespace } from "../AdminShell";

export default function CollectionTree({
  collections,
  selected,
  tab,
}: {
  collections: Namespace[];
  selected?: string;
  tab?: string;
}) {
  const [query, setQuery] = useState(""),
    [open, setOpen] = useState(false);
  const current = useRef<HTMLAnchorElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const matches = collections.filter((c) =>
    c.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const view = tab === "schema" || tab === "indexes" ? tab : "documents";
  useEffect(() => {
    current.current?.scrollIntoView({ block: "nearest" });
  }, [selected, open]);
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  return (
    <aside
      className={"ops-tree" + (open ? " is-open" : "")}
      aria-label="Collection browser"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) close();
      }}
    >
      <div className="ops-tree-heading">
        <span>Collections</span>
        <span>{collections.length}</span>
      </div>
      <button
        ref={trigger}
        className="ops-tree-toggle"
        aria-expanded={open}
        aria-controls="ops-tree-panel"
        onClick={() => setOpen((value) => !value)}
      >
        <Layers3 />
        Collections{selected && <small>{selected}</small>}
        <ChevronDown />
      </button>
      <div id="ops-tree-panel" className="ops-tree-panel">
        <label className="ops-tree-search">
          <Search />
          <input
            aria-label="Search collections"
            type="search"
            value={query}
            placeholder="Search collections"
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <nav className="ops-tree-list" aria-label="Collections">
          {matches.map((c) => (
            <Link
              key={c.name}
              prefetch={false}
              href={collectionHref(c.name, view)}
              scroll={false}
              ref={c.name === selected ? current : undefined}
              aria-current={c.name === selected ? "page" : undefined}
              onClick={() => {
                if (open) close();
              }}
            >
              <Layers3 />
              <span>{c.name}</span>
            </Link>
          ))}
          {!matches.length && (
            <p>{query ? "No matching collections." : "No collections yet."}</p>
          )}
        </nav>
      </div>
    </aside>
  );
}
