// SPA state machine (xstate): idle -> computing -> done | error.
// The machine owns no computation; main.ts performs the worker I/O
// and reports outcomes back as events.
import { assign, createMachine } from "xstate";
import type { CasResult } from "m";

export interface SpaContext {
  query: string;
  result: CasResult | null;
}

export type SpaEvent =
  | { type: "SUBMIT"; query: string }
  | { type: "RESULT"; result: CasResult }
  | { type: "TIMEOUT" }
  | { type: "WORKER_ERROR" };

const errorResult = (message: string): CasResult => ({
  ok: false,
  pods: [{ title: "Error", tex: `\\text{${message}}`, text: message }],
});

export const spaMachine = createMachine({
  types: {} as { context: SpaContext; events: SpaEvent },
  id: "spa",
  initial: "idle",
  context: { query: "", result: null },
  on: {
    SUBMIT: {
      target: ".computing",
      actions: assign({ query: ({ event }) => event.query, result: null }),
    },
  },
  states: {
    idle: {},
    computing: {
      on: {
        RESULT: {
          target: "done",
          actions: assign({ result: ({ event }) => event.result }),
        },
        TIMEOUT: {
          target: "error",
          actions: assign({ result: () => errorResult("computation timed out") }),
        },
        WORKER_ERROR: {
          target: "error",
          actions: assign({ result: () => errorResult("worker error") }),
        },
      },
    },
    done: {},
    error: {},
  },
});
