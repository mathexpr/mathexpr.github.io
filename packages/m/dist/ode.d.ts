import type { Pod } from "./schema.ts";
/** ODE pods for an input like y'' = -y or with initial conditions. */
export declare function odePods(input: string): Pod[] | null;
