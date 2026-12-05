"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useOperations } from "../AdminShell";
import { collectionHref, lastCollection } from "./collection-navigation";

export default function DatabaseEntry() {
  const { catalog } = useOperations();
  const router = useRouter();

  useEffect(() => {
    const last = lastCollection(catalog.database);
    const selected =
      catalog.collections.find((item) => item.name === last) ??
      catalog.collections.find((item) => item.access !== "metadata") ??
      catalog.collections[0];
    if (selected) {
      router.replace(
        collectionHref(
          selected.name,
          selected.access === "metadata" ? "schema" : "documents",
        ),
        { scroll: false },
      );
    }
  }, [catalog, router]);

  return catalog.collections.length ? (
    <p className="db-entry" role="status">
      Opening collection…
    </p>
  ) : (
    <div className="db-entry">
      <h1>No collections yet</h1>
      <p>Collections will appear here when this database contains data.</p>
    </div>
  );
}
