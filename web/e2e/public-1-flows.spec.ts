import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { sql } from "./db";
import { arrowToHeaderOption, ensurePublished, headerOption, partnerRequests, publish, resetPublic, typeInHeader } from "./public-helpers";
import { PILOT_IDS as P } from "./review-helpers";
import { E2E_EMAILS, signInAs } from "./session";
import { installTurnstileFake } from "./turnstile-fake";

/*
 * Public flows (§11.4 "Public", "Public scope for reviewers") on the production build and the pilot seed. Serial: later
 * tests build on the products earlier ones publish. resetPublic() restores the seed. D74: tests tagged @approved-only
 * assert approved-only behaviour and run in CI's first pass, on the seed, with the api recreated with
 * PUBLIC_SHOWS_UNREVIEWED=false; the others run in the main (show mode) pass that follows, and public-4-show-mode.spec.ts holds the show-mode flows. The §11.4 "Sign-in return path"
 * case stays in foundation.spec.ts (P1A), which Task 33 leaves passing: the island's props are unchanged.
 */
test.describe.configure({ mode: "serial", timeout: 120_000 });
/** §3.6 UNREVIEWED_CAUTION: never shown in approved-only mode (§11.4 D74 @approved-only). */
const CAUTION = "Some of this information has not yet been reviewed by a pharmacist. Check it before relying on it.";
test.afterAll(() => resetPublic());

test("landing: one h1, the four bands, and the lookup card shows only the brand and the pill while Napa is unapproved (§6.1, D26) @approved-only", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText("Bangladesh's medicines, traced from brand to substance and checked by a pharmacist.");
  await expect(page.locator("main")).toContainText("A record goes public only after a pharmacist approves it.");
  await expect(page.locator("main")).not.toContainText(CAUTION);
  for (const h of ["One record, three kinds of work", "How a record becomes trustworthy", "Three promises", "For partners: the same records, by API"])
    await expect(page.getByRole("heading", { name: h })).toBeVisible();
  const card = page.getByRole("group", { name: "Lookup for Napa" });
  await expect(card).toBeVisible();
  await expect(card).toContainText("Not yet reviewed by a pharmacist");
  await expect(card).toContainText("Its clinical drug, codes and interactions appear here after a pharmacist approves it.");
  await expect(card).not.toContainText("Paracetamol");
  await expect(card).not.toContainText("BDS-");
});

test("search: 'warfarin' finds the G Warfarin stub with no data from the record (§6.3, D16) @approved-only", async ({ page }) => {
  await page.goto("/search?q=warfarin");
  await expect(page.locator("h1")).toHaveText('Results for "warfarin"');
  await expect(page.getByText("A pharmacist hasn't approved this record yet, so its substance, codes and interactions are hidden.")).toBeVisible();
  await expect(page.locator(`a[href="/products/${P.warfarin}"]`).first()).toBeVisible();
  await expect(page.locator("main")).not.toContainText("BDS-000003");
});

test("the stub page: the trade name, the pill and the batch, and nothing of the record (§6.4) @approved-only", async ({ page }) => {
  await page.goto(`/products/${P.warfarin}`);
  await expect(page.locator("h1")).toHaveText("G Warfarin");
  await expect(page.getByText("Not yet reviewed by a pharmacist").first()).toBeVisible();
  await expect(page.getByText(/This is not the same as "not found" or "no data"\. The record exists and is in review in batch /)).toBeVisible();
  for (const hidden of ["Warfarin Sodium", "DDInter1951", "BDS-000003", "What's in it"])
    await expect(page.locator("main")).not.toContainText(hidden);
  await expect(page.locator("main")).not.toContainText(CAUTION);
});

test("an unknown product id is a 404 with the not-found sentence (§6.4)", async ({ page }) => {
  const res = await page.goto("/products/no-such-product");
  expect(res?.status()).toBe(404);
  await expect(page.locator("h1")).toHaveText("No medicine with the id no-such-product.");
});

