import { backendURL } from "../../../../lib/backend";

async function handle(request: Request) {
  const { pathname, search } = new URL(request.url);
  const headers = new Headers();
  for (const key of [
    "cookie",
    "content-type",
    "origin",
    "referer",
    "user-agent",
    "sec-fetch-site",
    "sec-fetch-mode",
    "sec-fetch-dest",
    "x-forwarded-for",
  ]) {
    const value = request.headers.get(key);
    if (value) headers.set(key, value);
  }
  const upstream = await fetch(backendURL(pathname + search), {
    method: request.method,
    headers,
    ...(request.body && { body: request.body, duplex: "half" }),
    redirect: "manual",
    cache: "no-store",
  });
  const outgoing = new Headers({ "cache-control": "no-store" });
  for (const name of [
    "content-type",
    "location",
    "retry-after",
    "www-authenticate",
  ]) {
    const value = upstream.headers.get(name);
    if (value) outgoing.set(name, value);
  }
  for (const cookie of upstream.headers.getSetCookie())
    outgoing.append("set-cookie", cookie);
  return new Response(upstream.body, {
    status: upstream.status,
    headers: outgoing,
  });
}

export { handle as GET, handle as POST };
