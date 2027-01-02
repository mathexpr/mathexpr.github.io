import type { Ast } from "./ast.ts";
import { Rat } from "../algebra/rat.ts";
export declare function parse(input: string): Ast;
export declare function decimalToRat(text: string): Rat;
