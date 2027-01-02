// The SPA input box is a wrapper around m.evaluate(): the worker runs
// it off the main thread and posts back the JSON result pods.
// Constant parts for huge factorials are computed in parallel
// Workers and primed into the evaluating Worker.
import m from "m";

type Message =
  | string
  | { type: "constant"; bits: number; part: string }
  | { type: "prime-evaluate"; bits: number; parts: Record<string, string>; query: string };

self.onmessage = (e: MessageEvent<Message>) => {
  const data = e.data;
  if (typeof data === "string") {
    // Stream sections: partial information first, then the full
    // result; the page measures time per displayed section.
    m.setFactorialPartialOnly(true);
    const partial = m.evaluate(data);
    m.setFactorialPartialOnly(false);
    (self as unknown as Worker).postMessage({ result: partial, done: false });
    (self as unknown as Worker).postMessage({ result: m.evaluate(data), done: true });
  } else if (data.type === "constant") {
    (self as unknown as Worker).postMessage({
      part: data.part,
      value: m.computeConstantPart(data.bits, data.part).toString(),
    });
  } else {
    const parts: Record<string, bigint> = {};
    for (const [part, value] of Object.entries(data.parts)) parts[part] = BigInt(value);
    m.primeConstantParts(data.bits, parts);
    (self as unknown as Worker).postMessage({ result: m.evaluate(data.query), done: true });
  }
};