test("approved: 'paracetamol' finds Napa through the DGDA name, and the product page shows the record (§6.3, §6.5)", async ({ page }) => {
  publish(P.napa, P.aspirin, P.warfarin);
  await page.goto("/search?q=paracetamol");
  await expect(page.locator("h1")).toHaveText('Results for "paracetamol"');
  await page.locator(`a[href="/products/${P.napa}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(`/products/${P.napa}$`));
  await expect(page.locator("h1")).toHaveText("Napa");
  await expect(page.getByText("Approved by a pharmacist").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "What's in it" })).toBeVisible();
  // "With other approved medicines" in approved-only mode, "With other medicines" in show mode (§6.10)
  await expect(page.getByRole("heading", { name: /^With other (approved )?medicines$/ })).toBeVisible();
  await expect(page.getByText("From DDInter 2.0").first()).toBeVisible();
  // a pair card says "Pair not yet reviewed…"; the unclassified panel's bracket says "(pair not yet reviewed…)"
  await expect(page.getByText(/pair not yet reviewed by a senior pharmacist/i).first()).toBeVisible();
});

test("'warfrin' suggests Warfarin once G Warfarin is public (§6.3, §7.4 P4) @approved-only", async ({ page }) => {
  publish(P.warfarin);   // the @approved-only pass skips the show-mode test that publishes it
  await page.goto("/search?q=warfrin");
  await expect(page.locator("h1")).toHaveText('No medicines match "warfrin"');
  const link = page.getByRole("link", { name: "Search for Warfarin" });
  await expect(link).toHaveAttribute("href", "/search?q=Warfarin");
  await link.click();
  await expect(page.locator("h1")).toHaveText('Results for "Warfarin"');
});

test("the substance page from the product page: entries, products and source links (§6.6)", async ({ page }) => {
  await page.goto(`/products/${P.napa}`);
  await page.locator('a[href^="/substances/BDS-000001"]').first().click();
  await expect(page.locator("h1")).toContainText("Paracetamol (acetaminophen)");   // D82: local name first
  await expect(page.getByRole("heading", { name: "DDInter entries" })).toBeVisible();
  await expect(page.locator(`a[href="/products/${P.napa}"]`).first()).toBeVisible();
});

test("public scope for reviewers: a pharmacist sees the stub on /products and 'not yet reviewed' on /check (§2.2, §11.4) @approved-only", async ({ browser }) => {
  publish(P.napa);   // the @approved-only pass skips the show-mode test that publishes it; afterAll resets it
  const ctx = await browser.newContext();
  await signInAs(ctx, "pharmacist");
  const page = await ctx.newPage();
  await page.goto(`/products/${P.domperidone}`);
  await expect(page.locator("h1")).toHaveText("Domperidone");
  await expect(page.getByRole("heading", { name: "What's in it" })).toHaveCount(0);
  await page.goto(`/check?ids=${P.napa}&ids=${P.domperidone}`);
  await expect(page.getByText(/Not yet reviewed by a pharmacist, 1 product/)).toBeVisible();
  await expect(page.locator("main")).not.toContainText(CAUTION);
  await page.goto("/search?q=warfarin");
  await expect(page.locator("main")).not.toContainText(CAUTION);
  await ctx.close();
});

test("welcome states: a reader sees their own email once; a pharmacist sees the batch and the desk button (§6.2)", async ({ browser }) => {
  const reader = await browser.newContext();
  await signInAs(reader, "user", "E2E Reader");
  const r = await reader.newPage();
  await r.goto("/signin?welcome=1");
  await expect(r.getByRole("heading", { name: "You're signed in as a reader" })).toBeVisible();
  await expect(r.locator("main").getByText(E2E_EMAILS.user)).toHaveCount(1);
  await expect(r.getByRole("link", { name: "Search medicines" })).toHaveAttribute("href", "/search");
  await reader.close();

  const pharm = await browser.newContext();
  await signInAs(pharm, "pharmacist");
  const p = await pharm.newPage();
  await p.goto("/signin?welcome=1");
  await expect(p.getByRole("heading", { name: /^You're a pharmacist reviewer for batch / })).toBeVisible();
  await expect(p.getByText("Your approval publishes the record.", { exact: false })).toBeVisible();
  await expect(p.getByRole("link", { name: "Open the review desk" })).toHaveAttribute("href", "/review");
  await expect(p.locator("main")).not.toContainText(E2E_EMAILS.pharmacist);
  await pharm.close();
});

/*
 * The two public write forms post natively and the server answers 303 to the page with the outcome and its #anchor, so
 * with JavaScript too the browser keeps the fragment and lands on the outcome line (a server action's soft navigation
 * dropped it and unmounted the focused submit button, leaving a screen-reader user nowhere: Task 37 fix round 1).
 */
test("report a problem: a signed-in reader's report lands on the outcome at #flag (§6.5)", async ({ browser }) => {
  const ctx = await browser.newContext();
  await signInAs(ctx, "user", "E2E Reader");
  const p = await ctx.newPage();
  await installTurnstileFake(p, "pass");
  try {
    await p.goto(`/products/${P.napa}`);
    await p.getByText("Report a problem with this record").click();
    await p.getByLabel("What's wrong? The IntelliDrugs team reads this.").fill("E2E: the pack size looks wrong.");
    await expect(p.locator('#flag form input[name="cf-turnstile-response"]')).toHaveValue(/.+/, { timeout: 20_000 });
    await p.getByRole("button", { name: "Send report" }).click();
    await expect(p).toHaveURL(new RegExp(`/products/${P.napa}\\?flag=sent#flag$`));
    const line = p.locator("#flag > p").filter({ hasText: "Thank you." });
    await expect(line).toHaveText("Thank you. Your flag was sent to the reviewers.");
    await expect(line).toBeInViewport();
    expect(sql(`SELECT count(*) FROM ops.flag WHERE target_type = 'product' AND target_id = '${P.napa}' AND reporter_email = '${E2E_EMAILS.user}'`)).toBe("1");
  } finally {
    sql(`DELETE FROM ops.flag WHERE target_type = 'product' AND reporter_email = '${E2E_EMAILS.user}'`);
    await ctx.close();
  }
});

