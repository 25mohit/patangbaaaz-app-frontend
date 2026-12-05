import { notFound } from "next/navigation";
import { collectionName } from "../collection-navigation";
import Explorer from "../Explorer";
import DatabaseEntry from "../DatabaseEntry";
export const metadata = {
  title: "Database · PATANGBAAAZ",
  robots: { index: false, follow: false },
};
export default async function DatabasePage({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const { path = [] } = await params;
  const [name, tab = "documents"] = path;
  if (
    path.length > 2 ||
    (tab !== "documents" && tab !== "schema" && tab !== "indexes")
  )
    notFound();
  if (!name) return <DatabaseEntry />;
  return <Explorer name={collectionName(name)} tab={tab} />;
}
