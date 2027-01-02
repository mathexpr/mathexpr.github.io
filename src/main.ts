import type { CasResult } from "m";
import { createActor } from "xstate";
import { spaMachine } from "./state.ts";

declare const MathJax:
  | {
      typesetPromise: (elements?: HTMLElement[]) => Promise<void>;
    }
  | undefined;

const form = document.querySelector<HTMLFormElement>("#form")!;
const input = document.querySelector<HTMLInputElement>("#input")!;
const podsEl = document.querySelector<HTMLElement>("#pods")!;

let worker: Worker | null = null;
let timer: number | undefined;

function spawnWorker(): Worker {
  worker?.terminate();
  worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  return worker;
}

function render(result: CasResult): void {
  podsEl.replaceChildren();
  for (const pod of result.pods) {
    const section = document.createElement("section");
    section.className = "pod";
    const h = document.createElement("h2");
    h.textContent = pod.title;
    const body = document.createElement("div");
    body.className = "pod-body";
    body.textContent = `\\[${pod.tex}\\]`;
    section.append(h, body);
    if (pod.noteTex?.length) {
      // Supplementary mathematics: small TeX lines under the body.
      for (const line of pod.noteTex) {
        const note = document.createElement("div");
        note.className = "pod-note pod-note-tex";
        note.textContent = `\\[${line}\\]`;
        section.append(note);
      }
    } else if (pod.note) {
      // Supplementary information: small plain text, not TeX.
      const note = document.createElement("div");
      note.className = "pod-note";
      note.textContent = pod.note;
      section.append(note);
    }
    if (pod.details?.length) {
      // Step-by-step solution: a full-width details disclosure,
      // each step typeset on its own line.
      const details = document.createElement("details");
      details.className = "pod-details";
      const summary = document.createElement("summary");
      summary.textContent = "Step-by-step solution";
      details.append(summary);
      const list = document.createElement("ol");
      for (const step of pod.details) {
        const item = document.createElement("li");
        item.className = "pod-step";
        item.textContent = `\\[${step}\\]`;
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

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = input.value.trim();
  if (!q) return;
  history.replaceState(null, "", `?i=${encodeURIComponent(q)}`);
  run(q);
});

const initial = new URLSearchParams(location.search).get("i");
if (initial) {
  input.value = initial;
  run(initial);
}
updateTitle();