test("partner access: signed out sees the sign-in line; signed in sends a request stored as a flag (§6.9)", async ({ browser, page }) => {
  await page.goto("/partners");
  await expect(page.getByText("Sign in first. Access is granted by the IntelliDrugs team.")).toBeVisible();
  await expect(page.locator("form textarea")).toHaveCount(0);

  const ctx = await browser.newContext();
  await signInAs(ctx, "user", "E2E Reader");
  const p = await ctx.newPage();
  await installTurnstileFake(p, "pass");
  await p.goto("/partners");
  await p.getByLabel("Organisation").fill("E2E Clinic");
  await p.getByLabel("Kind of system").selectOption("EMR");
  await p.getByLabel("What you will build").fill("Check a patient's medicines at the prescribing step.");
  await p.getByLabel("Expected checks per day").selectOption("Under 1,000");
  await expect(p.locator('#request form input[name="cf-turnstile-response"]')).toHaveValue(/.+/, { timeout: 20_000 });
  await p.getByRole("button", { name: "Request partner access" }).click();
  await expect(p).toHaveURL(/\/partners\?partner=sent#request$/);
  // The outcome is a plain paragraph with no role (Task 34 Ruling: §10.2 allows one polite live region per page).
  const line = p.locator("#request p").filter({ hasText: "Request sent." });
  await expect(line).toHaveText(`Request sent. The IntelliDrugs team replies to ${E2E_EMAILS.user}.`);
  await expect(line).toBeInViewport();
  expect(partnerRequests(E2E_EMAILS.user)[0]).toBe("Organisation: E2E Clinic");
  await ctx.close();
});

/*
 * Final review finding 1 (G3): Domperidone (coverage none) approved while Napa, Aspirin and G Warfarin are public. Its
 * pairs with them were never checked, so the page must say so; the §6.5 empty sentence ("No other approved medicine has
 * an interaction … yet") would read as safety.
 */
test("an approved no-data product lists each approved partner as not checked, never the empty line (§6.5, G3)", async ({ page }) => {
  publish(P.domperidone);
  await page.goto(`/products/${P.domperidone}`);
  await expect(page.locator("h1")).toHaveText("Domperidone");
  const other = page.locator("div:has(> #with-other)");
  await expect(other.getByRole("heading", { name: /^With other (approved )?medicines$/ })).toBeVisible();
  await expect(other).not.toContainText("No other approved medicine has an interaction");
  await expect(other).not.toContainText("No other medicine on IntelliDrugs has an interaction");
  const block = other.locator(".nodata-block.hatch");
  await expect(block).toHaveCount(1);
  await expect(block.locator(".nodata-title")).toContainText("Domperidone");
  await expect(block).toContainText(/Not checked: Domperidone \+ Paracetamol \(acetaminophen\), in 1 (approved )?brand/);
  expect(await block.locator(".nodata-pairs").filter({ hasText: /^Not checked: Domperidone \+ / }).count()).toBeGreaterThanOrEqual(3);
});

/*
 * Final review finding 2 (Review Focus 2): a C0 control in q or an over-long or control-bearing id once answered 500 with
 * Next's bare __next_error__ document. Each now answers the site's own page, with the header and the skip link.
 */
test("hostile URLs answer the site's own pages, never a 500 (Review Focus 2)", async ({ page }) => {
  const cases: [string, number, RegExp][] = [
    ["/search?q=ab%00", 200, /^Results for "ab"$|^No medicines match "ab"$/],
    ["/search?q=%00%00", 200, /^Medicines$/],   // D75 (§6.11.2): blank after the controls read as spaces, so the medicine list
    ["/search?q=a%1F", 200, /^Search medicines$/],
    [`/products/${"x".repeat(5000)}`, 404, /^No medicine with the id /],
    ["/products/napa%00", 404, /^No medicine with the id /],
    [`/substances/${"B".repeat(5000)}`, 404, /.+/],
  ];
  for (const [url, status, h1] of cases) {
    const res = await page.goto(url);
    expect(res?.status(), url).toBe(status);
    // A notFound() page is Next 15's __next_error__ document with the not-found tree streamed in (app/not-found.tsx); a
    // 200 must be the plain site document.
    if (status === 200) await expect(page.locator("html"), url).not.toHaveAttribute("id", "__next_error__");
    await expect(page.getByRole("link", { name: "Skip to content" }), url).toBeAttached();
    await expect(page.locator("h1"), url).toHaveText(h1);
  }
});

/*
 * D75 (§6.11, §6.11.4), approved-only mode: the header search suggests only approved medicines, and /search with no query
 * lists only approved medicines A to Z, each with the approved pill and no caution.
 */
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
async function axe(page: Page, state: string): Promise<void> {
  await page.waitForTimeout(300);
  const found = (await new AxeBuilder({ page }).withTags(WCAG).exclude("iframe").analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`);
  expect(found, state).toEqual([]);
}

test("header search: 'nap' suggests Napa; ArrowDown and Enter open it; Enter alone searches (§6.11.1) @approved-only", async ({ page }) => {
  ensurePublished(P.napa);   // afterAll resets it
  await page.goto("/search?q=paracetamol");
  await typeInHeader(page, "nap", "Napa");
  await expect(headerOption(page, "Napa")).not.toContainText("Not yet reviewed by a pharmacist");
  await expect(page.locator("#hs-list > li").last()).toHaveText("All results for “nap”");
  await axe(page, "header list open");
  await arrowToHeaderOption(page, "Napa");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/products/${P.napa}$`));
  await expect(page.locator("h1")).toHaveText("Napa");

  const box = await typeInHeader(page, "nap", "Napa");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=nap$/);
  await expect(page.locator("h1")).toHaveText('Results for "nap"');
});

