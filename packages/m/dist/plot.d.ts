import type { Ast } from "./ast.ts";
import type { PlotPoint } from "./schema.ts";
export declare const PLOT_Y_LIMIT = 10;
export declare function containsTrigFunction(a: Ast): boolean;
export declare function samplePlot(a: Ast, v: string): (PlotPoint | null)[];
