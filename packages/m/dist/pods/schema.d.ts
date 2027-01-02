import { z } from "zod";
export declare const plotPointSchema: z.ZodObject<{
    x: z.ZodNumber;
    y: z.ZodNumber;
}, z.core.$strip>;
export declare const podSchema: z.ZodObject<{
    title: z.ZodString;
    tex: z.ZodString;
    text: z.ZodString;
    plot: z.ZodOptional<z.ZodArray<z.ZodNullable<z.ZodObject<{
        x: z.ZodNumber;
        y: z.ZodNumber;
    }, z.core.$strip>>>>;
    note: z.ZodOptional<z.ZodString>;
    noteTex: z.ZodOptional<z.ZodArray<z.ZodString>>;
    noteInline: z.ZodOptional<z.ZodBoolean>;
    details: z.ZodOptional<z.ZodArray<z.ZodString>>;
}, z.core.$strip>;
export declare const casResultSchema: z.ZodObject<{
    ok: z.ZodBoolean;
    pods: z.ZodArray<z.ZodObject<{
        title: z.ZodString;
        tex: z.ZodString;
        text: z.ZodString;
        plot: z.ZodOptional<z.ZodArray<z.ZodNullable<z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
        }, z.core.$strip>>>>;
        note: z.ZodOptional<z.ZodString>;
        noteTex: z.ZodOptional<z.ZodArray<z.ZodString>>;
        noteInline: z.ZodOptional<z.ZodBoolean>;
        details: z.ZodOptional<z.ZodArray<z.ZodString>>;
    }, z.core.$strip>>;
    error: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export type PlotPoint = z.infer<typeof plotPointSchema>;
export type Pod = z.infer<typeof podSchema>;
export type CasResult = z.infer<typeof casResultSchema>;
/** Validate an unknown value as a CasResult; throws ZodError if not. */
export declare function parseCasResult(value: unknown): CasResult;
