// Lets plain `node` import the app's TypeScript files ("@/..." paths included).
// Usage: node --import ./scripts/sweep/ts-hooks.mjs some-check.mjs
import { registerHooks } from "node:module";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve as path } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const ROOT = path(dirname(fileURLToPath(import.meta.url)), "../..");
const find = (p) => [p, `${p}.ts`, `${p}.tsx`, `${p}/index.ts`].find((f) => existsSync(f) && statSync(f).isFile());

registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    const base = spec.startsWith("@/") ? path(ROOT, spec.slice(2)) : spec.startsWith(".") && ctx.parentURL?.startsWith("file:") ? path(dirname(fileURLToPath(ctx.parentURL)), spec) : null;
    const file = base && find(base);
    if (file) return { url: pathToFileURL(file).href, shortCircuit: true };
    // Sign-in providers are not used by checks, and their CommonJS default does not load this way.
    if (spec.startsWith("next-auth/providers/")) return { url: "data:text/javascript,export default (o) => o;", shortCircuit: true };
    // "next/server": Next resolves it without the ".js".
    if (/^next\/[\w/-]+$/.test(spec) && existsSync(path(ROOT, "node_modules", `${spec}.js`))) return next(`${spec}.js`, ctx);
    return next(spec, ctx);
  },
  load(url, ctx, next) {
    if (!/\.tsx?$/.test(url)) return next(url, ctx);
    const src = readFileSync(fileURLToPath(url), "utf8");
    const { outputText } = ts.transpileModule(src, { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } });
    return { format: "module", source: outputText, shortCircuit: true };
  },
});
