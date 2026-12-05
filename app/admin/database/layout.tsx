"use client";

import Link from "next/link";
import { usePathname, useParams } from "next/navigation";
import { ChartNoAxesCombined, Database, Layers3 } from "lucide-react";
import type { ReactNode } from "react";
import { useOperations } from "../AdminShell";
import { collectionName } from "./collection-navigation";
import CollectionTree from "./CollectionTree";
import "./workspace.css";
import "./explorer.css";

export default function DatabaseLayout({ children }: { children: ReactNode }) {
  const { catalog } = useOperations();
  const metrics = usePathname() === "/admin/database/metrics";
  const { path } = useParams<{ path?: string[] }>();

  return (
    <div className="db-workspace">
      <header className="db-header">
        <Database aria-hidden="true" />
        <strong>Database</strong>
        <span className="db-name" title={catalog.database}>
          {catalog.database}
        </span>
        {metrics ? (
          <Link href="/admin/database">
            <Layers3 /> Collections
          </Link>
        ) : (
          <Link href="/admin/database/metrics">
            <ChartNoAxesCombined /> Metrics
          </Link>
        )}
      </header>
      {metrics ? (
        <div className="db-detail">
          <div className="ops-content">{children}</div>
        </div>
      ) : (
        <div className="db-panes">
          <CollectionTree
            collections={catalog.collections}
            selected={path?.[0] && collectionName(path[0])}
            tab={path?.[1]}
          />
          <div className="db-detail" key={path?.[0]}>
            {children}
          </div>
        </div>
      )}
    </div>
  );
}