test("/search with no query lists the approved medicines A to Z, and a letter filters the list (§6.11.2) @approved-only", async ({ page }) => {
  ensurePublished(P.napa);
  await page.goto("/search");
  const main = page.locator("main");
  await expect(page.locator("h1")).toHaveText("Medicines");
  await expect(main).toContainText("Every medicine on IntelliDrugs, A to Z.");
  await expect(main).toContainText(/\d+ medicines?/);
  const bar = page.getByRole("navigation", { name: "Browse by first letter" });
  await expect(bar.getByRole("link", { name: "All", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(main.locator(`article a[href="/products/${P.napa}"]`)).toBeVisible();
  await expect(main.locator("article", { has: page.locator(`a[href="/products/${P.napa}"]`) })).toContainText("Approved by a pharmacist");
  await expect(main.locator(`a[href="/products/${P.metformin}"]`)).toHaveCount(0);   // never approved here: never listed
  await expect(main).not.toContainText(CAUTION);
  await expect(main).not.toContainText("Not yet reviewed by a pharmacist");
  await axe(page, "/search, the medicine list");

  await bar.getByRole("link", { name: "N", exact: true }).click();
  await expect(page).toHaveURL(/\/search\?letter=N$/);
  await expect(bar.getByRole("link", { name: "N", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(main).toContainText(/\d+ medicines? starting with N/);
  const names = await main.locator("article a[href^='/products/']").allTextContents();
  expect(names).toContain("Napa");
  for (const name of names) expect(name, name).toMatch(/^[Nn]/);
});
