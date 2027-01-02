// UI language: ?lang=en (default) or ?lang=ja. The app title is
// "Math" in every language.
export type Lang = "en" | "ja";

export const ui = {
  en: {
    compute: "Compute",
    examples: "Examples",
    expression: "Expression",
    stepByStep: "Step-by-step solution",
    language: "Language",
  },
  ja: {
    compute: "計算",
    examples: "例",
    expression: "数式",
    stepByStep: "段階的な解法",
    language: "言語",
  },
} as const;

// Pod titles from m.evaluate, translated for display.
const podTitlesJa: Record<string, string> = {
  "Alternate form": "別の形",
  "Base conversions": "進数変換",
  "Characteristic polynomial": "特性多項式",
  "Closed form": "閉形式",
  Continuation: "続き",
  "Continued fraction": "連分数",
  "Decimal approximation": "小数近似",
  Definition: "定義",
  Derivative: "微分",
  Determinant: "行列式",
  Divisors: "約数",
  Eigenvalues: "固有値",
  Eigenvectors: "固有ベクトル",
  Error: "エラー",
  "Expanded form": "展開形",
  "Factored form": "因数分解形",
  "Factorial form": "階乗形",
  "Gamma form": "ガンマ形",
  "Geometric figure": "図形",
  "Global minimum": "大域的最小値",
  "Indefinite integral": "不定積分",
  Input: "入力",
  Inverse: "逆行列",
  Limit: "極限",
  "Limit (approx.)": "極限（近似）",
  Note: "注記",
  "Next prime": "次の素数",
  "ODE classification": "微分方程式の分類",
  "Partial fraction decomposition": "部分分数分解",
  Plots: "グラフ",
  "Power of 10 representation": "10の冪表示",
  "Previous prime": "前の素数",
  "Prime factorization": "素因数分解",
  "Properties as a real function": "実関数としての性質",
  "Real roots (approx., in [-10, 10])": "実根（近似、[-10, 10]内）",
  "Recurrence relation": "漸化式",
  Result: "結果",
  "First digits": "先頭の桁",
  "Last non-zero digits": "末尾の非ゼロ桁",
  "Trailing zeroes": "末尾の0の個数",
  "Number of digits": "桁数",
  "Roman numerals": "ローマ数字",
  Roots: "根",
  "Series expansion": "級数展開",
  "Series expansion at x = 0": "x = 0 での級数展開",
  "Simplified form": "簡約形",
  Solution: "解",
  Solutions: "解",
  Symbol: "記号",
  "Taylor series": "テイラー級数",
  Trace: "トレース",
};

export function podTitle(title: string, lang: Lang): string {
  if (lang === "en") return title;
  return podTitlesJa[title] ?? title;
}

