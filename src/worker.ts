// Worker: computation only. The budget is not set on
// computation stages; it is the UI rendering time per
// section, measured by the page clock from the placeholder
// (Input plus blank dummy sections) to the reveal. This
// Worker therefore disables the library time budget, posts
// a full Result as soon as it exists, and posts partial
// information (digit count etc.) flagged as partial: the
// page holds it behind the throbber until the section's
// 5s of UI time has elapsed, then reveals it. If nothing
// has been posted by then, the page terminates this Worker
// and asks a fresh one for the partial fallback.
import m from "m";

type Message =
  | string
  | { type: "partial"; query: string }
  | { type: "constant"; bits: number; part: string }
  | { type: "prime-evaluate"; bits: number; parts: Record<string, string>; query: string };

function run(query: string): void {
  m.setTimeBudgetMs(null);
  const post = (result: unknown, partial: boolean): void =>
    (self as unknown as Worker).postMessage({ result, done: true, partial });
  const full = m.evaluate(query);
  const budgetError =
    !full.ok && full.pods.some((pod) => pod.title === "Error" && pod.text.includes("budget"));
  // Split partial sections (digit count etc. without a
  // Result) are partial information, held by the page until
  // the UI budget elapses.
  const incomplete =
    full.ok &&
    full.pods.some((pod) => pod.title === "Number of digits") &&
    !full.pods.some((pod) => pod.title === "Result");
  if (!budgetError && !incomplete) {
    post(full, false);
    return;
  }
  if (incomplete) {
    post(full, true);
  } else {
    m.setFactorialPartialOnly(true);
    try {
      const partial = m.evaluate(query);
      post(partial.ok && partial.pods.length > 1 ? partial : full, true);
    } finally {
      m.setFactorialPartialOnly(false);
    }
  }
  // Keep genuinely trialling the leading-digit computation
  // for the rest of the UI budget; the page terminates this
  // Worker when it reveals the partial sections.
  try {
    m.trialLeadingDigits(Infinity);
  } catch {
    // Terminated by the page, or out of memory at huge
    // precision: the partial sections are already posted.
  }
}

self.onmessage = (e: MessageEvent<Message>) => {
  const data = e.data;
  if (typeof data === "string") {
    run(data);
  } else if (data.type === "partial") {
    // Partial information only, for the page's UI-budget
    // fallback: show whatever can be shown.
    m.setTimeBudgetMs(null);
    m.setFactorialPartialOnly(true);
    try {
      (self as unknown as Worker).postMessage({
        result: m.evaluate(data.query),
        done: true,
        partial: true,
      });
    } finally {
      m.setFactorialPartialOnly(false);
    }
  } else if (data.type === "constant") {
    (self as unknown as Worker).postMessage({
      part: data.part,
      value: m.computeConstantPart(data.bits, data.part).toString(),
    });
  } else {
    const parts: Record<string, bigint> = {};
    for (const [part, value] of Object.entries(data.parts)) parts[part] = BigInt(value);
    m.primeConstantParts(data.bits, parts);
    run(data.query);
  }
};
