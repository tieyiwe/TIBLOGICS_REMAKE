// What a stranger's website or feed can make us do: active tests stay on the
// hosts a client approved, and a broken feed cannot freeze the server.
const S = "__SITE__/code"; const { runCyber } = await import(S + "/lib/cyber/run.ts"); const { parseFeed } = await import(S + "/lib/blog/feeds.ts");
const CTX = (await import("node:fs")).readFileSync(S + "/lib/cyber/context.ts", "utf8").match(/export interface CyberContext \{[\s\S]*?\n\}/)[0];
let ok = 0, no = 0; const t = (n, c, x = "") => { c ? ok++ : no++; console.log(`${c ? "PASS" : "FAIL"} ${n}${c ? "" : " " + x}`); };
const scan = async (answersFrom, scope) => {
  const active = []; const h = new Headers({ "content-type": "text/html" });
  const ctx = { http: async (url, o = {}) => { if (o.follow === false) active.push(new URL(url).hostname); return { status: 200, url: o.follow ? `https://${answersFrom}/` : url, headers: h, setCookies: [], body: '<html><body><form action="/s"><input name="q"></form></body></html>', ms: 1, location: null }; } };
  for (const [, k] of CTX.matchAll(/^  (\w+)\(/gm)) ctx[k] ??= async () => null;
  const r = await runCyber(ctx, "https://client.example/", { deep: true, osv: async () => [], inScope: (x) => scope.includes(x) }); return { n: active.filter((x) => x === answersFrom).length, notes: r.notes.join(" ") };
};
const same = await scan("client.example", ["client.example"]), away = await scan("someone-else.example", ["client.example"]);
t("approved host: the authorised tests run", same.n > 20, String(same.n));
t("address redirects to a host outside the approval: no active test, and the report says so", away.n < same.n / 2 && /were not run/.test(away.notes), `${away.n} of ${same.n} | ${away.notes.slice(0, 200)}`);
const good = `<rss><channel><item><title>A headline long enough</title><link>https://a.example/1</link><pubDate>Thu, 24 Dec 2026 08:00:00 GMT</pubDate></item><item><title><![CDATA[Second headline here]]></title><guid>https://a.example/2</guid></item></channel></rss>`;
const atom = `<feed><entry xml:lang="en"><title type="html">An atom headline here</title><link rel="alternate" type="text/html" href="https://b.example/1?a=1&amp;b=2"/><updated>2026-12-24T08:00:00Z</updated></entry></feed>`;
const g = parseFeed(good, "x"), a = parseFeed(atom, "y"); t("RSS and Atom feeds still read", g.length === 2 && g[0].url === "https://a.example/1" && !!g[0].publishedAt && g[1].url === "https://a.example/2" && a[0]?.url === "https://b.example/1?a=1&b=2", JSON.stringify([g, a]));
for (const [n, x] of [["items never closed", "<item>".repeat(500000)], ["titles never closed", "<item>" + "<title>".repeat(400000) + "</item>"], ["a title of open brackets", "<item><title>" + "<".repeat(2900000) + "</title></item>"], ["links never closed", "<item><title>A long enough title</title>" + '<link rel="alternate"'.repeat(130000) + "</item>"]]) { const s = Date.now(); parseFeed(x, "x"); const ms = Date.now() - s; t(`3 MB feed, ${n}: read quickly`, ms < 1000, ms + " ms"); }
console.log(`${ok} passed, ${no} failed`); process.exit(no ? 1 : 0);
