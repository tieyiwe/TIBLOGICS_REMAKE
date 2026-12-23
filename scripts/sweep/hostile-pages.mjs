// Hostile pages against every reader of outside HTML (scanner, agent-ready,
// receptionist, cyber, news sources). Each case is a full-size page built to
// make a pattern backtrack; each must finish well under LIMIT, because one
// slow page blocks the whole server. Also: normal pages must read the same.
//   node --import ./scripts/sweep/ts-hooks.mjs scripts/sweep/hostile-pages.mjs [--raw]
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { fileURLToPath } from "node:url";

const LIMIT = 2_500;
const SIZE = 900_000;
const UNITS = [
  "<meta name=\"description\" ", "<meta content=\"", "<meta content=\"x\" ", "<script type=\"application/ld+json\" ", "<script type=\"application/ld+json\">", "<script ", "<script>", "<style>", "<",
  "<a href=\"/x\">", "<a ", "<a href=\"", "<a hreflang=\"en\" ", "<a class='", "<form ", "<form>", "<select>", "<button>", "<button aria-label=\"chat ", "<link rel=\"icon\" ", "<link hreflang=\"en\" ",
  "<div class=\"cookie ", "<div class=\"cookie\">", "<nav>", "<footer>", "<svg>", "<template>", "<noscript>", "<body>", "<title>", "<!--", "<input type=\"submit\" ", "<input name=\"", "<h2>reviews", "<h2 ", "<article>", "<main>",
  "<script id=\"__NEXT_DATA__\">", "<img src=\"http://", "<img ", "</a", "</script", "&lt;", "a=\"", "class=\"", "id='", " ", "\n", "a ", "<time datetime=\"", "<![CDATA[", "<html ", "<td>", "class=\"cookie ", "<a\"<a'", "<a href='x' b=\"<\" ",
];
const big = (u) => u.repeat(Math.ceil(SIZE / u.length)).slice(0, SIZE);
const CASES = [
  ...UNITS.flatMap((u) => [[`${u.trim() || JSON.stringify(u)} …`, big(u)], [`${u.trim() || JSON.stringify(u)} … in one tag`, "<div " + big(u) + ">"], [`${u.trim() || JSON.stringify(u)} … in a script`, "<script>" + big(u) + "</script>"]]),
  ["many tags full of attributes", big("<meta " + "name=\"x\" content=\"y\" ".repeat(130) + ">")],
  ["many links full of attributes", big("<a " + "hreflang=\"zz\" href=\"y\" class=\"c\" ".repeat(90) + ">")],
];

async function readers() {
  const { extraAudit } = await import("@/lib/scanner/extra");
  const { audit } = await import("@/lib/scanner/audit");
  const crawl = await import("@/lib/receptionist/crawl");
  const ar = await import("@/lib/agent-ready/scan");
  const { paramsOf } = await import("@/lib/cyber/checks/pentest");
  const { extractArticleText } = await import("@/lib/blog/source-text");
  const { extractPublishedDate } = await import("@/lib/blog/freshness");
  const sig = (html) => ({ html, finalUrl: "https://example.com/", headers: new Headers(), dns: null, security: null, ttfbMs: 1, bytes: html.length, https: true, robots: "", sitemap: false, llms: false, redirects: 0 });
  return {
    extraAudit: (h) => extraAudit(sig(h)),
    audit: (h) => audit(sig(h)),
    receptionistText: (h) => crawl.readableText(h, false),
    receptionistPages: (h) => crawl.choosePages(h, new URL("https://example.com/")).map(String),
    agentText: (h) => ar.visibleText(h),
    agentJsonLd: (h) => ar.jsonLdNodes(h),
    cyberForms: (h) => paramsOf({ html: h, finalUrl: "https://example.com/", url: "https://example.com/" }),
    newsText: (h) => extractArticleText(h),
    newsDate: (h) => extractPublishedDate(h),
  };
}

if (!isMainThread) {
  const { tameHtml } = await import("@/lib/html/tame");
  const all = await readers();
  parentPort.on("message", ({ html, raw }) => {
    const t0 = performance.now();
    const page = raw ? html : tameHtml(html);
    const times = { tame: performance.now() - t0 };
    for (const [name, fn] of Object.entries(all)) {
      parentPort.postMessage({ on: name });
      const t = performance.now();
      try {
        fn(page);
      } catch (e) {
        times[`${name}!`] = String(e).slice(0, 80);
      }
      times[name] = performance.now() - t;
    }
    parentPort.postMessage({ times });
  });
  parentPort.postMessage({ ready: true });
} else {
  const raw = process.argv.includes("--raw");
  const queue = CASES.map(([name, html]) => ({ name, html }));
  let bad = 0;
  let slowest = [0, ""];
  const errors = new Map();
  const start = () => new Promise((ok) => { const w = new Worker(fileURLToPath(import.meta.url)); w.once("message", () => ok(w)); });
  const lane = async () => {
    let w = await start();
    for (let c; (c = queue.shift()); ) {
      const r = await new Promise((ok) => {
        let on = "tame";
        let timer = setTimeout(stop, 6_000);
        function stop() { w.removeAllListeners("message"); ok({ dead: on }); }
        w.on("message", (m) => {
          if (m.on) { on = m.on; clearTimeout(timer); timer = setTimeout(stop, 6_000); }
          if (m.times) { clearTimeout(timer); w.removeAllListeners("message"); ok(m); }
        });
        w.postMessage({ html: c.html, raw });
      });
      if (r.dead) { bad++; console.log(`FREEZE  ${r.dead}  on  ${c.name}`); await w.terminate(); w = await start(); continue; }
      for (const [k, v] of Object.entries(r.times)) {
        if (typeof v === "string") { errors.set(k, v); continue; }
        if (v > slowest[0]) slowest = [v, `${k} on ${c.name}`];
        if (v > LIMIT) { bad++; console.log(`SLOW ${Math.round(v)} ms  ${k}  on  ${c.name}`); }
      }
    }
    await w.terminate();
  };
  await Promise.all([lane(), lane(), lane()]);
  for (const [k, v] of errors) console.log("ERROR", k, v);
  console.log(`${CASES.length} hostile pages x 9 readers: ${bad} too slow. Slowest ${Math.round(slowest[0])} ms (${slowest[1]})`);
  process.exit(bad ? 1 : 0);
}
