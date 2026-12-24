import { execFileSync } from "node:child_process";
export const B = "http://localhost:__PORT__";
export const q = (sql) => execFileSync("psql", ["-h","127.0.0.1","-p","__PGPORT__","-U","postgres","-d","__DB__","-Atc",sql],{maxBuffer:1e8}).toString().trim();
export async function login(email, password, provider = "credentials", ip = "203.0.113." + (1 + Math.floor(Math.random()*250))) {
  const jar = {}; const take = (r) => { for (const c of r.headers.getSetCookie()) { const [k, ...v] = c.split(";")[0].split("="); jar[k] = v.join("="); } };
  let r = await fetch(B + "/api/auth/csrf", { headers: { "x-forwarded-for": ip } }); take(r); const { csrfToken } = await r.json();
  r = await fetch(B + "/api/auth/callback/" + provider, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", "x-forwarded-for": ip, origin: B, cookie: Object.entries(jar).map(([k,v])=>k+"="+v).join("; ") }, body: new URLSearchParams({ email, password, csrfToken, json: "true" }) }); take(r);
  if (!Object.keys(jar).some((k) => k.includes("session-token"))) throw new Error("login failed " + email + " " + r.status + " " + (await r.text()).slice(0,200));
  return jar;
}
export const cookie = (jar) => Object.entries(jar ?? {}).map(([k,v])=>k+"="+v).join("; ");
export const OWNER = q("select 1") && (await import("node:fs")).readFileSync("__SITE__/code/lib/auth.ts","utf8").match(/OWNER_EMAIL = "([^"]+)"/)[1];
