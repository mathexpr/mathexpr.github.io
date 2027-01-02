import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // MathJax comes from a CDN; E2E asserts the pod DOM/text, not typesetting.
  await page.route("**cdn.jsdelivr.net**", (route) => route.abort());
});

test("loads with Math title and centered h1", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Math");
  const h1 = page.locator("h1");
  await expect(h1).toHaveText("Math");
  await expect(h1).toHaveCSS("text-align", "center");
});

test("input updates the title and renders pods", async ({ page }) => {
  await page.goto("/");
  await page.fill("#input", "(x+y)^3");
  await expect(page).toHaveTitle("(x+y)^3 - Math");
  await page.click("button[type=submit]");
  await expect(page.locator(".pod h2", { hasText: "Derivative" })).toBeVisible();
  await expect(page.locator("#pods mjx-container").first()).toBeVisible();
  await expect(page.locator("#pods")).toContainText("6⁢𝑥⁢𝑦");
  await expect(page).toHaveURL(/\?i=%28x%2By%29%5E3&l=en$/);
});

test("equation solving pod shows the assumption", async ({ page }) => {
  await page.goto("/?i=ax%5E2%2Bbx%2Bc%3D0");
  await expect(page.locator(".pod h2", { hasText: "Solutions" })).toBeVisible();
  await expect(page.locator("#pods")).toContainText("≠0,");
  await expect(page).toHaveTitle("ax^2+bx+c=0 - Math");
});

test("integer pods are ordered with adjacent primes under Prime factorization", async ({
  page,
}) => {
  await page.goto("/?i=12");
  const titles = page.locator(".pod h2");
  await expect(titles.first()).toHaveText("Input:");
  await expect(titles.nth(1)).toHaveText("Prime factorization:");
  await expect(titles.nth(2)).toHaveText("Divisors:");
  await expect(titles.nth(3)).toHaveText("Previous prime:");
  await expect(titles.nth(4)).toHaveText("Next prime:");
  await expect(page.locator("#pods")).toContainText("11");
  await expect(page.locator("#pods")).toContainText("13");
  await expect(page.locator("#pods")).not.toContainText("Decimal approximation");
});

test("huge factorial and sqrt(-1)", async ({ page }) => {
  await page.goto("/?i=%2810%5E100%29!");
  await expect(page.locator(".pod h2", { hasText: "Last non-zero digits" })).toHaveCount(0);
  await expect(page.locator("#pods")).toContainText("735616");
  await page.goto("/?i=sqrt%28-1%29");
  await expect(page.locator("#pods")).toContainText("𝑖");
});

test("invalid input shows an Error pod, page stays usable", async ({ page }) => {
  await page.goto("/");
  await page.fill("#input", ")(");
  await page.click("button[type=submit]");
  await expect(page.locator(".pod h2", { hasText: "Error" })).toBeVisible();
  await page.fill("#input", "x^2-1");
  await page.click("button[type=submit]");
  await expect(page.locator(".pod h2", { hasText: "Roots" })).toBeVisible();
});

test("examples include the cubic equation, solutions one per line", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".examples")).toContainText("ax^3+bx^2+cx+d=0");
  await expect(page.locator(".examples")).not.toContainText("(x+1)^2");
  await page.click(".examples a[href*='ax%5E3']");
  await expect(page.locator(".pod h2", { hasText: "Solutions" })).toBeVisible();
  await expect(page.locator("#pods")).toContainText("≠0,");
  await expect(page.locator("#pods mjx-container").first()).toBeVisible();
});

test("trig plot and complex factorial", async ({ page }) => {
  await page.goto("/?i=sin%28x%29");
  await expect(page.locator(".pod h2", { hasText: "Plots" })).toBeVisible();
  await expect(page.locator("#pods svg path")).toHaveCount(1);
  await page.goto("/?i=tan%28x%29");
  await expect(page.locator("#pods svg path")).toHaveCount(5);
  await page.goto("/?i=i!");
  await expect(page.locator("#pods")).toContainText("Γ");
  await expect(page.locator("#pods")).toContainText("0.498015668118");
});

test("sequence identification and huge factorial note", async ({ page }) => {
  await page.goto("/?i=1%2C%201%2C%202%2C%203%2C%205%2C%208%2C%20...");
  await expect(page.locator(".pod h2").first()).toHaveText("Input:");
  await expect(page.locator(".pod h2", { hasText: "Closed form" })).toBeVisible();
  await expect(page.locator("#pods")).not.toContainText("Fibonacci numbers");
  await expect(page.locator("#pods")).not.toContainText("phi");
  await page.goto("/?i=%2810%5E100%29!");
  await expect(page.locator(".pod h2").nth(1)).toHaveText("Result:");
  await expect(page.locator("#pods")).toContainText("162940433245933737341793465");
  const note = page.locator(".pod-note-tex").first();
  await expect(page.locator("#pods")).toContainText("9.95657");
  await expect(page.locator("#pods")).toContainText("decimal digits");
  await expect(page.locator("#pods")).toContainText("trailing zeroes");
  const noteSize = await note.evaluate((el) => getComputedStyle(el).fontSize);
  const bodySize = await page
    .locator(".pod-body")
    .first()
    .evaluate((el) => getComputedStyle(el).fontSize);
  expect(parseFloat(noteSize)).toBeLessThan(parseFloat(bodySize));
});

