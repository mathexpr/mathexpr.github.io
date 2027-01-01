// src/main.ts
var form = document.querySelector("#form");
var input = document.querySelector("#input");
var podsEl = document.querySelector("#pods");
var worker = null;
var timer;
function spawnWorker() {
  worker?.terminate();
  worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  return worker;
}
function render(result) {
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
    if (pod.plot) {
      const ys = pod.plot.map((pt) => pt.y);
      const ymin = Math.min(...ys, 0), ymax = Math.max(...ys, 0);
      const W = 640, H = 320, pad = 24;
      const sx = (x) => pad + (x + 5) / 10 * (W - 2 * pad);
      const sy = (y) => H - pad - (y - ymin) / (ymax - ymin || 1) * (H - 2 * pad);
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.setAttribute("style", "width:100%;height:auto");
      const line = (x1, y1, x2, y2, stroke) => {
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
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", pod.plot.map((pt, i) => `${i ? "L" : "M"}${sx(pt.x).toFixed(1)},${sy(pt.y).toFixed(1)}`).join(" "));
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", "#36c");
      path.setAttribute("stroke-width", "2");
      svg.append(path);
      section.append(svg);
    }
    podsEl.append(section);
  }
  if (typeof MathJax !== "undefined")
    MathJax.typesetPromise([podsEl]);
}
function run(query) {
  const w = spawnWorker();
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    spawnWorker();
    render({ ok: false, pods: [{ title: "Error", tex: "\\text{computation timed out}", text: "computation timed out" }] });
  }, 5000);
  w.onmessage = (e) => {
    window.clearTimeout(timer);
    render(e.data);
  };
  w.onerror = () => {
    window.clearTimeout(timer);
    render({ ok: false, pods: [{ title: "Error", tex: "\\text{worker error}", text: "worker error" }] });
  };
  w.postMessage(query);
}
function updateTitle() {
  const q = input.value.trim();
  document.title = q ? `${q} - Math` : "Math";
}
input.addEventListener("input", updateTitle);
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const q = input.value.trim();
  if (!q)
    return;
  history.replaceState(null, "", `?i=${encodeURIComponent(q)}`);
  run(q);
});
var initial = new URLSearchParams(location.search).get("i");
if (initial) {
  input.value = initial;
  run(initial);
}
updateTitle();
