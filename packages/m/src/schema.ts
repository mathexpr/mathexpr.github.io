// Zod schema for the m.evaluate() JSON result. This is the contract
// between the m module and its consumers (the SPA renders exactly
// this JSON): evaluate() validates its own output against the schema
// before returning, and consumers can validate with casResultSchema.
import { z } from "zod";

export const plotPointSchema = z.object({
  x: z.number(),
  y: z.number(),
});

export const podSchema = z.object({
  title: z.string(),
  tex: z.string(),
  text: z.string(),
  plot: z.array(plotPointSchema).optional(),
});

export const casResultSchema = z.object({
  ok: z.boolean(),
  pods: z.array(podSchema),
  error: z.string().optional(),
});

export type PlotPoint = z.infer<typeof plotPointSchema>;
export type Pod = z.infer<typeof podSchema>;
export type CasResult = z.infer<typeof casResultSchema>;

/** Validate an unknown value as a CasResult; throws ZodError if not. */
export function parseCasResult(value: unknown): CasResult {
  return casResultSchema.parse(value);
}
