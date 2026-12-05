import { forwardClientAddress, readApiBody } from "../../../../lib/api-ingress";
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
  ]) {
    const value = request.headers.get(key);
    if (value) headers.set(key, value);
  }
  forwardClientAddress(request.headers, headers);
  const body = await readApiBody(request, pathname);
  if (body === false)
    return Response.json(
      { message: "Request body too large." },
      { status: 413, headers: { "cache-control": "no-store" } },
    );
  const upstream = await fetch(backendURL(pathname + search), {
    method: request.method,
    signal: request.signal,
    headers,
    body,
    redirect: "manual",
    cache: "no-store",
  });
  const outgoing = new Headers({ "cache-control": "no-store" });
  for (const name of [
    "content-type",
    "location",
    "retry-after",
    "x-retry-after",
    "x-accel-buffering",
    "www-authenticate",
  ]) {
    const value = upstream.headers.get(name);
    if (value) outgoing.set(name, value);
  }
  for (const cookie of upstream.headers.getSetCookie())
    outgoing.append("set-cookie", cookie);
  if (upstream.headers.get("content-type")?.includes("application/x-ndjson"))
    outgoing.set("cache-control", "no-store, no-transform");
  return new Response(upstream.body, {
    status: upstream.status,
    headers: outgoing,
  });
}

export { handle as GET, handle as POST };
