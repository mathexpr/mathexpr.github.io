export interface Pod {
    title: string;
    tex: string;
    text: string;
    plot?: {
        x: number;
        y: number;
    }[];
}
export interface CasResult {
    ok: boolean;
    pods: Pod[];
    error?: string;
}
export declare function evaluate(input: string): CasResult;
