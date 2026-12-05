// Run account-creating browser tests against a fresh database and private API every time.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
const frontend = fileURLToPath(new URL("../", import.meta.url));
const backend = fileURLToPath(new URL("../../backend/", import.meta.url));
const requireBackend = createRequire(
  new URL("../../backend/package.json", import.meta.url),
);
const { MongoClient } = requireBackend("mongodb");
const dbName = "patang_review_" + randomUUID().replaceAll("-", "");
const uri = new URL(
  process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017",
);
uri.pathname = "/" + dbName;
const mongo = new MongoClient(uri.href, { serverSelectionTimeoutMS: 4000 });
const children = new Set();
function run(cmd, args, cwd, env) {
  const child = spawn(cmd, args, { cwd, env, stdio: "inherit" });
  children.add(child);
  child.once("exit", () => children.delete(child));
  return child;
}
async function completed(child) {
  const [code] = await once(child, "exit");
  if (code !== 0) throw new Error("Command exited with " + code);
}
async function port() {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const number = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return number;
}
async function waitFor(url, child) {
  for (let i = 0; i < 150; i++) {
    if (child.exitCode !== null || child.signalCode)
      throw new Error("Review server exited");
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(1500) })).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("Review server did not start");
}
const localEnv = {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  TMPDIR: process.env.TMPDIR || "/tmp",
};
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => {
    for (const child of children) child.kill("SIGTERM");
    process.exitCode = 1;
  });
let connected = false;
try {
  await mongo.connect();
  connected = true;
  await completed(run("npm", ["run", "build"], backend, localEnv));
  await completed(run("npm", ["run", "build"], frontend, localEnv));
  const apiPort = await port(),
    gamePort = await port();
  const apiURL = "http://127.0.0.1:" + apiPort,
    gameURL = "http://localhost:" + gamePort;
  const api = run(process.execPath, ["dist/server.js"], backend, {
    ...localEnv,
    NODE_ENV: "test",
    MONGODB_URI: uri.href,
    PORT: String(apiPort),
    BETTER_AUTH_URL: gameURL,
    BETTER_AUTH_SECRET: randomUUID() + randomUUID(),
  });
  await waitFor(apiURL + "/health", api);
  const game = run(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(gamePort),
    ],
    frontend,
    { ...localEnv, BACKEND_URL: apiURL },
  );
  await waitFor(gameURL, game);
  await completed(
    run(
      process.execPath,
      [
        "node_modules/@playwright/test/cli.js",
        "test",
        ...process.argv.slice(2),
      ],
      frontend,
      { ...process.env, PATANG_REVIEW_ORIGIN: gameURL },
    ),
  );
} finally {
  const stopped = [...children].map((child) => {
    const done = once(child, "exit");
    child.kill("SIGTERM");
    return done;
  });
  await Promise.allSettled(stopped);
  try {
    if (connected) await mongo.db(dbName).dropDatabase();
  } finally {
    await mongo.close();
  }
}
