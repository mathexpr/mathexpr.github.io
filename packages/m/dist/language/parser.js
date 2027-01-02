import { CasError, MAX_DEPTH, MAX_INPUT } from "../core/budget.js";
import { Rat } from "../algebra/rat.js";
const FUNCTIONS = new Set([
    "sqrt",
    "sin",
    "cos",
    "tan",
    "csc",
    "sec",
    "cot",
    "sinh",
    "cosh",
    "tanh",
    "csch",
    "sech",
    "coth",
    "arctan",
    "arccos",
    "arccsc",
    "arcsec",
    "arccot",
    "asin",
    "acos",
    "atan",
    "acsc",
    "asec",
    "acot",
    "arcsin",
    "exp",
    "log",
    "ln",
    "abs",
    "gamma",
    "zeta",
    "gcd",
    "lcm",
    "min",
    "max",
    "binom",
    "sum",
    "product",
    "limit",
    "factor",
    "expand",
    "differentiate",
    "integrate",
]);
export function parse(input) {
    if (input.length > MAX_INPUT)
        throw new CasError("input too long");
    // The M language is ASCII-only for now: any non-ASCII character
    // (e.g. a Greek letter) is ill-defined input, not notation.
    if ([...input].some((ch) => ch.codePointAt(0) > 127))
        throw new CasError("non-ASCII input is not part of the M language");
    const s = input.replaceAll("{", "(").replaceAll("}", ")");
    let pos = 0;
    let absDepth = 0;
    const peek = () => s[pos] ?? "";
    const skip = () => {
        while (peek() === " " || peek() === "\t")
            pos++;
    };
    function expr(depth) {
        if (depth > MAX_DEPTH)
            throw new CasError("expression nested too deeply");
        let a = term(depth);
        for (;;) {
            skip();
            if (peek() === "+") {
                pos++;
                a = { t: "add", a, b: term(depth) };
            }
            else if (peek() === "-") {
                pos++;
                a = { t: "sub", a, b: term(depth) };
            }
            else
                return a;
        }
    }
    function term(depth) {
        let a = factor(depth);
        for (;;) {
            skip();
            const c = peek();
            if (c === "*") {
                pos++;
                a = { t: "mul", a, b: factor(depth) };
            }
            else if (c === "/") {
                pos++;
                a = { t: "div", a, b: factor(depth) };
            }
            else if (c === "(" || (c === "|" && absDepth === 0) || /[0-9a-zA-Z]/.test(c))
                a = { t: "mul", a, b: factor(depth) }; // implicit
            else
                return a;
        }
    }
    function factor(depth) {
        skip();
        if (peek() === "-") {
            pos++;
            return { t: "neg", a: factor(depth + 1) };
        }
        if (peek() === "+") {
            pos++;
            return factor(depth + 1);
        }
        let a = postfix(depth);
        skip();
        if (peek() === "^") {
            pos++;
            a = { t: "pow", a, b: factor(depth + 1) };
        }
        return a;
    }
    function postfix(depth) {
        let a = atom(depth);
        for (;;) {
            skip();
            if (peek() === "!") {
                pos++;
                a = { t: "fact", a };
            }
            else
                return a;
        }
    }
    function atom(depth) {
        skip();
        const c = peek();
        if (c === "(") {
            pos++;
            const a = expr(depth + 1);
            skip();
            if (peek() !== ")")
                throw new CasError("missing closing parenthesis");
            pos++;
            return a;
        }
        if (c === "|") {
            pos++;
            absDepth++;
            const a = expr(depth + 1);
            absDepth--;
            skip();
            if (peek() !== "|")
                throw new CasError("missing closing |");
            pos++;
            return { t: "call", name: "abs", a };
        }
        if (/[0-9.]/.test(c)) {
            const m = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(s.slice(pos));
            if (!m)
                throw new CasError(`bad number at position ${pos}`);
            pos += m[0].length;
            return { t: "num", v: decimalToRat(m[0]) };
        }
        if (/[a-zA-Z]/.test(c)) {
            const m = /^[a-zA-Z]+/.exec(s.slice(pos));
            const name = m[0];
            // multi-letter names only for known constants/functions; else split into single letters
            if (["factor", "expand", "differentiate", "integrate", "solve"].includes(name) &&
                s[pos + name.length] !== "(") {
                throw new CasError(`${name} is a function of the formal language; write ${name}(...) with parentheses`);
            }
            const aliases = {
                asin: "arcsin",
                acos: "arccos",
                atan: "arctan",
                acsc: "arccsc",
                asec: "arcsec",
                acot: "arccot",
            };
            const fname = name === "Gamma" ? "gamma" : (aliases[name] ?? name);
            if (name === "pi" || name === "tau" || name === "phi" || FUNCTIONS.has(fname)) {
                pos += name.length;
                if (FUNCTIONS.has(fname)) {
                    skip();
                    if (peek() === "(") {
                        pos++;
                        const args = [expr(depth + 1)];
                        skip();
                        while (peek() === ",") {
                            pos++;
                            args.push(expr(depth + 1));
                            skip();
                        }
                        if (peek() !== ")")
                            throw new CasError(`missing ) after ${name}(`);
                        pos++;
                        return { t: "call", name: fname, a: args[0], args };
                    }
                    return { t: "call", name: fname, a: postfix(depth + 1) };
                }
                return { t: "var", name };
            }
            pos += 1;
            return { t: "var", name: c };
        }
        throw new CasError(c ? `unexpected character '${c}'` : "unexpected end of input");
    }
    const a = expr(0);
    skip();
    if (pos < s.length)
        throw new CasError(`unexpected trailing input at position ${pos}`);
    return a;
}
export function decimalToRat(text) {
    const [mant, exp] = text.toLowerCase().split("e");
    const [ip, fp = ""] = mant.split(".");
    let r = new Rat(BigInt((ip || "0") + fp), 10n ** BigInt(fp.length));
    const e = exp ? Number(exp) : 0;
    if (Math.abs(e) > 10000)
        throw new CasError("exponent too large");
    if (e > 0)
        r = r.mul(new Rat(10n ** BigInt(e)));
    if (e < 0)
        r = r.div(new Rat(10n ** BigInt(-e)));
    return r;
}
