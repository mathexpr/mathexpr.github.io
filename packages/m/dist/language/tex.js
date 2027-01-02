import { parse } from "./parser.js";
export function texAtom(v) {
    if (v === "pi")
        return "\\pi";
    if (v === "tau")
        return "\\tau";
    if (v === "phi")
        return "\\phi";
    if (v === "lambda")
        return "\\lambda";
    if (/^[a-zA-Z]$/.test(v))
        return v;
    const subscript = v.match(/^([a-zA-Z])_(\d+)$/);
    if (subscript)
        return `${subscript[1]}_{${subscript[2]}}`;
    // composite atoms carry their structure in the name; render it as math,
    // never as \\mathrm{...} with raw parentheses/carets inside.
    try {
        return astTex(parse(v));
    }
    catch {
        return `\\mathrm{${v.replaceAll("_", "\\_").replaceAll("^", "\\^{\\ }")}}`;
    }
}
export function astTex(a) {
    switch (a.t) {
        case "num":
            return a.v.tex();
        case "var":
            return texAtom(a.name);
        case "neg":
            return `-${wrap(a.a)}`;
        case "fact":
            return `${wrap(a.a)}!`;
        case "add":
            return `${astTex(a.a)} + ${astTex(a.b)}`;
        case "sub":
            return `${astTex(a.a)} - ${wrap(a.b)}`;
        case "mul":
            return `${wrapMul(a.a)}${wrapMul(a.b)}`;
        case "div":
            return `\\frac{${astTex(a.a)}}{${astTex(a.b)}}`;
        case "pow":
            return `${wrap(a.a)}^{${astTex(a.b)}}`;
        case "call":
            if (a.name === "binom" && a.args?.length === 2)
                return `\\binom{${astTex(a.args[0])}}{${astTex(a.args[1])}}`;
            if (a.name === "abs")
                return `\\left|${astTex(a.a)}\\right|`;
            if (a.name === "sqrt")
                return `\\sqrt{${astTex(a.a)}}`;
            const fnTex = ["arccsc", "arcsec", "arccot"].includes(a.name)
                ? `\\operatorname{${a.name}}`
                : `\\${a.name === "gamma" ? "Gamma" : a.name}`;
            return `${fnTex}\\left(${(a.args ?? [a.a]).map(astTex).join(", ")}\\right)`;
    }
}
// Plain-text form of an AST, re-parseable as M language input:
// -cos(x), x*sin(x), ln(abs(x)), (x + 1)^2/2.
export function astText(a) {
    switch (a.t) {
        case "num":
            return a.v.d === 1n ? `${a.v.n}` : `(${a.v})`;
        case "var":
            return a.name;
        case "neg":
            return `-${wrapText(a.a)}`;
        case "fact":
            return `${wrapText(a.a)}!`;
        case "add":
            return `${astText(a.a)} + ${astText(a.b)}`;
        case "sub":
            return `${astText(a.a)} - ${wrapText(a.b)}`;
        case "mul":
            return `${wrapText(a.a)}*${wrapText(a.b)}`;
        case "div":
            return `${wrapText(a.a)}/${wrapText(a.b)}`;
        case "pow":
            return `${wrapText(a.a)}^${wrapText(a.b)}`;
        case "call": {
            const name = a.name === "gamma" ? "Gamma" : a.name;
            return `${name}(${(a.args ?? [a.a]).map(astText).join(", ")})`;
        }
    }
}
function wrapText(a) {
    return a.t === "add" ||
        a.t === "sub" ||
        a.t === "neg" ||
        a.t === "mul" ||
        a.t === "div" ||
        a.t === "pow"
        ? `(${astText(a)})`
        : astText(a);
}
function wrapMul(a) {
    return a.t === "add" || a.t === "sub" || a.t === "neg"
        ? `\\left(${astTex(a)}\\right)`
        : astTex(a);
}
function wrap(a) {
    return a.t === "add" || a.t === "sub" || a.t === "neg" || a.t === "pow" || a.t === "fact"
        ? `\\left(${astTex(a)}\\right)`
        : astTex(a);
}
