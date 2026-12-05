import { expect, test } from "@playwright/test";

test("the production frontend serves browser protections on pages, redirects and API responses", async ({
  request,
}) => {
  for (const path of ["/", "/admin", "/adming", "/api/auth/operations/stats"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    const headers = res.headers();
    expect(headers["content-security-policy"], path).toContain(
      "frame-ancestors 'none'",
    );
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["strict-transport-security"], path).toBe("max-age=31536000");
    if (path !== "/")
      expect(headers["x-robots-tag"], path).toContain("noindex");
  }
});

test("the frontend proxy enforces its body limit before dispatch and preserves signed guest cookies", async ({
  request,
  baseURL,
}) => {
  const headers = { origin: baseURL! };
  const session = await request.post("/api/auth/pilot/analytics-session", {
    headers,
  });
  expect(session.status()).toBe(200);
  expect(session.headers()["set-cookie"]).toContain("patang_visit_owner=");
  const regular = await request.post("/api/auth/pilot/visit", {
    headers,
    data: "a".repeat(65537),
  });
  expect(regular.status()).toBe(413);
  const editor = await request.post("/api/auth/operations/document-change", {
    headers,
    data: {
      action: "update",
      name: "demo",
      id: '"id"',
      version: "0".repeat(64),
      json: "a".repeat(65537),
    },
  });
  expect(editor.status()).toBe(401);
});
