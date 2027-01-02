import { CasError, tick } from "../core/budget.js";
import { zetaComplex } from "./zeta.js";
export function isqrt(n) {
    if (n < 0n)
        return -1n;
    if (n < 2n)
        return n;
    let x = n, y = (x + 1n) / 2n;
    while (y < x) {
        x = y;
        y = (x + n / x) / 2n;
    }
    return x;
}
export function factorialBig(n) {
    let r = 1n;
    for (let i = 2n; i <= n; i++) {
        tick();
        r *= i;
    }
    return r;
}
// exact integer value of an AST, with a digit cap; null if not an integer expression
export function intValue(a) {
    tick();
    switch (a.t) {
        case "num":
            return a.v.d === 1n ? a.v.n : null;
        case "neg": {
            const v = intValue(a.a);
            return v === null ? null : -v;
        }
        case "add":
        case "sub":
        case "mul": {
            const x = intValue(a.a), y = intValue(a.b);
            if (x === null || y === null)
                return null;
            const r = a.t === "add" ? x + y : a.t === "sub" ? x - y : x * y;
            if (r.toString().length > 100000)
                throw new CasError("integer too large");
            return r;
        }
        case "div": {
            const x = intValue(a.a), y = intValue(a.b);
            if (x === null || y === null || y === 0n || x % y !== 0n)
                return null;
            return x / y;
        }
        case "pow": {
            const x = intValue(a.a), y = intValue(a.b);
            if (x === null || y === null || y < 0n)
                return null;
            if (x === 0n)
                return y === 0n ? 1n : 0n;
            if (x === 1n || x === -1n)
                return x ** y;
            const digits = Number(y) * Math.log10(Math.abs(Number(x)));
            if (!Number.isFinite(digits) || digits > 30000000)
                throw new CasError("power too large");
            return x ** y;
        }
        case "fact": {
            const v = intValue(a.a);
            if (v === null || v < 0n)
                return null;
            if (v > 5000n)
                throw new CasError("factorial too large for exact value");
            return factorialBig(v);
        }
        default:
            return null;
    }
}
// floating approximation; null when variables remain. An optional
// environment binds variables to numbers (used for plot sampling).
export function approxValue(a, env) {
    tick();
    switch (a.t) {
        case "num":
            return a.v.toNumber();
        case "var":
            return a.name === "pi"
                ? Math.PI
                : a.name === "tau"
                    ? 2 * Math.PI
                    : a.name === "phi"
                        ? (1 + Math.sqrt(5)) / 2
                        : a.name === "e"
                            ? Math.E
                            : (env?.get(a.name) ?? null);
        case "neg": {
            const v = approxValue(a.a, env);
            return v === null ? null : -v;
        }
        case "fact": {
            const v = approxValue(a.a, env);
            if (v === null || v < 0 || v > 170 || !Number.isInteger(v))
                return null;
            let r = 1;
            for (let i = 2; i <= v; i++)
                r *= i;
            return r;
        }
        case "call": {
            const v = approxValue(a.a, env);
            if (v === null)
                return null;
            if (a.name === "zeta") {
                const z = zetaComplex({ re: v, im: 0 });
                return z !== null && z.im === 0 && Number.isFinite(z.re) ? z.re : null;
            }
            const f = {
                sqrt: Math.sqrt,
                sin: Math.sin,
                cos: Math.cos,
                tan: Math.tan,
                arctan: Math.atan,
                arcsin: Math.asin,
                arccos: Math.acos,
                arccsc: (x) => Math.asin(1 / x),
                arcsec: (x) => Math.acos(1 / x),
                arccot: (x) => Math.atan2(1, x),
                csc: (x) => 1 / Math.sin(x),
                sec: (x) => 1 / Math.cos(x),
                cot: (x) => 1 / Math.tan(x),
                sinh: Math.sinh,
                cosh: Math.cosh,
                tanh: Math.tanh,
                csch: (x) => 1 / Math.sinh(x),
                sech: (x) => 1 / Math.cosh(x),
                coth: (x) => 1 / Math.tanh(x),
                exp: Math.exp,
                // log and ln are both the natural logarithm.
                log: Math.log,
                ln: Math.log,
                abs: Math.abs,
            }[a.name];
            const r = f ? f(v) : null;
            return r !== null && Number.isFinite(r) ? r : null;
        }
        default: {
            const x = approxValue(a.a, env), y = approxValue(a.b, env);
            if (x === null || y === null)
                return null;
            const r = a.t === "add"
                ? x + y
                : a.t === "sub"
                    ? x - y
                    : a.t === "mul"
                        ? x * y
                        : a.t === "div"
                            ? x / y
                            : x ** y;
            return Number.isFinite(r) ? r : null;
        }
    }
}
