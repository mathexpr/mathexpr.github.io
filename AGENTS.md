# Instructions for coding agents

## Build and test commands

See `README.md` (Development) for the commands themselves; this section only adds what the README does not say.

- Tasks are Nx targets in `project.json` (root `math` project; `packages/m/project.json` for the `m` library). `package.json` scripts hold only `test*` and `mutate`; everything else is `pnpm exec nx <target>`.
- Dependencies are `^` ranges at their latest versions (`pnpm update --latest -r`; `pnpm outdated -r` must be empty). The one known peer warning is nx wanting TypeScript ^5.9 || ^6 while the project uses TypeScript 7.
- Verification runs where the change was made: `pnpm exec nx check`, `pnpm exec nx test`, and `pnpm exec nx e2e` when the front end is involved; report what ran and the counts.
- Inspect `git status` after Nx tasks: `build` generates `public/mathjax/`, `public/worker.js`, `.next/`, and `out/` (all gitignored).

## Gotchas

- Two layers: the private `m` module in `packages/m/` (pure TypeScript + bigint, no DOM/UI/MathJax) and the Next.js (React) front end in `app/`, statically exported for GitHub Pages. The front end imports only the public API of `m` (workspace dependency `"m": "workspace:*"`); computation runs in a Web Worker (`src/worker.ts`, bundled by bun to `public/worker.js`) with a hard timeout.
- MathJax is stored locally in the project: the `mathjax` npm package is copied to `public/mathjax/` by `scripts/prepare-public.mjs` at build time. Never load it (or anything else) from a CDN; the page must work offline after first load (service worker in `public/sw.js`, navigation by pushState only, never a reload).
- TypeScript is strict, including `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`; do not weaken compiler options to silence errors.
- The `m` module's tests mirror `packages/m/src/` file by file in `packages/m/test/` and import the sources directly. Expected values come from the specification and mathematical facts, never from the implementation's current output. Tests construct their own fixtures and must pass in a fresh worktree with no build behind them.
- The API docs in `packages/m/docs/` were generated once with TypeDoc; do not regenerate them.
- Public README and Pages are English only. Reports and consultation with yuuki are in Japanese.
