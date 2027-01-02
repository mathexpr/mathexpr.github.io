import type { Pod } from "./schema.ts";
import { Rat } from "../algebra/rat.ts";
export declare function parseSequence(input: string): Rat[] | null;
interface Identification {
    name?: string | undefined;
    closedTex: string;
    closedText: string;
    recurrenceTex: string;
    recurrenceText: string;
    next: Rat[];
}
export declare function identifySequence(terms: Rat[]): Identification | null;
export declare function sequencePods(input: string, terms: Rat[]): Pod[];
export {};
