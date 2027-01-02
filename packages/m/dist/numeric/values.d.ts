import type { Ast } from "../language/ast.ts";
export declare function isqrt(n: bigint): bigint;
export declare function factorialBig(n: bigint): bigint;
export declare function intValue(a: Ast): bigint | null;
export declare function approxValue(a: Ast, env?: ReadonlyMap<string, number>): number | null;
