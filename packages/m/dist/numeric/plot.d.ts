import type { Ast } from "../language/ast.ts";
import type { PlotPoint } from "../pods/schema.ts";
export declare const PLOT_Y_LIMIT = 10;
export declare function containsTrigFunction(a: Ast): boolean;
export declare function samplePlot(a: Ast, v: string): (PlotPoint | null)[];
