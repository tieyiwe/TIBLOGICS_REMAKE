import { SITE_URL } from "@/lib/seo/site";

// GET /api/receptionist/embed.js: the script a customer adds to their site.
//
//   <script src="https://tiblogics.com/api/receptionist/embed.js?bot=PUBLIC_ID" async></script>
//
// (The first version carried the id in data-bot; those lines keep working.)
//
// The same static file for everyone. It asks /api/receptionist/widget/[id]
// whether the chat may show here and how it should look, then adds a
// floating button that opens /receptionist/[id] in an iframe on our origin.
// It carries no secret, never uses innerHTML or eval, and sets every style
// through the CSSOM inside a shadow root, so the host site's stylesheet and
// Content-Security-Policy cannot break it (a strict policy needs only
// script-src, frame-src and connect-src for our address).
//
// Optional on the tag: data-lang="en|fr|es|de|zh", data-position="left",
// data-color="#RRGGBB" (they win over the owner's saved look). A site's own
// button can open the chat: link it to "#receptionist", give it the
// attribute data-receptionist-open, or call TiblogicsReceptionist.open().

const SCRIPT = `(function () {
  "use strict";
  var d = document, w = window;
  if (w.TiblogicsReceptionist || w.__tibReceptionist) return;

  // Our tag: normally the running one; found by its address when a tag
  // manager, optimiser plugin or module loader hides it.
  var PATH = "/api/receptionist/embed.js";
  var s = d.currentScript;
  if (!s || String(s.src || "").indexOf(PATH) < 0) {
    s = d.querySelector('script[src*="' + PATH + '"],script[data-src*="' + PATH + '"],script[data-rocket-src*="' + PATH + '"]') || s;
  }
  function attr(n) { return (s && s.getAttribute(n)) || ""; }
  var origin = __ORIGIN__, id = "";
  try {
    var u = new URL((s && s.src) || attr("data-src") || attr("data-rocket-src"), location.href);
    if (u.pathname === PATH) { origin = u.origin; id = u.searchParams.get("bot") || ""; }
  } catch (e) {}
  id = id || attr("data-bot");
  if (!/^[A-Za-z0-9_-]{22}$/.test(id)) {
    if (w.console) console.warn("[AI Receptionist] The chat line is missing its id. Copy it again from your private page.");
    return;
  }
  if (w.location.origin === origin && w.location.pathname.indexOf("/receptionist/") === 0) return;
  w.__tibReceptionist = true;

  var langRaw = (attr("data-lang") || navigator.language || "en").slice(0, 2).toLowerCase();
  var lang = ["en", "fr", "es", "de", "zh"].indexOf(langRaw) >= 0 ? langRaw : "en";
  var T = {
    en: { open: "Chat with us", close: "Close chat", slow: "The chat is taking a while.", tab: "Open it in a new tab" },
    fr: { open: "Discuter avec nous", close: "Fermer la discussion", slow: "La discussion met du temps à s'ouvrir.", tab: "L'ouvrir dans un nouvel onglet" },
    es: { open: "Chatee con nosotros", close: "Cerrar el chat", slow: "El chat está tardando.", tab: "Abrirlo en una pestaña nueva" },
    de: { open: "Mit uns chatten", close: "Chat schließen", slow: "Der Chat braucht etwas länger.", tab: "In neuem Tab öffnen" },
    zh: { open: "与我们聊天", close: "关闭聊天", slow: "聊天加载较慢。", tab: "在新标签页打开" }
  }[lang];
  var url = origin + "/receptionist/" + id + "?lang=" + lang;
  var KEY = "tib-rcp:" + id;

  // sessionStorage may be blocked: then nothing is remembered, all else works.
  function load() { try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(k, v) { try { var o = load(); o[k] = v; sessionStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }

  function css(el, o) { for (var k in o) el.style.setProperty(k, o[k]); return el; }
  function make(tag, o, text) { var el = d.createElement(tag); if (text) el.textContent = text; return css(el, o || {}); }
  var NS = "http://www.w3.org/2000/svg";
  function icon(paths, size) {
    var g = d.createElementNS(NS, "svg");
    var a = { viewBox: "0 0 24 24", width: size, height: size, fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" };
    for (var k in a) g.setAttribute(k, a[k]);
    paths.forEach(function (p) { var e = d.createElementNS(NS, "path"); e.setAttribute("d", p); g.appendChild(e); });
    return g;
  }
  var FONT = "system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
  var calm = w.matchMedia && w.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function start(cfg) {
    var side = attr("data-position") === "left" ? "left" : attr("data-position") === "right" ? "right" : cfg.position === "left" ? "left" : "right";
    var hex = /^#[0-9a-fA-F]{6}$/;
    var color = hex.test(attr("data-color")) ? attr("data-color") : hex.test(cfg.color || "") ? cfg.color : "#0F2A4A";
    // White or dark writing, whichever reads better on the chosen colour.
    var n = parseInt(color.slice(1), 16);
    var lum = [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (c) { c /= 255; return c <= .03928 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); });
    var ink = .2126 * lum[0] + .7152 * lum[1] + .0722 * lum[2] > .36 ? "#0D1B2A" : "#fff";

    var host = d.createElement("div");
    host.id = "tib-receptionist";
    host.style.cssText = "all:initial!important;position:fixed!important;z-index:2147483000!important;bottom:0!important;" + side + ":0!important;width:0!important;height:0!important;display:block!important;";
    var root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;

    var btn = make("button", {
      position: "fixed", bottom: "max(20px, env(safe-area-inset-bottom))", width: "60px", height: "60px", "border-radius": "50%", border: "0", padding: "0", margin: "0",
      cursor: "pointer", display: "flex", "align-items": "center", "justify-content": "center", color: ink, background: color,
      "box-shadow": "0 1px 2px rgba(13,27,42,.18),0 12px 28px -6px rgba(13,27,42,.42)", transition: calm ? "none" : "transform .18s ease,box-shadow .18s ease", "-webkit-tap-highlight-color": "transparent"
    });
    btn.style.setProperty(side, "20px");
    btn.type = "button";
    btn.setAttribute("aria-label", T.open);
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-haspopup", "dialog");
    var chatIcon = icon(["M7.9 20A9 9 0 1 0 4 16.1L2 22Z", "M8 12h.01", "M12 12h.01", "M16 12h.01"], 28);
    var closeIcon = icon(["m6 9 6 6 6-6"], 28);
    btn.appendChild(chatIcon);
    btn.addEventListener("mouseenter", function () { if (!calm) btn.style.transform = "scale(1.06)"; warm(); });
    btn.addEventListener("mouseleave", function () { btn.style.transform = "none"; });
    btn.addEventListener("focus", function () { btn.style.outline = "3px solid " + color; btn.style.outlineOffset = "3px"; });
    btn.addEventListener("blur", function () { btn.style.outline = "none"; });
    root.appendChild(btn);

    var panel = null, frame = null, note = null, ready = false, timer = 0, open = false, teaser = null, scroll = "";
    function small() { return w.innerWidth < 520 || w.innerHeight < 520; }

    // On phones the chat takes the whole screen, above the keyboard.
    function size() {
      if (!panel) return;
      if (small()) {
        var v = w.visualViewport;
        css(panel, { left: "0", right: "0", bottom: "auto", top: (v ? v.offsetTop : 0) + "px", width: "100%", height: v ? v.height + "px" : "100%", "border-radius": "0" });
        btn.style.display = open ? "none" : "flex";
      } else {
        css(panel, { left: "auto", right: "auto", top: "auto", bottom: "92px", width: "min(420px, calc(100vw - 40px))", height: "min(680px, calc(100vh - 116px))", "border-radius": "20px" });
        panel.style.setProperty(side, "20px");
        btn.style.display = "flex";
      }
    }
    function warm() {
      if (panel) return;
      panel = make("div", { position: "fixed", display: "none", overflow: "hidden", background: "#fff", "box-shadow": "0 0 0 1px rgba(13,27,42,.06),0 24px 64px -12px rgba(13,27,42,.38)", "transform-origin": "bottom " + side, "color-scheme": "light" });
      note = make("div", { position: "absolute", inset: "0", display: "flex", "flex-direction": "column", gap: "12px", "align-items": "center", "justify-content": "center", padding: "24px", "text-align": "center", font: "14px/1.5 " + FONT, color: "#3A4A5C", background: "#fff" });
      var bar = make("div", { width: "28px", height: "28px", "border-radius": "50%", border: "3px solid #E3E9F2", "border-top-color": color });
      if (!calm && bar.animate) bar.animate([{ transform: "rotate(0)" }, { transform: "rotate(360deg)" }], { duration: 800, iterations: Infinity });
      note.appendChild(bar);
      frame = make("iframe", { position: "absolute", inset: "0", width: "100%", height: "100%", border: "0", display: "block", background: "transparent" });
      frame.title = cfg.name ? T.open + " (" + cfg.name + ")" : T.open;
      frame.setAttribute("allow", "clipboard-write");
      // The chat page checks which site it is on; no path is ever sent.
      frame.setAttribute("referrerpolicy", "strict-origin");
      frame.src = url;
      panel.appendChild(frame);
      panel.appendChild(note);
      // Never an empty box: after ten seconds, a way in that always works.
      timer = setTimeout(function () {
        if (ready || !note) return;
        note.textContent = "";
        note.appendChild(make("div", {}, T.slow));
        var a = make("a", { color: "#1B3A6B", "font-weight": "600", "text-decoration": "underline" }, T.tab);
        a.href = url; a.target = "_blank"; a.rel = "noopener";
        note.appendChild(a);
        var x = make("button", { border: "0", background: "transparent", color: "#5A6E84", cursor: "pointer", font: "13px " + FONT, "text-decoration": "underline" }, T.close);
        x.type = "button";
        x.addEventListener("click", function () { set(false); });
        note.appendChild(x);
      }, 10000);
      root.insertBefore(panel, btn);
      w.addEventListener("resize", size);
      if (w.visualViewport) { w.visualViewport.addEventListener("resize", size); w.visualViewport.addEventListener("scroll", size); }
    }
    function tell(type) { if (frame && frame.contentWindow) frame.contentWindow.postMessage({ tib: "rcp", type: type }, origin); }

    function set(next, quiet) {
      if (next === open) return;
      open = next;
      if (open) {
        warm();
        dropTeaser();
        panel.style.display = "block";
        size();
        if (!calm && !quiet && panel.animate) panel.animate([{ opacity: 0, transform: "translateY(12px) scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 200, easing: "cubic-bezier(.2,.8,.2,1)" });
        if (small()) { scroll = d.documentElement.style.overflow; d.documentElement.style.overflow = "hidden"; }
        if (!quiet) { frame.focus(); tell("open"); }
      } else {
        if (panel) panel.style.display = "none";
        btn.style.display = "flex";
        d.documentElement.style.overflow = scroll;
        btn.focus();
      }
      save("open", open);
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.setAttribute("aria-label", open ? T.close : T.open);
      btn.replaceChild(open ? closeIcon : chatIcon, btn.firstChild);
    }

    btn.addEventListener("click", function () { set(!open); });
    d.addEventListener("keydown", function (e) { if (open && e.key === "Escape") set(false); });
    // The site's own buttons.
    d.addEventListener("click", function (e) {
      var el = e.target && e.target.closest && e.target.closest('[data-receptionist-open],a[href$="#receptionist"]');
      if (el) { e.preventDefault(); set(true); }
    });
    // Only our own iframe, on our own address, is listened to.
    w.addEventListener("message", function (e) {
      if (!frame || e.source !== frame.contentWindow || e.origin !== origin || !e.data || e.data.tib !== "rcp") return;
      if (e.data.type === "ready") {
        ready = true; clearTimeout(timer);
        if (note) { note.remove(); note = null; }
        if (open) tell("open");
      } else if (e.data.type === "close") set(false);
    });

    // A short greeting beside the button, once per visit, not on phones.
    function dropTeaser() { if (teaser) { teaser.remove(); teaser = null; } save("teased", true); }
    function tease() {
      if (open || teaser || small() || load().teased) return;
      teaser = make("div", { position: "fixed", bottom: "92px", width: "max-content", "max-width": "270px", "box-sizing": "border-box", padding: "14px 36px 14px 16px", background: "#fff", color: "#0D1B2A", "border-radius": "16px", font: "14px/1.45 " + FONT, "box-shadow": "0 0 0 1px rgba(13,27,42,.06),0 16px 40px -10px rgba(13,27,42,.32)", cursor: "pointer" });
      teaser.style.setProperty(side, "20px");
      teaser.appendChild(make("div", {}, cfg.greeting));
      var x = make("button", { position: "absolute", top: "6px", right: "6px", width: "26px", height: "26px", border: "0", padding: "0", background: "transparent", color: "#5A6E84", cursor: "pointer", display: "flex", "align-items": "center", "justify-content": "center" });
      x.type = "button";
      x.setAttribute("aria-label", T.close);
      x.appendChild(icon(["M18 6 6 18", "M6 6l12 12"], 14));
      x.addEventListener("click", function (e) { e.stopPropagation(); dropTeaser(); });
      teaser.addEventListener("click", function () { set(true); });
      teaser.appendChild(x);
      root.appendChild(teaser);
      if (!calm && teaser.animate) teaser.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" });
    }
    if (cfg.teaser && cfg.greeting) setTimeout(tease, 5000);

    // Sites that swap the whole page without reloading may drop our button:
    // put it back (a few times, so two scripts can never fight forever).
    var puts = 0;
    function put() { if (!host.isConnected && d.body && puts++ < 50) d.body.appendChild(host); }
    put();
    if (w.MutationObserver) new MutationObserver(function () { if (!host.isConnected) setTimeout(put, 0); }).observe(d.documentElement, { childList: true, subtree: false });
    if (w.MutationObserver) {
      var seen = null;
      (function watch() {
        if (d.body && d.body !== seen) { seen = d.body; new MutationObserver(function () { if (!host.isConnected) setTimeout(put, 0); }).observe(seen, { childList: true }); }
        setTimeout(watch, 3000);
      })();
    }

    w.TiblogicsReceptionist = { open: function () { set(true); }, close: function () { set(false); }, toggle: function () { set(!open); } };
    // Still open on the next page of the site (not on phones, where it covers it).
    if (load().open && !small()) set(true, true);
    if (location.hash === "#receptionist") set(true);
  }

  function begin() {
    var cached = load().cfg;
    if (cached && cached.at > Date.now() - 600000) return start(cached.v);
    var plain = { show: true, name: "", greeting: "", color: "", position: "right", teaser: false };
    if (!w.fetch) return start(plain);
    fetch(origin + "/api/receptionist/widget/" + id + "?lang=" + lang, { credentials: "omit" })
      .then(function (r) { return r.ok ? r.json() : plain; }, function () { return plain; })
      .then(function (c) {
        if (!c || !c.show) {
          if (w.console) console.info("[AI Receptionist] Not shown: " + (c && c.reason === "site" ? "this website is not on the assistant's list. Add it on your private page." : "the assistant is not live."));
          return;
        }
        if (c !== plain) save("cfg", { at: Date.now(), v: c });
        start(c);
      });
  }
  // After the page itself: never in the way of the site loading.
  function idle() { if (w.requestIdleCallback) w.requestIdleCallback(begin, { timeout: 2500 }); else setTimeout(begin, 200); }
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", idle); else idle();
})();
`.replace("__ORIGIN__", JSON.stringify(SITE_URL));

export function GET() {
  return new Response(SCRIPT, {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      // Loaded by <script> on other sites: allow it explicitly.
      "Cross-Origin-Resource-Policy": "cross-origin",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
