// Production server (npm run start): what `next start` does, plus a clean
// handover when Replit swaps versions.
//
//   - The port opens the moment the process starts, and each request is held
//     until Next.js has booted (`next start` also holds early requests; this
//     keeps that guarantee in our hands). If booting ever takes longer than 25
//     seconds, visitors get a "One moment" page that reloads itself instead of
//     an error.
//   - On shutdown (SIGTERM, when Replit stops the old version after a
//     Republish), it stops taking new connections and lets the requests
//     already in progress finish (up to 10 seconds) instead of cutting them
//     off, which a visitor would see as "Internal Server Error".
//
// Same app, same build, same proxy.ts: Next.js documents this as a custom
// server (node_modules/next/dist/docs/01-app/02-guides/custom-server.md).

import http from "node:http";
import next from "next";

// Port 5000, as `next start -p 5000` used (.replit maps it to 80). SERVE_PORT
// overrides it for local testing only.
const port = Number(process.env.SERVE_PORT) || 5000;
const hostname = "0.0.0.0";
// How long a request may wait for the app to boot before it gets the
// "one moment" page (which reloads itself).
const HOLD_MS = 25_000;
const DRAIN_MS = 10_000;

const WAIT_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="2"><title>One moment | TIBLOGICS</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;background:#F4F7FB;color:#0D1B2A}div{text-align:center;padding:24px}p{color:#3A4A5C}</style></head><body><div><h1>One moment…</h1><p>We're updating the site. This page reloads by itself.</p><p lang="fr">Mise à jour en cours, la page se recharge toute seule.</p></div></body></html>`;

const app = next({ dev: false, hostname, port });
let handle = null;
let upgrade = null;
const ready = app
  .prepare()
  .then(() => {
    handle = app.getRequestHandler();
    upgrade = typeof app.getUpgradeHandler === "function" ? app.getUpgradeHandler() : null;
    console.log(`✓ Ready on http://${hostname}:${port}`);
  })
  .catch((err) => {
    console.error("Next.js failed to start", err);
    process.exit(1);
  });

// Request size caps, checked before the app reads anything. Every public form
// and API takes far less (learner drafts, the largest, are 200 KB); a huge body
// only costs memory, and the validation library (zod 3) can be made to use a
// lot of it on oversized lists. Admin uploads (receipts, covers) get more room.
const MAX_BODY_PUBLIC = 2 * 1024 * 1024;
const MAX_BODY_ADMIN = 30 * 1024 * 1024;

function tooLarge(req) {
  const len = Number(req.headers["content-length"]);
  if (!Number.isFinite(len) || len <= 0) return false;
  const path = (req.url || "/").split("?")[0];
  const admin = path.startsWith("/api/admin/") || path.startsWith("/admin_pro");
  return len > (admin ? MAX_BODY_ADMIN : MAX_BODY_PUBLIC);
}

const server = http.createServer(async (req, res) => {
  if (tooLarge(req)) {
    res.writeHead(413, { "Content-Type": "application/json", Connection: "close" });
    res.end(JSON.stringify({ error: "Request too large" }));
    req.resume();
    return;
  }
  if (!handle) {
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      res.writeHead(503, { "Content-Type": "text/html; charset=utf-8", "Retry-After": "2", "Cache-Control": "no-store" });
      res.end(WAIT_PAGE);
    }, HOLD_MS);
    await ready;
    clearTimeout(timer);
    if (timedOut || res.writableEnded) return;
  }
  handle(req, res);
});

server.on("upgrade", async (req, socket, head) => {
  await ready;
  if (upgrade) upgrade(req, socket, head);
  else socket.destroy();
});

server.on("error", (err) => {
  // Port taken (another copy still running) or not allowed: say so and stop,
  // so the platform restarts us rather than leaving a half-started process.
  console.error(`Could not listen on ${hostname}:${port}: ${err.message}`);
  process.exit(1);
});
server.listen(port, hostname, () => console.log(`> Listening on http://${hostname}:${port} (the app finishes booting behind it)`));

let closing = false;
function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log(`${signal}: finishing requests in progress`);
  server.close(() => process.exit(0));
  // Idle keep-alive connections would hold close() open.
  server.closeIdleConnections?.();
  setTimeout(() => process.exit(0), DRAIN_MS).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
