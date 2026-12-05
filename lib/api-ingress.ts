import "server-only";
import { isIP } from "node:net";

export function forwardClientAddress(
  incoming: Pick<Headers, "get">,
  outgoing: Headers,
) {
  const name = process.env.TRUSTED_CLIENT_IP_HEADER;
  const secret = process.env.PATANG_PROXY_SECRET;
  const address = name && incoming.get(name)?.trim();
  if (address && isIP(address) && secret && secret.length >= 32) {
    outgoing.set("x-patang-client-ip", address);
    outgoing.set("x-patang-proxy-secret", secret);
  }
}

export async function readApiBody(request: Request, pathname: string) {
  const limit =
    pathname === "/api/auth/operations/document-change"
      ? 8 * 1024 * 1024
      : 64 * 1024;
  if (Number(request.headers.get("content-length")) > limit) return false;
  if (!request.body) return undefined;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return Buffer.concat(chunks, size);
      size += value.byteLength;
      if (size > limit) {
        void reader.cancel().catch(() => {});
        return false;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
}
