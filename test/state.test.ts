import { describe, expect, test } from "vitest";
import { createActor } from "xstate";
import { spaMachine } from "../src/state.ts";

describe("SPA state machine", () => {
  test("idle -> computing -> done", () => {
    const actor = createActor(spaMachine).start();
    expect(actor.getSnapshot().matches("idle")).toBe(true);
    actor.send({ type: "SUBMIT", query: "x^2" });
    expect(actor.getSnapshot().matches("computing")).toBe(true);
    expect(actor.getSnapshot().context.query).toBe("x^2");
    actor.send({ type: "RESULT", result: { ok: true, pods: [] } });
    expect(actor.getSnapshot().matches("done")).toBe(true);
    expect(actor.getSnapshot().context.result).toEqual({ ok: true, pods: [] });
  });
  test("timeout and worker error land in error with an Error pod", () => {
    const a = createActor(spaMachine).start();
    a.send({ type: "SUBMIT", query: "x" });
    a.send({ type: "TIMEOUT" });
    expect(a.getSnapshot().matches("error")).toBe(true);
    expect(a.getSnapshot().context.result!.pods[0]!.text).toBe("computation timed out");
    const b = createActor(spaMachine).start();
    b.send({ type: "SUBMIT", query: "x" });
    b.send({ type: "WORKER_ERROR" });
    expect(b.getSnapshot().context.result!.pods[0]!.text).toBe("worker error");
  });
  test("resubmit from done/error clears the previous result", () => {
    const actor = createActor(spaMachine).start();
    actor.send({ type: "SUBMIT", query: "x" });
    actor.send({ type: "RESULT", result: { ok: true, pods: [] } });
    actor.send({ type: "SUBMIT", query: "y" });
    const snap = actor.getSnapshot();
    expect(snap.matches("computing")).toBe(true);
    expect(snap.context.result).toBeNull();
    expect(snap.context.query).toBe("y");
  });
});
