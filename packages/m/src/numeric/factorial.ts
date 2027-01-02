// Huge-factorial analysis without ever materializing the huge number:
// digit counts, trailing zeros, first/last digits of n! for huge n.
import { CasError, tick } from "../core/budget.ts";
import { factorialBig } from "./values.ts";

// ---------- huge factorials ----------
export interface FactorialInfo {
  n: bigint;
  lastDigit: number;
  trailingZeros: bigint;
  lastNonZeroDigit: number;
  approxDigits: string; // scientific-notation estimate of the digit count
}
export function factorialInfo(n: bigint): FactorialInfo {
  if (n < 0n) throw new CasError("factorial of a negative integer");
  if (n.toString().length > 2000)
    throw new CasError("factorial argument too large for digit analysis");
  let zeros = 0n;
  for (let p = 5n; p <= n; p *= 5n) {
    tick();
    zeros += n / p;
    if (p > n / 5n) break;
  }
  const lastNonZeroDigit = lastNonZeroDigitOfFactorial(n);
  // digit count via Stirling: log10(n!) ~ n log10(n/e) + log10(sqrt(2 pi n))
  const nf = Number(n);
  let approxDigits: string;
  if (Number.isFinite(nf) && nf > 0) {
    const log10Fact = nf * (Math.log10(nf) - Math.LOG10E) + 0.5 * Math.log10(2 * Math.PI * nf);
    approxDigits = log10Fact < 1e15 ? `${Math.floor(log10Fact) + 1}` : log10Fact.toExponential(6);
  } else {
    // n itself is astronomically large; report in terms of n
    approxDigits = `\\approx ${n} \\cdot \\log_{10}(${n}/e)`;
  }
  return {
    n,
    lastDigit: n >= 5n ? 0 : Number(factorialBig(n) % 10n),
    trailingZeros: zeros,
    lastNonZeroDigit,
    approxDigits,
  };
}
// Last non-zero digit of n! for arbitrarily large n, in O(log^2 n) states.
// F(n) = product of i<=n with all factors 2 and 5 removed, mod 10 (coprime to 10).
// F(n) = A(n) * F(n/2) * F(n/5) / F(n/10)  (mod 10), A = product of units mod 10 blocks.
// Then multiply by 2^(e2-e5) mod 10.
export function lastNonZeroDigitOfFactorial(n: bigint): number {
  return Number(lastNonZeroDigitsOfFactorial(n, 1));
}

// Last k non-zero digits of n! (zero-padded string), for huge n, k <= 6.
// Via the factorial-without-p algorithm modulo 2^k and 5^k, combined
// by CRT: ex_p(n) = product of i <= n with p∤i, modulo p^k, satisfies
// ex_p(n) = ex_p(p^k)^(n/p^k) * ex_p(n mod p^k) * ex_p(n/p), a single
// chain of log_p(n) steps. The stripped product (all 2s and 5s
// removed) is ex_5(n) / 2^e2 modulo 5^k and ex_2(n) / 5^e5 modulo
// 2^k; multiplying back 2^(e2-e5) gives the last non-zero digits.
// This stays fast for n = 10^1000, where a two-dimensional
// recursion over n/2 and n/5 states explodes.
export function lastNonZeroDigitsOfFactorial(n: bigint, k = 6): string {
  if (k < 1 || k > 6) throw new CasError("last non-zero digits: k must be 1..6");
  const powMod = (base: bigint, e: bigint, mod: bigint): bigint => {
    let result = 1n % mod,
      b = ((base % mod) + mod) % mod;
    for (let x = e; x > 0n; x >>= 1n) {
      if (x & 1n) result = (result * b) % mod;
      b = (b * b) % mod;
    }
    return result;
  };
  const invMod = (a: bigint, mod: bigint): bigint => {
    let [oldR, r] = [a % mod, mod];
    let [oldS, s2] = [1n, 0n];
    while (r) {
      const q = oldR / r;
      [oldR, r] = [r, oldR - q * r];
      [oldS, s2] = [s2, oldS - q * s2];
    }
    return ((oldS % mod) + mod) % mod;
  };
  // Product of i <= n with p∤i, modulo p^k.
  const exFactorial = (p: bigint): bigint => {
    const mod = p ** BigInt(k);
    const period = Number(mod);
    const prefix = new Float64Array(period + 1);
    prefix[0] = 1;
    for (let i = 1; i <= period; i++)
      prefix[i] = i % Number(p) ? (prefix[i - 1]! * i) % period : prefix[i - 1]!;
    const cycle = BigInt(prefix[period]!);
    let result = 1n;
    for (let x = n; x > 0n; x /= p) {
      tick();
      result = (result * powMod(cycle, x / mod, mod) * BigInt(prefix[Number(x % mod)]!)) % mod;
    }
    return result;
  };
  const exponent = (p: bigint): bigint => {
    let e = 0n;
    for (let x = n / p; x > 0n; x /= p) e += x;
    return e;
  };
  const e2 = exponent(2n),
    e5 = exponent(5n);
  const mod2 = 2n ** BigInt(k),
    mod5 = 5n ** BigInt(k);
  // Stripped product modulo each prime power, then CRT.
  const stripped2 = (exFactorial(2n) * invMod(powMod(5n, e5, mod2), mod2)) % mod2;
  const stripped5 = (exFactorial(5n) * invMod(powMod(2n, e2, mod5), mod5)) % mod5;
  const t = (((stripped5 - stripped2) % mod5) + mod5) % mod5;
  const stripped = stripped2 + mod2 * ((t * invMod(mod2 % mod5, mod5)) % mod5);
  const mod = 10n ** BigInt(k);
  return ((stripped * powMod(2n, e2 - e5, mod)) % mod).toString().padStart(k, "0");
}

