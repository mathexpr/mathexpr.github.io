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
  // A null plot entry is a break in the curve (undefined value or
  // beyond the plotted y range, e.g. tan(x) at an asymptote);
  // consumers draw one path per segment between breaks.
  plot: z.array(plotPointSchema.nullable()).optional(),
  // Supplementary information, rendered as small plain text under
  // the main (TeX) body, e.g. digit counts for a huge factorial.
  note: z.string().optional(),
  // The same supplementary information as TeX lines, when it
  // contains mathematics (e.g. scientific notation); rendered
  // small under the body instead of the plain-text note.
  noteTex: z.array(z.string()).optional(),
  noteInline: z.boolean().optional(),
  // Step-by-step solution lines (TeX), rendered in a details
  // disclosure under the body, e.g. for differential equations.
  details: z.array(z.string()).optional(),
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
