// Worker: sections are attempted one at a time, top to bottom.
// Input is shown by the page immediately; here each computed
// section is posted cumulatively as soon as it is ready, and a
// failed full attempt never replaces sections already shown.
import m from "m";

type Message =
  | string
  | { type: "constant"; bits: number; part: string }
  | { type: "prime-evaluate"; bits: number; parts: Record<string, string>; query: string };

function run(query: string): void {
  const post = (result: unknown, done: boolean): void =>
    (self as unknown as Worker).postMessage({ result, done });
  m.setFactorialPartialOnly(true);
  const partial = m.evaluate(query);
  m.setFactorialPartialOnly(false);
  // Post sections one at a time, in order.
  for (let i = 1; i <= partial.pods.length; i++)
    post({ ok: true, pods: partial.pods.slice(0, i) }, false);
  const full = m.evaluate(query);
  if (full.ok) post(full, true);
  else post(partial, true);
}

self.onmessage = (e: MessageEvent<Message>) => {
  const data = e.data;
  if (typeof data === "string") {
    run(data);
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
