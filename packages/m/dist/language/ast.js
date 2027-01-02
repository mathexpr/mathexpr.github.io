export function substitute(a, v, value) {
    switch (a.t) {
        case "var":
            return a.name === v ? value : a;
        case "num":
            return a;
        case "neg":
        case "fact":
            return { t: a.t, a: substitute(a.a, v, value) };
        case "call":
            return {
                ...a,
                a: substitute(a.a, v, value),
                args: a.args?.map((x) => substitute(x, v, value)),
            };
        default:
            return { t: a.t, a: substitute(a.a, v, value), b: substitute(a.b, v, value) };
    }
}
