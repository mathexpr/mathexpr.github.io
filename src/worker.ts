import { evaluate } from "./index.ts";

self.onmessage = (e: MessageEvent<string>) => {
  (self as unknown as Worker).postMessage(evaluate(e.data));
};
