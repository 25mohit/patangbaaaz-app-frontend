import { entryQuery, readEntry } from "../game/access";
import type { AuthPageProps } from "./AuthPage";
import { RecoveryScreen } from "./RecoveryScreen";

export async function RecoveryPage({
  searchParams,
  reset,
}: AuthPageProps & { reset: boolean }) {
  const params = await searchParams;
  const entry = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (typeof value === "string") entry.set(key, value);
  const token =
    reset && !params.error && typeof params.token === "string"
      ? params.token
      : "";
  return (
    <RecoveryScreen
      key={token}
      reset={reset}
      token={token}
      query={entryQuery(readEntry(entry))}
    />
  );
}
