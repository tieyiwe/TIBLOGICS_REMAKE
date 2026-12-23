// Shared by the sweep scripts. LOCAL TEST SITE ONLY: they call every route,
// including the ones that write and delete. They refuse any other address.
//
//   SWEEP_URL       default http://localhost:5000
//   SWEEP_LEARNER   "email:password" of a test learner with access
//   SWEEP_NOPLAN    "email:password" of a test learner without a plan
//   SWEEP_MEMBER    "email:password" of a test team member with one permission
//   SWEEP_OWNER     "email:password" of the owner account of the test site
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const BASE = (process.env.SWEEP_URL ?? "http://localhost:5000").replace(/\/$/, "");
if (!["localhost", "127.0.0.1"].includes(new URL(BASE).hostname)) {
  console.error("The sweep writes and deletes data: it only runs against localhost.");
  process.exit(1);
}
export const ROOT = new URL("../../", import.meta.url).pathname;
export const OUT = process.env.SWEEP_OUT ?? join(tmpdir(), "tiblogics-sweep");
mkdirSync(OUT, { recursive: true });

const PROVIDER = { learner: "student", noplan: "student", member: "credentials", owner: "credentials" };

/** Cookies of a signed-in role, or null for a visitor. */
export async function signIn(role) {
  if (role === "visitor") return null;
  const pair = process.env[`SWEEP_${role.toUpperCase()}`];
  if (!pair || !PROVIDER[role]) throw new Error(`Set SWEEP_${role.toUpperCase()}="email:password"`);
  const cut = pair.indexOf(":");
  const [email, password] = [pair.slice(0, cut), pair.slice(cut + 1)];
  const jar = {};
  const take = (r) => {
    for (const c of r.headers.getSetCookie()) {
      const [k, ...v] = c.split(";")[0].split("=");
      jar[k] = v.join("=");
    }
  };
  const ip = `203.0.113.${1 + Math.floor(Math.random() * 250)}`;
  let r = await fetch(`${BASE}/api/auth/csrf`, { headers: { "x-forwarded-for": ip } });
  take(r);
  const { csrfToken } = await r.json();
  r = await fetch(`${BASE}/api/auth/callback/${PROVIDER[role]}`, {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/x-www-form-urlencoded", "x-forwarded-for": ip, origin: BASE, cookie: header(jar) },
    body: new URLSearchParams({ email, password, csrfToken, json: "true" }),
  });
  take(r);
  if (!Object.keys(jar).some((k) => k.includes("session-token"))) throw new Error(`Sign-in failed for ${role} (${r.status})`);
  return jar;
}

export const header = (jar) => Object.entries(jar ?? {}).map(([k, v]) => `${k}=${v}`).join("; ");