// First 30 digits and exact number length of n! for huge n, via
// Stirling's series in fixed-point arithmetic. The scale grows
// with the number of digits of n (plus 80 guard digits), so the
// fractional part of log10(n!) survives multiplication by n even
// for n = 10^1000 and beyond.
export function factorialDigits(n: bigint): { firstDigits: string; numberLength: bigint } {
  const scaleExp = n.toString().length + 80;
  const SCALE = 10n ** BigInt(scaleExp);
  const div = (a: bigint, b: bigint): bigint => (a * SCALE) / b; // fixed-point a/b, a,b scaled or plain? see uses
  // atanh(x) for fixed-point x in (0,1), returns fixed-point
  const atanh = (x: bigint): bigint => {
    let sum = 0n,
      term = x;
    const x2 = (x * x) / SCALE;
    for (let k = 1n; term > 0n; k += 2n) {
      sum += term / k;
      term = (term * x2) / SCALE;
      tick();
    }
    return sum;
  };
  // ln 2, ln 10, ln pi to 1349 decimal digits (embedded constants;
  // series summation at this scale would exhaust the budget).
  const fixedConst = (digits: string): bigint => {
    const [int, frac = ""] = digits.split(".");
    return BigInt(int!) * SCALE + BigInt(frac.padEnd(scaleExp, "0").slice(0, scaleExp));
  };
  const ln2 = fixedConst(
    "0.693147180559945309417232121458176568075500134360255254120680009493393621969694715605863326996418687542001481020570685733685520235758130557032670751635075961930727570828371435190307038623891673471123350115364497955239120475172681574932065155524734139525882950453007095326366642654104239157814952043740430385500801944170641671518644712839968171784546957026271631064546150257207402481637773389638550695260668341137273873722928956493547025762652098859693201965058554764703306793654432547632744951250406069438147104689946506220167720424524529612687946546193165174681392672504103802546259656869144192871608293803172714367782654877566485085674077648451464439940461422603193096735402574446070308096085047486638523138181676751438667476647890881437141985494231519973548803751658612753529166100071053558249879414729509293113897155998205654392871700072180857610252368892132449713893203784393530887748259701715591070882368362758984258918535302436342143670611892367891923723146723217205340164925687274778234453534764811494186423867767744060695626573796008670762571991847340226514628379048830620330611446300737194890027436439650025809365194430411911506080948793067865158870900605203468429736193841289652556539686022194122924207574321757489097706752687115817051137009158942665478595964890653058460258668382940022833005382074005677053046787001841624044188332327983864",
  );
  const ln10 = fixedConst(
    "2.30258509299404568401799145468436420760110148862877297603332790096757260967735248023599720508959829834196778404228624863340952546508280675666628736909878168948290720832555468084379989482623319852839350530896537773262884616336622228769821988674654366747440424327436515504893431493939147961940440022210510171417480036880840126470806855677432162283552201148046637156591213734507478569476834636167921018064450706480002775026849167465505868569356734206705811364292245544057589257242082413146956890167589402567763113569192920333765871416602301057030896345720754403708474699401682692828084811842893148485249486448719278096762712757753970276686059524967166741834857044225071979650047149510504922147765676369386629769795221107182645497347726624257094293225827985025855097852653832076067263171643095059950878075237103331011978575473315414218084275438635917781170543098274823850456480190956102992918243182375253577097505395651876975103749708886921802051893395072385392051446341972652872869651108625714921988499787488737713456862091670584980782805975119385444500997813114691593466624107184669231010759843831919129223079250374729865092900988039194170265441681633572755570315159611356484654619089704281976336583698371632898217440736600916217785054177927636773114504178213766011101073104239783252189489881759792179866639431952393685591644711824675324563091252877833",
  );
  const lnPi = fixedConst(
    "1.1447298858494001741434273513530587116472948129153115715136230714721377698848260797836232702754897077020098122286979891590482055279234565872790810788102868252763939142663459029024847733588699377892031196308247567940119160282172273798881265631780498236973133106950036000644054872638802232700964335049595118150662372524683433912698965797514047770385779953998258425660228485014813621791592525056707638686028076345688975051233436078143991414426429596712897781136526452345041059007160818570824981188183186897672845928110257656875172422338337189273043288217348651042761532375161028392221340143696717585616442473718780506046692056283377310133621627451589875201512996545465739691528252391695852453793594601400379956519666036538000112659858500129765699060744667455472671045084950668558743390774251341592412652317771784917799588095767880510296444750901508911403278080768337337938949488075152890091875363766086707435833345108139232535574067684327431198049633999761803046221286361595859836404758009861799938264629277646275948484896414107483132593462053635073046055030768215494444154778884559535228440047850918217255915179900785243523837112867132342905566964492585582623118824223244661476739136153339414264534600881979155478967757529878307593230499751706785370666315222134751026417324918906534257373051835228316776877311442944368108997522287634554909933469253981",
  );
  // ln(n): write n = m * 10^k with m in [1,10)
  const digits = n.toString();
  const k = BigInt(digits.length - 1);
  const head = digits.slice(0, scaleExp).padEnd(scaleExp, "0");
  const mFixed = (BigInt(head) * SCALE) / 10n ** BigInt(scaleExp - 1);
  // ln(m), m in [1,10): reduce by powers of two into [1,2) so the
  // atanh argument stays below 1/3 and the series converges fast.
  let rFixed = mFixed,
    halvings = 0n;
  while (rFixed >= 2n * SCALE) {
    rFixed /= 2n;
    halvings++;
  }
  const lnM = halvings * ln2 + 2n * atanh(((rFixed - SCALE) * SCALE) / (rFixed + SCALE));
  const lnN = lnM + k * ln10;
  // log10(n!) = n (ln n - 1)/ln10 + (ln(2 pi n))/(2 ln10) + 1/(12 n ln10)
  // Compute as a scaled integer: value * SCALE.
  const term1 = (n * (lnN - SCALE) * SCALE) / ln10; // n*(ln n -1)/ln10 * SCALE
  const term2 = ((ln2 + lnPi + lnN) * SCALE) / (2n * ln10);
  const total = term1 + term2; // 1/(12n ln10) is below scale for n > 10^150, tiny otherwise
  const intPart = total / SCALE;
  const frac = total % SCALE;
  // mantissa = 10^frac; compute via exp(frac * ln10) series in fixed point
  const x = (frac * ln10) / SCALE; // fixed-point in [0, ln10)
  let expSum = SCALE,
    expTerm = SCALE;
  for (let i = 1n; expTerm > 0n; i++) {
    expTerm = (expTerm * x) / SCALE / i;
    expSum += expTerm;
    tick();
  }
  const mantissa = expSum; // in [1,10) fixed-point
  const firstDigits = mantissa
    .toString()
    .padStart(scaleExp + 1, "0")
    .slice(0, 30);
  void div;
  return { firstDigits, numberLength: intPart + 1n };
}
