export type CollectionView = "documents" | "schema" | "indexes";

export function collectionHref(
  name: string,
  view: CollectionView = "documents",
) {
  return "/admin/database/" + encodeURIComponent(name) + "/" + view;
}

export function collectionName(segment: string) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function selectionKey(database: string) {
  return "patangbaaaz.admin.lastCollection." + database;
}

export function lastCollection(database: string) {
  try {
    return sessionStorage.getItem(selectionKey(database));
  } catch {
    return null;
  }
}

export function rememberCollection(database: string, name: string) {
  try {
    sessionStorage.setItem(selectionKey(database), name);
  } catch {
    // Browsing still works if the browser disables storage.
  }
}
