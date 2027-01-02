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
  filter: (src) => !src.endsWith(".md"),
});
// Euler font extension, also stored locally: the loader resolves
// [fonts]/mathjax-euler-font-extension/chtml.js under public/fonts/.
const euler = dirname(require.resolve("@mathjax/mathjax-euler-font-extension/package.json"));
rmSync("public/fonts", { recursive: true, force: true });
cpSync(euler, "public/fonts/mathjax-euler-font-extension", {
  recursive: true,
  filter: (src) => !src.endsWith(".md") && !src.includes("/examples/"),
});
// Default New Computer Modern font, also local: with loader
// paths.fonts pointing at public/fonts/, MathJax resolves the
// default font package there too.
const newcm = dirname(require.resolve("@mathjax/mathjax-newcm-font/package.json"));
cpSync(newcm, "public/fonts/mathjax-newcm-font", {
  recursive: true,
  filter: (src) => !src.endsWith(".md") && !src.includes("/examples/"),
});
console.log("mathjax + euler + newcm fonts copied to public/");