// Annotation strings inside pod bodies/notes, translated by phrase.
const phrasesJa: [RegExp, string][] = [
  [/decimal digits/g, "桁"],
  [/trailing zeroes/g, "個の末尾の0"],
  [/divisors/g, "個"],
  [/divisor/g, "個の約数"],
  [/is a probable prime \(Baillie-PSW\)/g, "はおそらく素数（Baillie-PSW）"],
  [/is prime/g, "は素数"],
  [/multiplicity/g, "重複度"],
  [/assuming/g, "ただし"],
  [/no real roots/g, "実根なし"],
  [/parabola, vertex at/g, "放物線、頂点"],
  [/Domain:/g, "定義域:"],
  [/Range:/g, "値域:"],
  [/minimum at/g, "最小値は"],
  [/the golden ratio/g, "黄金比"],
  [/ratio of circumference to radius/g, "円周と半径の比"],
  [/\(undefined\)/g, "(未定義)"],
  [/Fibonacci numbers/g, "フィボナッチ数"],
  [/Lucas numbers/g, "リュカ数"],
  [/Pell numbers/g, "ペル数"],
  [/Catalan numbers/g, "カタラン数"],
  [/Derangements \(subfactorial numbers\)/g, "撹乱順列（完全順列数）"],
  [/first-order separable/g, "1階変数分離型"],
  [/binary/g, "2進数"],
  [/octal/g, "8進数"],
  [/hexadecimal/g, "16進数"],
  // ODE classification.
  [/first-order/g, "1階"],
  [/second-order/g, "2階"],
  [/third-order/g, "3階"],
  [/nonhomogeneous/g, "非同次"],
  [/homogeneous/g, "同次"],
  [/constant-coefficient/g, "定数係数"],
  [/constant coefficients/g, "定数係数"],
  [/ordinary differential equation/g, "常微分方程式"],
  [/linear/g, "線形"],
  [/separable/g, "変数分離型"],
  [/second-order linear/g, "2階線形"],
  [/first-order linear/g, "1階線形"],
  // Step-by-step solution labels.
  [/Characteristic equation:/g, "特性方程式:"],
  [/Characteristic roots:/g, "特性根:"],
  [/Euler equation: try/g, "オイラー方程式: 代入"],
  [/Exponentiate and rename the constant:/g, "両辺の指数を取り、定数を置き換える:"],
  [/Homogeneous solution:/g, "同次解:"],
  [/Integrate both sides again:/g, "両辺をもう一度積分する:"],
  [/Integrate both sides and divide by/g, "両辺を積分して割る:"],
  [/Integrate both sides:/g, "両辺を積分する:"],
  [/Integrate twice; homogeneous solutions/g, "2回積分。同次解は"],
  [/Integrating factor/g, "積分因子"],
  [/Multiply both sides by the integrating factor:/g, "両辺に積分因子を掛ける:"],
  [/Particular solution by undetermined coefficients:/g, "未定係数法による特殊解:"],
  [
    /Particular solution by variation of parameters, Wronskian/g,
    "定数変化法による特殊解、ロンスキアン",
  ],
  [/Particular solution:/g, "特殊解:"],
  [/Separable equation:/g, "変数分離型方程式:"],
  [/Separate the variables:/g, "変数を分離する:"],
  [/Standard form:/g, "標準形:"],
  [/Substitute into the left-hand side:/g, "左辺に代入する:"],
  [/The term/g, "項"],
  [/is singular at/g, "は特異点"],
  [/so finiteness gives/g, "有限性から"],
  [/indicial equation/g, "決定方程式"],
  [/double root/g, "重根"],
  [/nonlinear or not identified/g, "非線形、または同定不可"],
  [/Assume a solution of the form:/g, "次の形の解を仮定する:"],
  [/Differentiate both sides with respect to ([a-z]):/g, "両辺を$1で微分する:"],
  [/Solve the characteristic equation:/g, "特性方程式を解く:"],
  [/Evaluate the integrals:/g, "両辺の積分を実行する:"],
  [/Simplify the equation:/g, "式を整理する:"],
  [/Rewrite the equation:/g, "式を書き直す:"],
  [/Solve the equation for y:/g, "yについて解く:"],
  [/General solution:/g, "一般解:"],
  [/Solve the indicial equation:/g, "決定方程式を解く:"],
  [/Try/g, "代入"],
  [/ and /g, " と "],
];

export function translateAnnotation(text: string, lang: Lang): string {
  if (lang === "en") return text;
  // ODE classification, Japanese word order:
  // 定数係数2階斉次線形常微分方程式.
  if (text.includes("ordinary differential equation")) {
    const order = /first-order/.test(text)
      ? "1階"
      : /second-order/.test(text)
        ? "2階"
        : /third-order/.test(text)
          ? "3階"
          : "";
    const parts = [
      text.includes("constant coefficients")
        ? "定数係数"
        : text.includes("variable coefficients")
          ? "変数係数"
          : "",
      order,
      text.includes("nonhomogeneous") ? "非斉次" : text.includes("homogeneous") ? "斉次" : "",
      text.includes("nonlinear") ? "非線形" : "",
      text.includes("separable") ? "変数分離型" : text.includes("linear") ? "線形" : "",
      "常微分方程式",
    ];
    return text.replace(
      /[a-z-]+(?: [a-z-]+)* ordinary differential equation(?: with (?:constant|variable) coefficients)?/,
      parts.join(""),
    );
  }
  let out = text;
  for (const [re, ja] of phrasesJa) out = out.replace(re, ja);
  // Japanese labels take no spaces: 1階線形常微分方程式.
  return out.replace(/(?<=[\u3000-\u30ff\u3400-\u9fff]) (?=[\u3000-\u30ff\u3400-\u9fff])/g, "");
}
