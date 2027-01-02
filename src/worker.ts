// Worker: the Result section is attempted first, within the
// time budget. Nothing is posted while that attempt runs, so
// the page shows only the Input section and blank dummy
// sections (the throbber). Partial information such as the
// digit count is computed and posted only after the budget
// has expired and the Result is confirmed unshowable; showing
// partial sections first and trialling afterwards would put
// real sections on screen during the animation.
import m from "m";

type Message =
  | string
  | { type: "partial"; query: string }
  | { type: "constant"; bits: number; part: string }
  | { type: "prime-evaluate"; bits: number; parts: Record<string, string>; query: string };

// Per-section time budget for the attempt, in milliseconds.
const BUDGET_MS = 4500;

function run(query: string): void {
  const started = performance.now();
  const post = (result: unknown): void =>
    (self as unknown as Worker).postMessage({ result, done: true });
  // Attempt the full computation first; post nothing yet.
  const full = m.evaluate(query);
  const budgetError =
    !full.ok && full.pods.some((pod) => pod.title === "Error" && pod.text.includes("budget"));
  // Split partial sections (digit count etc. without a Result)
  // mean the Result could not be produced; they may only be
  // revealed once the budget has actually been spent trying.
  const incomplete =
    full.ok &&
    full.pods.some((pod) => pod.title === "Number of digits") &&
    !full.pods.some((pod) => pod.title === "Result");
  if (!budgetError && !incomplete) {
    post(full);
    return;
  }
  // Spend the rest of the budget genuinely trialling the
  // leading-digit computation before giving up on the Result.
  const deadline = started + BUDGET_MS;
  if (performance.now() < deadline) {
    try {
      m.trialLeadingDigits(deadline);
    } catch {
      // Budget expired: the Result is confirmed unshowable.
    }
  }
  if (incomplete) {
    post(full);
    return;
  }
  // Only now compute the partial fallback and reveal it.
  m.setFactorialPartialOnly(true);
  try {
    const partial = m.evaluate(query);
    post(partial.ok && partial.pods.length > 1 ? partial : full);
  } finally {
    m.setFactorialPartialOnly(false);
  }
}

self.onmessage = (e: MessageEvent<Message>) => {
  const data = e.data;
  if (typeof data === "string") {
    run(data);
  } else if (data.type === "partial") {
    // Partial information only, for the page's timeout
    // fallback: show whatever can be shown.
    m.setFactorialPartialOnly(true);
    try {
      (self as unknown as Worker).postMessage({ result: m.evaluate(data.query), done: true });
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
