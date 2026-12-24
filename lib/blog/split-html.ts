// Where article HTML can be cut into separate blocks: right after a closing
// tag of one of `tags` (p, ul, ...) that leaves NO element open. A cut inside
// another element (an embedded <aside> with its own paragraphs, a list item)
// would leave tags open in the first block: browsers then close or reopen
// them around the next blocks (a promo, a prompt), the page no longer matches
// what React rendered, and it fails to hydrate (React error #418).

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

export function topLevelEnds(html: string, tags: string[]): number[] {
  const want = new Set(tags.map((t) => t.toLowerCase()));
  const out: number[] = [];
  let depth = 0;
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b(?:"[^"]*"|'[^']*'|[^'">])*?(\/?)>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (!m[2]) continue; // comment
    const tag = m[2].toLowerCase();
    if (VOID.has(tag) || m[3] === "/") continue;
    if (m[1]) {
      depth = Math.max(0, depth - 1);
      if (depth === 0 && want.has(tag)) out.push(m.index + m[0].length);
    } else {
      depth++;
    }
  }
  return out;
}
