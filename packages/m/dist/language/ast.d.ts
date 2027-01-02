import type { Rat } from "../algebra/rat.ts";
export type Ast = {
    t: "num";
    v: Rat;
} | {
    t: "var";
    name: string;
} | {
    t: "add" | "sub" | "mul" | "div" | "pow";
    a: Ast;
    b: Ast;
} | {
    t: "neg" | "fact";
    a: Ast;
} | {
    t: "call";
    name: string;
    a: Ast;
    args?: Ast[] | undefined;
};
export declare function substitute(a: Ast, v: string, value: Ast): Ast;
