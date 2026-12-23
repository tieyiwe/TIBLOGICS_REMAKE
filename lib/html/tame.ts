/**
 * Makes a stranger's page safe to read with regular expressions.
 *
 * The scanners read any site a visitor names, with patterns such as
 * `<a[^>]*>([\s\S]*?)</a>`. On a normal page they are instant; on a page built
 * from thousands of unclosed tags each attempt runs to the end of the file and
 * a 40 KB page held the server for minutes (one process serves everybody, and
 * nothing can interrupt a running pattern). One linear pass over the page
 * removes what makes that possible:
 *
 *  - every `<` starts a complete tag with closed quotes and a bounded length;
 *    any other `<` becomes `&lt;`;
 *  - scripts, styles and comments always close, and hold no `<`;
 *  - an element the patterns match up to its closing tag, but that is never
 *    closed, is renamed (`<x-nav>`), so no pattern starts on it.
 *
 * Text, attributes and structured data of well-formed pages are unchanged
 * (except attribute values longer than MAX_VALUE, which are cut).
 */

const MAX_VALUE = 1_500;
const MAX_TAG = 3_000;
const RAW = new Set(["script", "style"]);
/** Elements the readers match up to their closing tag. */
const PAIRED = new Set([
  "a", "article", "aside", "body", "button", "canvas", "div", "footer", "form", "header", "iframe",
  "main", "nav", "noscript", "section", "select", "svg", "template", "title", "ul",
]);

export function tameHtml(html: string): string {
  const out: string[] = [];
  // Opening tags not (yet) followed by a closing tag: name -> places in `out`.
  const open = new Map<string, number[]>();
  const n = html.length;
  let i = 0;
  while (i < n) {
    const lt = html.indexOf("<", i);
    if (lt < 0) {
      out.push(html.slice(i));
      break;
    }
    if (lt > i) out.push(html.slice(i, lt));

    if (html.startsWith("<!--", lt)) {
      const end = html.indexOf("-->", lt + 4);
      if (end < 0) break; // everything after it is a comment
      out.push("<!--", html.slice(lt + 4, end).replace(/</g, "&lt;"), "-->");
      i = end + 3;
      continue;
    }

    const c = html.charCodeAt(lt + 1);
    const letter = (c >= 65 && c <= 90) || (c >= 97 && c <= 122);
    if (!letter && c !== 47 /* / */ && c !== 33 /* ! */ && c !== 63 /* ? */) {
      out.push("&lt;");
      i = lt + 1;
      continue;
    }

    // To the closing ">", skipping quoted values.
    let tag = "";
    let from = lt;
    let j = lt + 1;
    let closed = false;
    while (j < n) {
      const ch = html[j];
      if (ch === ">") {
        closed = true;
        break;
      }
      if (ch === "<") break; // an unfinished tag: the next one starts here
      if ((ch === '"' || ch === "'") && prevIsEquals(html, j)) {
        const end = html.indexOf(ch, j + 1);
        if (end < 0) {
          j = n;
          break;
        }
        if (tag.length < MAX_TAG) tag += html.slice(from, Math.min(j + 1, from + MAX_TAG)) + html.slice(j + 1, Math.min(end, j + 1 + MAX_VALUE)).replace(/[<>]/g, (x) => (x === "<" ? "&lt;" : "&gt;")) + ch;
        from = end + 1;
        j = end + 1;
        continue;
      }
      j++;
    }
    if (!closed) {
      // Unfinished: kept as text, never as the start of a tag.
      out.push("&lt;", html.slice(lt + 1, Math.min(j, lt + 1 + MAX_TAG)).replace(/</g, "&lt;"));
      i = j;
      continue;
    }
    if (tag.length < MAX_TAG) tag += html.slice(from, Math.min(j, from + MAX_TAG));
    out.push(tag, ">");
    i = j + 1;

    const name = /^<(\/?)([a-z][a-z0-9]*)/i.exec(tag);
    if (!name) continue;
    const el = name[2].toLowerCase();
    if (PAIRED.has(el)) {
      if (name[1]) open.delete(el);
      else {
        const at = open.get(el);
        if (at) at.push(out.length - 2);
        else open.set(el, [out.length - 2]);
      }
    } else if (!name[1] && RAW.has(el) && !tag.endsWith("/")) {
      const re = el === "script" ? /<\/script/gi : /<\/style/gi;
      re.lastIndex = i;
      const end = re.exec(html)?.index ?? -1;
      if (end < 0) {
        out.push(`</${el}>`); // never closed: a browser reads the rest as code
        break;
      }
      // "\u003c" keeps JSON-LD valid JSON.
      out.push(html.slice(i, end).replace(/</g, "\\u003c"));
      i = end;
    }
  }
  for (const places of open.values()) for (const p of places) out[p] = "<x-" + out[p].slice(1);
  return out.join("");
}

function prevIsEquals(s: string, j: number): boolean {
  let k = j - 1;
  const stop = Math.max(0, j - 20);
  while (k > stop && (s[k] === " " || s[k] === "\n" || s[k] === "\t" || s[k] === "\r")) k--;
  return s[k] === "=";
}
