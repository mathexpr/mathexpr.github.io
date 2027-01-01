import type { Ast } from "./ast.ts";
import type { PlotPoint } from "./schema.ts";
export declare const PLOT_X_MIN = -5;
export declare const PLOT_X_MAX = 5;
export declare const PLOT_Y_LIMIT = 10;
export declare function containsTrigFunction(a: Ast): boolean;
export declare function samplePlot(a: Ast, v: string): (PlotPoint | null)[];
