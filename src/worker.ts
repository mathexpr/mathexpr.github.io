// The SPA input box is a wrapper around m.evaluate(): the worker runs
// it off the main thread and posts back the JSON result pods.
import m from "m";

self.onmessage = (e: MessageEvent<string>) => {
  (self as unknown as Worker).postMessage(m.evaluate(e.data));
};