test("ODE step-by-step solution in a details disclosure", async ({ page }) => {
  await page.goto("/?i=y%27%27%20%3D%20-y");
  await expect(page.locator(".pod h2").first()).toHaveText("Input:");
  await expect(page.locator("#pods")).toContainText("second-order linear homogeneous");
  const details = page.locator(".pod-details");
  await expect(details).toBeVisible();
  await details.locator("summary").click();
  await expect(details).toContainText("Characteristic equation");
  const width = await details.evaluate((el) => el.getBoundingClientRect().width);
  const podWidth = await page
    .locator(".pod")
    .last()
    .evaluate((el) => el.getBoundingClientRect().width);
  expect(width).toBeGreaterThan(podWidth * 0.85);
});

test("results are a centered narrow column, left-aligned", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/?i=1%2B1");
  await expect(page.locator(".pod h2").first()).toHaveText("Input:");
  const body = await page.locator("body").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { width: r.width, left: r.left, align: getComputedStyle(el).textAlign };
  });
  expect(body.width).toBeLessThanOrEqual(640);
  expect(body.left).toBeGreaterThan(300);
  expect(body.align).toBe("left");
});

test("long solutions wrap instead of overflowing", async ({ page }) => {
  await page.goto("/?i=ax%5E3%2Bbx%5E2%2Bcx%2Bd%3D0");
  await expect(page.locator(".pod h2", { hasText: "Solutions" })).toBeVisible();
  await page.waitForTimeout(1500);
  const dims = await page.evaluate(() => {
    const section = [...document.querySelectorAll(".pod")].find(
      (el) => el.querySelector("h2")?.textContent === "Solutions:",
    )!;
    const body = section.querySelector(".pod-body")!;
    return {
      scrollWidth: body.scrollWidth,
      clientWidth: body.clientWidth,
      height: body.clientHeight,
    };
  });
  expect(dims.scrollWidth).toBeLessThanOrEqual(dims.clientWidth + 1);
  // Each of the three roots breaks across lines within itself:
  // the Solutions body is far taller than three single lines.
  expect(dims.height).toBeGreaterThan(200);
});

test("lang parameter: ja UI, switcher at bottom, title stays Math", async ({ page }) => {
  await page.goto("/?i=42&l=ja");
  await expect(page).toHaveTitle(/Math/);
  await expect(page.locator("#compute")).toHaveAttribute("aria-label", "計算");
  await expect(page.locator(".pod h2").first()).toHaveText("入力:");
  await expect(page.locator("#pods")).toContainText("素因数分解");
  await expect(page.locator("#language-select")).toHaveValue("ja");
  await page.selectOption("#language-select", "en");
  await expect(page).toHaveURL(/\?i=42&l=en$/);
  await page.goto("/");
  await expect(page.locator("#compute")).toHaveAttribute("aria-label", "Compute");
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/?i=42&l=ja");
  await expect(page).toHaveURL(/\?i=42&l=ja$/);
  // Switching language after submitting keeps the submitted input.
  await page.fill("#input", "sin(x)");
  await page.click("button[type=submit]");
  await expect(page.locator(".pod h2").first()).toHaveText("入力:");
  await page.selectOption("#language-select", "en");
  await expect(page).toHaveURL(/\?i=sin%28x%29&l=en$/);
});

test("navigation never reloads: selection survives, works offline", async ({ page, context }) => {
  await page.goto("/?i=42&l=en");
  await expect(page.locator(".pod h2").first()).toHaveText("Input:");
  const selectTitle = () =>
    page.evaluate(() => {
      const h1 = document.querySelector("h1")!;
      const range = document.createRange();
      range.selectNodeContents(h1);
      const sel = getSelection()!;
      sel.removeAllRanges();
      sel.addRange(range);
    });
  const selected = () => page.evaluate(() => getSelection()?.toString());
  await selectTitle();
  await page.fill("#input", "sin(x)");
  await selectTitle();
  await page.click("button[type=submit]");
  await expect(page.locator("#pods")).toContainText("Taylor series");
  expect(await selected()).toBe("Math");
  await page.selectOption("#language-select", "ja");
  await expect(page.locator(".pod h2").first()).toHaveText("入力:");
  expect(await selected()).toBe("Math");
  await expect(page).toHaveURL(/\?i=sin%28x%29&l=ja$/);
  // Offline after first load: example navigation still computes.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await context.setOffline(true);
  await page.click('.examples a[href*="1001"]');
  await expect(page.locator("#pods")).toContainText("素因数分解");
  await context.setOffline(false);
});

