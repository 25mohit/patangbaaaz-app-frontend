import "server-only";

export function backendURL(path: string) {
  const origin = new URL(process.env.BACKEND_URL || "http://127.0.0.1:4000")
    .origin;
  return origin + path;
}

export async function availableProviders(): Promise<{
  google: boolean;
  github: boolean;
}> {
  const response = await fetch(backendURL("/auth-providers"), {
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Could not load login providers.");
  return response.json();
}
