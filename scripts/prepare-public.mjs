// Store MathJax locally in the project: copy the mathjax npm
// package into public/mathjax so it is served from this site,
// never from a CDN.
import { cpSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";

const require = createRequire(import.meta.url);
const pkg = dirname(require.resolve("mathjax/package.json"));
rmSync("public/mathjax", { recursive: true, force: true });
cpSync(pkg, "public/mathjax", {
  recursive: true,
  filter: (src) => !src.endsWith(".md") && !src.includes("/sre/"),
});
console.log("mathjax copied to public/mathjax");