test("MathJax and Euler font are local, no CDN", async ({ page }) => {
  const reqs: string[] = [];
  page.on("request", (r) => reqs.push(r.url()));
  await page.goto("/?i=sin%28x%29");
  await expect(page.locator("#pods mjx-container").first()).toBeVisible();
  await page.waitForTimeout(1000);
  expect(reqs.some((u) => u.includes("fonts/mathjax-euler-font-extension/chtml.js"))).toBe(true);
  expect(reqs.filter((u) => /^https?:/.test(u) && !u.startsWith("http://localhost"))).toEqual([]);
});

test("no raw LaTeX after navigation", async ({ page }) => {
  await page.goto("/?i=42&l=en");
  await expect(page.locator("#pods mjx-container").first()).toBeVisible();
  await page.fill("#input", "sin(x)");
  await page.click("button[type=submit]");
  await expect(page.locator("#pods")).toContainText("Taylor series");
  await page.waitForTimeout(1500);
  expect(await page.locator("#pods").innerText()).not.toContain("\\[");
  await page.selectOption("#language-select", "ja");
  await page.waitForTimeout(1500);
  expect(await page.locator("#pods").innerText()).not.toContain("\\[");
  await page.click('.examples a[href*="1001"]');
  await page.waitForTimeout(1500);
  expect(await page.locator("#pods").innerText()).not.toContain("\\[");
});

test("unexpandable factorial: only Input and blank dummies during the budget trial", async ({
  page,
}) => {
  // Record every distinct on-screen state, so the assertions
  // cover the whole animation period, not just one instant:
  // partial sections (digit count etc.) must never coexist
  // with the throbber, and only the Input and blank dummy
  // section headers may pulse.
  await page.addInitScript(() => {
    const snapshots: {
      t: number;
      loading: boolean;
      headers: string[];
      anims: string[];
    }[] = [];
    (window as unknown as { __snapshots: typeof snapshots }).__snapshots = snapshots;
    setInterval(() => {
      const heads = [...document.querySelectorAll(".pod h2")];
      if (!heads.length) return;
      const snap = {
        t: Date.now(),
        loading: !!document.querySelector("#pods.loading-anim"),
        headers: heads.map((el) => el.textContent?.trim() ?? ""),
        anims: heads.map((el) => getComputedStyle(el).animationName),
      };
      const prev = snapshots[snapshots.length - 1];
      if (
        !prev ||
        prev.loading !== snap.loading ||
        prev.headers.join("|") !== snap.headers.join("|") ||
        prev.anims.join("|") !== snap.anims.join("|")
      )
        snapshots.push(snap);
    }, 25);
  });
  await page.goto("/?i=%2812345678901234590%5E98888888888%29%21&l=ja");
  await expect(page.locator(".pod h2").first()).toHaveText("入力:");
  // Digit count appears only after the budget trial, and the
  // animation is over by then.
  await expect(page.locator(".pod h2", { hasText: "桁数" })).toBeVisible({ timeout: 15000 });
  await expect(page.locator("#pods.loading-anim")).toHaveCount(0);
  await expect(page.locator("#pods")).not.toContainText("Error");
  await expect(page.locator("#pods")).not.toContainText("timeout");
  const snapshots = await page.evaluate(
    () =>
      (
        window as unknown as {
          __snapshots: { t: number; loading: boolean; headers: string[]; anims: string[] }[];
        }
      ).__snapshots,
  );
  const loading = snapshots.filter((snap) => snap.loading);
  expect(loading.length).toBeGreaterThan(0);
  for (const snap of loading) {
    // During the animation: Input plus two blank dummy
    // sections, and nothing else. No digit count, no Error.
    expect(snap.headers).toEqual(["入力:", "", ""]);
    // Only the Input and blank dummy headers pulse.
    expect(snap.anims[0]).toContain("pod-header-pulse");
    expect(snap.anims[1]).toContain("pod-header-pulse");
    expect(snap.anims[2]).toContain("pod-header-pulse");
  }
  // The budget was actually spent trialling before the digit
  // count was revealed.
  const firstDigits = snapshots.find((snap) => snap.headers.some((h) => h.includes("桁数")))!;
  expect(firstDigits.loading).toBe(false);
  expect(firstDigits.t - loading[0]!.t).toBeGreaterThan(4000);
  // And not materially beyond the 5s UI budget either.
  expect(firstDigits.t - loading[0]!.t).toBeLessThan(6000);
  // Final state: real sections, no blank dummies, no pulse.
  const final = snapshots[snapshots.length - 1]!;
  expect(final.headers).toContain("桁数:");
  expect(final.headers).not.toContain("");
  expect(final.anims.every((name) => name === "none")).toBe(true);
});
