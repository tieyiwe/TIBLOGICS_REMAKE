// GET /api/receptionist/embed.js: the script a customer adds to their site.
//
//   <script src="https://tiblogics.com/api/receptionist/embed.js" data-bot="PUBLIC_ID" async></script>
//
// The same static file for everyone: it reads the public id from its own tag
// and adds a floating chat button that opens /receptionist/[id] in an iframe
// (same origin as this script, so the chat calls our API same-origin). It
// carries no data and no secret, and builds the DOM without innerHTML.
// Optional: data-lang="en" | "fr" | "es" | "de" | "zh" (default: the visitor's browser),
// data-position="left" (default right), data-color="#RRGGBB".

const SCRIPT = `(function () {
  "use strict";
  var s = document.currentScript;
  if (!s || window.__tibReceptionist) return;
  var id = s.getAttribute("data-bot") || "";
  if (!/^[A-Za-z0-9_-]{22}$/.test(id)) return;
  var origin;
  try { origin = new URL(s.src).origin; } catch (e) { return; }
  window.__tibReceptionist = true;

  var langAttr = (s.getAttribute("data-lang") || navigator.language || "en").slice(0, 2).toLowerCase();
  var lang = ["en", "fr", "es", "de", "zh"].indexOf(langAttr) >= 0 ? langAttr : "en";
  var left = s.getAttribute("data-position") === "left";
  var colorAttr = s.getAttribute("data-color") || "";
  var color = /^#[0-9a-fA-F]{6}$/.test(colorAttr) ? colorAttr : "#1B3A6B";
  var T = {
    en: { open: "Chat with us", close: "Close chat" },
    fr: { open: "Discuter avec nous", close: "Fermer la discussion" },
    es: { open: "Chatee con nosotros", close: "Cerrar el chat" },
    de: { open: "Mit uns chatten", close: "Chat schließen" },
    zh: { open: "与我们聊天", close: "关闭聊天" }
  }[lang];
  var side = left ? "left" : "right";
  var NS = "http://www.w3.org/2000/svg";

  function icon(paths) {
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "26");
    svg.setAttribute("height", "26");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    for (var i = 0; i < paths.length; i++) {
      var p = document.createElementNS(NS, "path");
      p.setAttribute("d", paths[i]);
      svg.appendChild(p);
    }
    return svg;
  }
  var chatIcon = icon(["M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"]);
  var closeIcon = icon(["M18 6 6 18", "M6 6l12 12"]);

  var btn = document.createElement("button");
  btn.type = "button";
  btn.setAttribute("aria-label", T.open);
  btn.setAttribute("aria-expanded", "false");
  btn.style.cssText = "position:fixed;bottom:20px;" + side + ":20px;z-index:2147483000;width:58px;height:58px;border-radius:50%;border:0;padding:0;margin:0;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#fff;background:" + color + ";box-shadow:0 8px 24px rgba(13,27,42,.28);";
  btn.appendChild(chatIcon);

  var frame = null;
  var open = false;

  function size() {
    if (!frame) return;
    var small = window.innerWidth < 480;
    frame.style.width = small ? "calc(100vw - 16px)" : "380px";
    frame.style.height = small ? "calc(100vh - 100px)" : "min(600px, calc(100vh - 110px))";
    frame.style[side] = small ? "8px" : "20px";
  }

  function toggle() {
    open = !open;
    if (open && !frame) {
      frame = document.createElement("iframe");
      frame.src = origin + "/receptionist/" + encodeURIComponent(id) + "?lang=" + lang;
      frame.title = T.open;
      frame.setAttribute("allow", "clipboard-write");
      frame.setAttribute("referrerpolicy", "strict-origin");
      frame.style.cssText = "position:fixed;bottom:88px;z-index:2147483000;border:0;border-radius:16px;background:#fff;box-shadow:0 18px 48px rgba(13,27,42,.30);color-scheme:light;";
      size();
      document.body.appendChild(frame);
      window.addEventListener("resize", size);
    }
    if (frame) frame.style.display = open ? "block" : "none";
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.setAttribute("aria-label", open ? T.close : T.open);
    btn.replaceChild(open ? closeIcon : chatIcon, open ? chatIcon : closeIcon);
  }
  btn.addEventListener("click", toggle);
  document.addEventListener("keydown", function (e) { if (open && e.key === "Escape") toggle(); });

  function mount() { document.body.appendChild(btn); }
  if (document.body) mount(); else document.addEventListener("DOMContentLoaded", mount);
})();
`;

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
