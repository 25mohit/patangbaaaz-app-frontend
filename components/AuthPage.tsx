import { AuthScreen } from "./AuthScreen";
import { availableProviders } from "../lib/backend";
import { entryQuery, readEntry } from "../game/access";
export type AuthPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
export async function AuthPage({
  signup,
  searchParams,
}: AuthPageProps & { signup: boolean }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams))
    if (typeof value === "string") params.set(key, value);
  return (
    <AuthScreen
      signup={signup}
      providers={await availableProviders()}
      query={entryQuery(readEntry(params))}
      providerError={params.has("error")}
    />
  );
}
