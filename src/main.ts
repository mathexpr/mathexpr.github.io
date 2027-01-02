import type { CasResult } from "m";
import { createActor } from "xstate";
import { spaMachine } from "./state.ts";
import { podTitle, translateAnnotation, ui, type Lang } from "./i18n.ts";

declare const MathJax:
  | {
      typesetPromise: (elements?: HTMLElement[]) => Promise<void>;
    }
  | undefined;

const form = document.querySelector<HTMLFormElement>("#form")!;
const input = document.querySelector<HTMLInputElement>("#input")!;
const podsEl = document.querySelector<HTMLElement>("#pods")!;

// Language: ?lang=en (default) or ?lang=ja; title stays "Math".
// Navigation never reloads the page: submit, example links, the
// language switcher, and back/forward all go through pushState,
// so text selection and page state survive every transition.
let lang: Lang = new URLSearchParams(location.search).get("lang") === "ja" ? "ja" : "en";
let lastResult: CasResult | null = null;
function applyLang(): void {
  document.documentElement.lang = lang;
  document.querySelector("#compute")!.textContent = ui[lang].compute;
  document.querySelector("#examples-label")!.textContent = ui[lang].examples;
  input.setAttribute("aria-label", ui[lang].expression);
  languageSelect.value = lang;
  languageSelect.setAttribute("aria-label", ui[lang].language);
  for (const a of document.querySelectorAll<HTMLAnchorElement>(".examples a[href]")) {
    const url = new URL(a.href, location.href);
    a.href = canonicalSearch(url.searchParams.get("input"), lang) || location.pathname;
  }
}
// Canonical query: lang is always last. The top page carries no
// lang=en; with input present, lang is always appended
// (?input=...&lang=en), lang last.
// OAuth-style percent-encoding: only RFC 3986 unreserved
// characters (A-Z a-z 0-9 - . _ ~) stay literal; parentheses and
// everything else are always percent-encoded.
const strictEncode = (value: string): string =>
  encodeURIComponent(value).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`,
  );
const canonicalSearch = (i: string | null, l: Lang): string => {
  if (!i) return l === "ja" ? "?lang=ja" : "";
  return `?input=${strictEncode(i)}&lang=${l}`;
};
const initialI = new URLSearchParams(location.search).get("input");
if (location.search !== canonicalSearch(initialI, lang))
  history.replaceState(null, "", canonicalSearch(initialI, lang) || location.pathname);
// Language switcher: a dropdown at the bottom of the page.
const languageSelect = document.querySelector<HTMLSelectElement>("#language-select")!;
languageSelect.addEventListener("change", () => {
  const next: Lang = languageSelect.value === "ja" ? "ja" : "en";
  navigate(input.value.trim() || null, next, true);
});
// Example links navigate without reloading.
for (const a of document.querySelectorAll<HTMLAnchorElement>(".examples a[href]")) {
  a.addEventListener("click", (e) => {
    e.preventDefault();
    const url = new URL(a.href, location.href);
    navigate(url.searchParams.get("input"), lang, true);
  });
}
window.addEventListener("popstate", () => {
  const params = new URLSearchParams(location.search);
  navigate(params.get("input"), params.get("lang") === "ja" ? "ja" : "en", false);
});

let worker: Worker | null = null;
let timer: number | undefined;

function spawnWorker(): Worker {
  worker?.terminate();
  worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  return worker;
}

function render(result: CasResult): void {
  lastResult = result;
  podsEl.replaceChildren();
  for (const pod of result.pods) {
    const section = document.createElement("section");
    section.className = "pod";
    const h = document.createElement("h2");
    h.textContent = podTitle(pod.title, lang);
    const body = document.createElement("div");
    body.className = "pod-body";
    body.textContent = `\\[${translateAnnotation(pod.tex, lang)}\\]`;
    section.append(h, body);
    if (pod.noteTex?.length) {
      // Supplementary mathematics: small TeX lines under the body.
      for (const line of pod.noteTex) {
        const note = document.createElement("div");
        note.className = "pod-note pod-note-tex";
        note.textContent = `\\[${translateAnnotation(line, lang)}\\]`;
        section.append(note);
      }
    } else if (pod.note) {
      // Supplementary information: small plain text, not TeX.
      const note = document.createElement("div");
      note.className = "pod-note";
      note.textContent = translateAnnotation(pod.note, lang);
      section.append(note);
    }
    if (pod.details?.length) {
      // Step-by-step solution: a full-width details disclosure,
      // each step typeset on its own line.
      const details = document.createElement("details");
      details.className = "pod-details";
      const summary = document.createElement("summary");
      summary.textContent = ui[lang].stepByStep;
      details.append(summary);
      const list = document.createElement("ol");
      for (const step of pod.details) {
        const item = document.createElement("li");
        item.className = "pod-step";
        item.textContent = `\\[${translateAnnotation(step, lang)}\\]`;
        list.append(item);
      }
      details.append(list);
      section.append(details);
    }
    if (pod.plot) {
      // Null entries break the curve (tan(x) asymptotes): draw one
      // path per segment between breaks.
      const ys = pod.plot.flatMap((pt) => (pt ? [pt.y] : []));
      const ymin = Math.min(...ys, 0),
        ymax = Math.max(...ys, 0);
      const W = 640,
        H = 320,
        pad = 24;
      const sx = (x: number) => pad + ((x + 5) / 10) * (W - 2 * pad);
      const sy = (y: number) => H - pad - ((y - ymin) / (ymax - ymin || 1)) * (H - 2 * pad);
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.setAttribute("style", "width:100%;height:auto");
      const line = (x1: number, y1: number, x2: number, y2: number, stroke: string) => {
        const el = document.createElementNS("http://www.w3.org/2000/svg", "line");
        el.setAttribute("x1", `${x1}`);
        el.setAttribute("y1", `${y1}`);
        el.setAttribute("x2", `${x2}`);
        el.setAttribute("y2", `${y2}`);
        el.setAttribute("stroke", stroke);
        svg.append(el);
      };
      line(sx(-5), sy(0), sx(5), sy(0), "#999");
      line(sx(0), pad, sx(0), H - pad, "#999");
      let segment: { x: number; y: number }[] = [];
      const flush = () => {
        if (segment.length < 2) {
          segment = [];
          return;
        }
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute(
          "d",
          segment
            .map((pt, i) => `${i ? "L" : "M"}${sx(pt.x).toFixed(1)},${sy(pt.y).toFixed(1)}`)
            .join(" "),
        );
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", "#36c");
        path.setAttribute("stroke-width", "2");
        svg.append(path);
        segment = [];
      };
      for (const pt of pod.plot) {
        if (pt === null) flush();
        else segment.push(pt);
      }
      flush();
      section.append(svg);
    }
    podsEl.append(section);
  }
  if (typeof MathJax !== "undefined") void MathJax.typesetPromise([podsEl]);
}

const actor = createActor(spaMachine).start();
actor.subscribe((snapshot) => {
  if ((snapshot.matches("done") || snapshot.matches("error")) && snapshot.context.result) {
    render(snapshot.context.result);
  }
});

function run(query: string): void {
  actor.send({ type: "SUBMIT", query });
  const w = spawnWorker();
  window.clearTimeout(timer);
  // Hard timeout: terminate and respawn so no input can freeze the page.
  timer = window.setTimeout(() => {
    spawnWorker();
    actor.send({ type: "TIMEOUT" });
  }, 5000);
  w.onmessage = (e: MessageEvent<CasResult>) => {
    window.clearTimeout(timer);
    if (actor.getSnapshot().context.query === query) {
      actor.send({ type: "RESULT", result: e.data });
    }
  };
  w.onerror = () => {
    window.clearTimeout(timer);
    actor.send({ type: "WORKER_ERROR" });
  };
  w.postMessage(query);
}

function updateTitle(): void {
  const q = input.value.trim();
  document.title = q ? `${q} - Math` : "Math";
}

input.addEventListener("input", updateTitle);

// In-page navigation: update URL, language, and pods in place.
function navigate(q: string | null, nextLang: Lang, push: boolean): void {
  const langChanged = nextLang !== lang;
  lang = nextLang;
  if (push) history.pushState(null, "", canonicalSearch(q, lang) || location.pathname);
  applyLang();
  if (q) {
    input.value = q;
    updateTitle();
    if (langChanged && lastResult && actor.getSnapshot().context.query === q) render(lastResult);
    else run(q);
  } else {
    input.value = "";
    podsEl.replaceChildren();
    lastResult = null;
    updateTitle();
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = input.value.trim();
  if (!q) return;
  navigate(q, lang, true);
});

applyLang();
const initial = new URLSearchParams(location.search).get("input");
if (initial) {
  input.value = initial;
  run(initial);
}
updateTitle();
// Offline: cache the app shell and MathJax so the page keeps
// working with the network disconnected.
if ("serviceWorker" in navigator) void navigator.serviceWorker.register("sw.js");
