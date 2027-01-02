"use client";

// Next.js (React) front end: a wrapper around m.evaluate() running
// in a Web Worker. Navigation never reloads the page: submit,
// example links, the language switcher, and back/forward all go
// through pushState, so text selection survives every transition.
import type { CasResult, Pod } from "m";
import { useCallback, useEffect, useRef, useState } from "react";
import { podTitle, translateAnnotation, ui, type Lang } from "../src/i18n.ts";

declare const MathJax:
  | {
      typesetPromise: (elements?: HTMLElement[]) => Promise<void>;
      startup?: { promise: Promise<void> };
    }
  | undefined;

const EXAMPLES = [
  "(10^100)!",
  "ax^3+bx^2+cx+d=0",
  "(a+b)^2",
  "sqrt(2)",
  "i^i",
  "[[1,2],[3,4]]",
  "sin(x)",
  "1001",
  "1,1,2,3,5,8,...",
  "y''=-y",
];

// OAuth-style percent-encoding: only RFC 3986 unreserved
// characters (A-Z a-z 0-9 - . _ ~) stay literal; parentheses and
// everything else are always percent-encoded. lang is always
// last; the top page carries no l=en.
const strictEncode = (value: string): string =>
  encodeURIComponent(value)
    .replaceAll("%20", "+")
    .replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`);
// With i, l is always present and last. On the top page, an
// explicitly specified/switched l stays (even l=en); an
// unspecified l defaults to en without redirecting to ?l=en.
const canonicalSearch = (i: string | null, l: Lang, explicitLang = false): string => {
  if (!i) return explicitLang || l === "ja" ? `?l=${l}` : "";
  return `?i=${strictEncode(i)}&l=${l}`;
};

function Plot({ pod }: { pod: Pod }) {
  const plot = pod.plot!;
  const ys = plot.flatMap((pt) => (pt ? [pt.y] : []));
  const ymin = Math.min(...ys, 0),
    ymax = Math.max(...ys, 0);
  const W = 640,
    H = 320,
    pad = 24;
  const sx = (x: number) => pad + ((x + 5) / 10) * (W - 2 * pad);
  const sy = (y: number) => H - pad - ((y - ymin) / (ymax - ymin || 1)) * (H - 2 * pad);
  const segments: string[] = [];
  let segment: { x: number; y: number }[] = [];
  const flush = () => {
    if (segment.length >= 2)
      segments.push(
        segment
          .map((pt, i) => `${i ? "L" : "M"}${sx(pt.x).toFixed(1)},${sy(pt.y).toFixed(1)}`)
          .join(" "),
      );
    segment = [];
  };
  for (const pt of plot) {
    if (pt === null) flush();
    else segment.push(pt);
  }
  flush();
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", height: "auto" }}>
      <line x1={sx(-5)} y1={sy(0)} x2={sx(5)} y2={sy(0)} stroke="#999" />
      <line x1={sx(0)} y1={pad} x2={sx(0)} y2={H - pad} stroke="#999" />
      {segments.map((d, i) => (
        <path key={i} d={d} fill="none" stroke="#36c" strokeWidth="2" />
      ))}
    </svg>
  );
}

export default function Page() {
  const [lang, setLang] = useState<Lang>("en");
  const [input, setInput] = useState("");
  const [shown, setShown] = useState("");
  const [result, setResult] = useState<CasResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [animating, setAnimating] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const queryRef = useRef<string | null>(null);
  const podsRef = useRef<HTMLElement | null>(null);

  const spawnWorker = useCallback((): Worker => {
    workerRef.current?.terminate();
    const w = new Worker("worker.js", { type: "module" });
    workerRef.current = w;
    return w;
  }, []);

  const run = useCallback(
    (query: string) => {
      queryRef.current = query;
      // The budget is the UI rendering time for the section:
      // 5s on the page clock from this placeholder to the
      // reveal, whatever the computation stages do.
      const uiStartedAt = performance.now();
      const UI_BUDGET_MS = 5000;
      // Immediate placeholder: Input section plus two blank dummy
      // sections; header pulse starts only if not instant.
      setResult({
        ok: true,
        pods: [
          {
            title: "Input",
            tex: query
              .replace(/\^\(([^)]*)\)/g, "^{($1)}")
              .replace(/\^(\d+)/g, "^{$1}")
              .replace(/\^([a-zA-Z])/g, "^{$1}")
              .replace(/\*/g, "\\cdot "),
            text: query,
          },
          { title: "", tex: "", text: "" },
          { title: "", tex: "", text: "" },
        ],
      });
      setLoading(true);
      setAnimating(false);
      const animTimer = window.setTimeout(() => {
        if (queryRef.current === query) setAnimating(true);
      }, 200);
      const w = spawnWorker();
      window.clearTimeout(timerRef.current);
      // On timeout or Worker error, whatever information can
      // be shown is shown: a fresh Worker computes the partial
      // fallback (digit count etc.) and only when even that
      // yields nothing is an Error section displayed.
      const showPartialFallback = () => {
        if (queryRef.current !== query) return;
        const fallback = spawnWorker();
        const giveUp = () => {
          if (queryRef.current !== query) return;
          window.clearTimeout(animTimer);
          setLoading(false);
          setAnimating(false);
          setResult((prev) => ({
            ok: false,
            pods: [
              ...(prev?.pods.filter((pod) => pod.title !== "") ?? []),
              { title: "Error", tex: "\\text{timeout}", text: "timeout" },
            ],
          }));
        };
        timerRef.current = window.setTimeout(giveUp, 2000);
        fallback.onmessage = (e: MessageEvent<{ result: CasResult; done: boolean }>) => {
          if (queryRef.current !== query || !e.data.done) return;
          window.clearTimeout(timerRef.current);
          if (e.data.result.ok && e.data.result.pods.length > 1) {
            window.clearTimeout(animTimer);
            setResult(e.data.result);
            setLoading(false);
            setAnimating(false);
          } else giveUp();
        };
        fallback.onerror = giveUp;
        fallback.postMessage({ type: "partial", query });
      };
      // UI budget: if no Result has been revealed within 5s
      // of rendering time, fall back to partial information.
      timerRef.current = window.setTimeout(showPartialFallback, UI_BUDGET_MS);
      w.onmessage = (e: MessageEvent<{ result: CasResult; done: boolean; partial?: boolean }>) => {
        if (queryRef.current !== query) return;
        // While the attempt runs, only the Input section and
        // the blank dummy sections may be on screen.
        if (!e.data.done) return;
        const reveal = () => {
          if (queryRef.current !== query) return;
          window.clearTimeout(animTimer);
          setResult(e.data.result);
          setLoading(false);
          setAnimating(false);
          // The attempt is over; stop any background trial.
          spawnWorker();
        };
        window.clearTimeout(timerRef.current);
        // Partial sections are revealed only once the
        // section's 5s of UI time has elapsed, even when the
        // computation gave up earlier; a full Result is
        // revealed as soon as it exists.
        const remaining = uiStartedAt + UI_BUDGET_MS - performance.now();
        if (e.data.partial && remaining > 0)
          timerRef.current = window.setTimeout(reveal, remaining);
        else reveal();
      };
      w.onerror = () => {
        window.clearTimeout(timerRef.current);
        showPartialFallback();
      };
      // Huge (10^e)!: generate the four independent atanh constant
      // parts in parallel Workers, then prime the evaluating Worker.
      const pow = /^\((\d+)\^(\d+)\)!$/.exec(query.trim());
      const baseDigits = pow ? pow[1]!.length : 0;
      const exponent = pow ? Number(pow[2]) : 0;
      const approxDigits =
        exponent *
        (baseDigits -
          1 +
          Math.log10(Number(pow?.[1]?.slice(0, 15) ?? 1)) -
          (Math.min(baseDigits, 15) - 1));
      if (approxDigits > 11070 && approxDigits <= 1000000) {
        const L = Math.floor(approxDigits * Math.log2(10)) + 1;
        const bits =
          pow?.[1] === "10"
            ? Math.ceil(exponent * Math.log2(10)) + 300
            : L + Math.ceil(Math.log2(L + 300)) + 300;
        const partNames =
          pow?.[1] === "10"
            ? ["u251", "u449", "u4801", "u8749"]
            : ["u251", "u449", "u4801", "u8749", "pi"];
        const parts: Record<string, string> = {};
        let remaining = partNames.length;
        for (const part of partNames) {
          const sub = new Worker("worker.js", { type: "module" });
          sub.onmessage = (ev: MessageEvent<{ part: string; value: string }>) => {
            parts[ev.data.part] = ev.data.value;
            sub.terminate();
            if (--remaining === 0 && queryRef.current === query)
              w.postMessage({ type: "prime-evaluate", bits, parts, query });
          };
          sub.onerror = () => {
            sub.terminate();
            if (--remaining === 0 && queryRef.current === query) w.postMessage(query);
          };
          sub.postMessage({ type: "constant", bits, part });
        }
      } else {
        w.postMessage(query);
      }
    },
    [spawnWorker],
  );

  const navigate = useCallback(
    (q: string | null, nextLang: Lang, push: boolean, explicitLang = false) => {
      setLang(nextLang);
      setShown(q ?? "");
      if (push)
        history.pushState(
          null,
          "",
          canonicalSearch(q, nextLang, explicitLang) || location.pathname,
        );
      if (q) {
        setInput(q);
        document.title = `${q} - Math`;
        if (queryRef.current !== q) run(q);
      } else {
        setInput("");
        setResult(null);
        queryRef.current = null;
      }
    },
    [run],
  );

  // Initial state from the URL; canonicalize the query in place.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const initialLang: Lang = params.get("l") === "ja" ? "ja" : "en";
    const initial = params.get("i");
    const explicit = params.has("l");
    if (location.search !== canonicalSearch(initial, initialLang, explicit))
      history.replaceState(
        null,
        "",
        canonicalSearch(initial, initialLang, explicit) || location.pathname,
      );
    navigate(initial, initialLang, false, explicit);
    const onPop = () => {
      const p = new URLSearchParams(location.search);
      navigate(p.get("i"), p.get("l") === "ja" ? "ja" : "en", false, p.has("l"));
    };
    window.addEventListener("popstate", onPop);
    // Offline: cache the app shell and MathJax locally.
    if ("serviceWorker" in navigator) void navigator.serviceWorker.register("sw.js");
    return () => window.removeEventListener("popstate", onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const q = input.trim();
    document.title = q ? `${q} - Math` : "Math";
  }, [input]);

  // Typeset after every render; MathJax loads async from the
  // local copy, so wait for it (and its startup) instead of
  // leaving raw LaTeX on the page after navigation.
  useEffect(() => {
    if (!result) return;
    let cancelled = false;
    const typeset = async () => {
      for (let i = 0; i < 200 && typeof MathJax === "undefined"; i++)
        await new Promise((r) => setTimeout(r, 50));
      if (cancelled || typeof MathJax === "undefined") return;
      await MathJax.startup?.promise;
      if (!cancelled && podsRef.current) await MathJax.typesetPromise([podsRef.current]);
    };
    void typeset();
    return () => {
      cancelled = true;
    };
  }, [result, lang]);

  return (
    <>
      <h1 className="text-center text-[2em] font-bold my-[0.67em]">Math</h1>
      <form
        id="form"
        className="relative left-1/2 -translate-x-1/2 rounded-lg bg-gradient-to-r from-rose-500 via-amber-400 to-sky-500 p-[2px]"
        onSubmit={(e) => {
          e.preventDefault();
          const q = input.trim();
          if (q) navigate(q, lang, true);
        }}
      >
        <input
          id="input"
          className="w-full rounded-md bg-white py-3 pr-16 pl-5 text-[1.2rem] font-[inherit] outline-none"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          aria-label={ui[lang].expression}
          autoComplete="off"
        />
        <button
          id="compute"
          type="submit"
          aria-label={ui[lang].compute}
          className="absolute top-1/2 right-3 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md bg-gradient-to-r from-rose-500 via-amber-400 to-sky-500"
        >
          <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
            <rect x="5" y="6" width="10" height="3" rx="1.5" fill="white" />
            <rect x="5" y="11" width="10" height="3" rx="1.5" fill="white" />
          </svg>
        </button>
      </form>
      <p className="examples text-[#555] my-4">
        <span id="examples-label">{ui[lang].examples}</span>:{" "}
        {EXAMPLES.map((ex, i) => (
          <span key={ex}>
            {i > 0 && ", "}
            <a
              href={canonicalSearch(ex, lang)}
              onClick={(e) => {
                e.preventDefault();
                navigate(ex, lang, true);
              }}
            >
              {ex}
            </a>
          </span>
        ))}
      </p>
      <main id="pods" ref={podsRef} className={loading && animating ? "loading-anim" : ""}>
        {(result?.pods ?? []).map((pod, i) => (
          <section
            key={`${shown}-${lang}-${pod.title}-${i}`}
            className={`pod${loading ? " pod-placeholder" : ""}${pod.title === "" ? " pod-dummy" : ""}`}
          >
            <h2>{pod.title ? `${podTitle(pod.title, lang)}:` : "\u00a0"}</h2>
            <div className="pod-body">
              {`\\[${translateAnnotation(pod.tex, lang)}\\]`}
              {pod.noteInline && pod.note ? (
                <span className="pod-note pod-note-inline">
                  {" "}
                  {translateAnnotation(pod.note, lang)}
                </span>
              ) : null}
            </div>
            {pod.noteTex?.length
              ? pod.noteTex.map((line, j) => (
                  <div key={j} className="pod-note pod-note-tex">
                    {translateAnnotation(line, lang)}
                  </div>
                ))
              : pod.note &&
                !pod.noteInline && (
                  <div className="pod-note">{translateAnnotation(pod.note, lang)}</div>
                )}
            {pod.details?.length ? (
              <details key={`${shown}-${lang}`} className="pod-details">
                <summary>{ui[lang].stepByStep}</summary>
                <ol>
                  {pod.details.map((step, j) => {
                    // WA-like: explanation on its own line, the
                    // transformed equation on the next line.
                    const m = /^\\text\{([^}]*)\}\s*(.*)$/s.exec(step);
                    const label = m?.[1]?.trim();
                    const formula = m ? m[2] : step;
                    return (
                      <li key={j} className="pod-step">
                        {label ? (
                          <div className="pod-step-label">{translateAnnotation(label, lang)}</div>
                        ) : null}
                        {formula ? (
                          <div className="pod-step-formula">
                            {`\\[${translateAnnotation(formula, lang)}\\]`}
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ol>
              </details>
            ) : null}
            {pod.plot ? <Plot pod={pod} /> : null}
          </section>
        ))}
      </main>
      <footer className="text-[#555] my-8 text-sm flex items-center justify-center gap-2">
        <select
          id="language-select"
          aria-label={ui[lang].language}
          value={lang}
          onChange={(e) =>
            navigate(shown || null, e.target.value === "ja" ? "ja" : "en", true, true)
          }
        >
          <option value="en">English</option>
          <option value="ja">日本語</option>
        </select>
      </footer>
    </>
  );
}
