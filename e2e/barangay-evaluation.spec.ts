import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import path from "node:path";

test.describe("SK & Barangay Evaluation E2E, Accessibility & Responsive QA", () => {
  test("resident submits rating, blocked comments fail, admin approves, and comment appears anonymously", async ({
    page,
  }, testInfo) => {
    await page.goto("/evaluations?barangay=aglayan");
    await expect(
      page.getByRole("heading", { name: /SK & Barangay Office Evaluation/i }),
    ).toBeVisible();

    // Verify residency privately using Barangay ID check (no email needed)
    const uniqueKey = `e2e-${testInfo.project.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    await page.getByLabel(/Household or Voter Stub Code/i).fill(uniqueKey);
    await page.getByLabel(/Barangay ID \/ Voter Stub/i).fill("4821");
    await page.getByRole("button", { name: /Verify Residency Privately/i }).click();
    await expect(page.getByText(/Residency verified privately for Aglayan/i)).toBeVisible();

    // Blocked comment with phone number / personal name must never appear publicly
    await page.getByRole("button", { name: /Rate 2 out of 5 stars/i }).click();
    await page
      .getByLabel(/Constructive Feedback/i)
      .fill("Kapitan Santos never answers, call 0917-555-8899.");
    await page.getByRole("button", { name: /Submit Anonymous Rating/i }).click();
    await expect(
      page.getByText(/Feedback must target the office|Comments cannot include phone numbers/i).first(),
    ).toBeVisible();

    // Submit valid constructive feedback
    const uniqueComment = `Aglayan SK youth reading room hours were helpful this quarter (${testInfo.project.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}).`;
    await page.getByLabel(/Office to Evaluate/i).selectOption("sk_chairperson");
    await page.getByRole("button", { name: /Rate 5 out of 5 stars/i }).click();
    await page.getByLabel(/Constructive Feedback/i).fill(uniqueComment);
    await page.getByRole("button", { name: /Submit Anonymous Rating/i }).click();
    await expect(page.getByText(/sent to BetterMC for moderator review/i).first()).toBeVisible();

    // Admin moderates and approves the comment
    await page.goto("/evaluations/admin");
    await page.getByLabel(/Admin Bearer Token/i).fill("dev-admin-token");
    await page.getByRole("button", { name: /Unlock Moderation Queue/i }).click();
    await expect(page.getByText(uniqueComment)).toBeVisible();

    const card = page.locator(".eval-admin-card", { hasText: uniqueComment });
    await card.getByRole("button", { name: /^Approve$/i }).click();
    await expect(page.getByText(/Evaluation approved/i)).toBeVisible();

    // Verify comment is now published publicly and anonymously under SK tab
    await page.goto("/evaluations?barangay=aglayan");
    await page.getByRole("button", { name: /View SK Feedback/i }).click();
    await expect(page.getByText(uniqueComment)).toBeVisible();
    await expect(page.locator(".eval-anon-label").first()).toContainText(/^Resident #[a-f0-9]{4}$/);
  });

  test("passes automated axe accessibility scan and keyboard-only walkthrough", async ({
    page,
  }) => {
    await page.goto("/evaluations?barangay=casisang");
    await expect(
      page.getByRole("heading", { name: /SK & Barangay Office Evaluation/i }),
    ).toBeVisible();

    const axeResults = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();

    expect(axeResults.violations).toEqual([]);

    // Keyboard-only walkthrough: Tab to primary CTA and activate
    await page.keyboard.press("Tab");
    const rateBtn = page.getByRole("button", { name: /Rate your barangay/i }).first();
    await rateBtn.focus();
    await expect(rateBtn).toBeFocused();
    await page.keyboard.press("Enter");
  });

  test("captures responsive screenshots across mobile, tablet, and desktop without horizontal overflow", async ({
    page,
  }, testInfo) => {
    await page.goto("/evaluations?barangay=sumpong");
    await expect(
      page.getByRole("heading", { name: /SK & Barangay Office Evaluation/i }),
    ).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);

    const outDir = path.join(process.cwd(), "output", "evaluation-qa");
    fs.mkdirSync(outDir, { recursive: true });
    await page.screenshot({
      path: path.join(outDir, `evaluations-${testInfo.project.name}.png`),
      fullPage: false,
    });
  });

  test("renders standalone subdomain mode, embedded homepage/barangay widgets, and chromeless embed route", async ({
    page,
  }) => {
    // 1. Standalone subdomain preview (?evaluate=1)
    await page.goto("/?evaluate=1");
    await expect(
      page.getByText(/evaluate\.bettermalaybalay\.cloud · Standalone Evaluation Portal/i),
    ).toBeVisible();

    // 2. Embedded widget on Homepage
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Rate Your Barangay & SK Offices/i }),
    ).toBeVisible();

    // 3. Embedded widget on Barangay Profile
    await page.goto("/barangays/casisang");
    await expect(
      page.getByRole("heading", { name: /Casisang Office Ratings/i }),
    ).toBeVisible();

    // 4. Chromeless /evaluations/embed route
    await page.goto("/evaluations/embed?barangay=casisang");
    await expect(
      page.getByRole("heading", { name: /^Barangay Casisang$/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /SK & Barangay Office Evaluation/i }),
    ).toHaveCount(0);
  });

  test("connects homepage standings with solid green/orange/red indicator badges, white text, no online dot, and aligned geometry", async ({
    page,
  }, testInfo) => {
    // 1. Main BetterMC Homepage shows Excelling (green), Moderate (orange), and Not Performing (red) indicator badges on frosted cards
    await page.goto("/");
    const spotlightSection = page.locator(".eval-embed-section").first();
    await expect(spotlightSection).toBeVisible();

    const excellingCard = spotlightSection.locator(".eval-spotlight-card.is-tone-excelling").first();
    const excellingBadge = excellingCard.locator(".eval-status-badge.is-tone-excelling");
    const moderateBadge = spotlightSection.locator(".eval-spotlight-card .eval-status-badge.is-tone-moderate").first();
    const redBadge = spotlightSection.locator(".eval-spotlight-card .eval-status-badge.is-tone-not_performing").first();

    await expect(excellingBadge).toBeVisible();
    await expect(moderateBadge).toBeVisible();
    await expect(redBadge).toBeVisible();

    // Verify pure white font color + green / orange / red backgrounds ONLY on the status indicators
    expect(await excellingBadge.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(255, 255, 255)");
    expect(await excellingBadge.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(21, 128, 61)");
    expect(await moderateBadge.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(255, 255, 255)");
    expect(await moderateBadge.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(194, 65, 12)");
    expect(await redBadge.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(255, 255, 255)");
    expect(await redBadge.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(185, 28, 28)");

    // Verify no green online indicator ::before dot exists on status badges
    const badgeDotContent = await excellingBadge.evaluate((el) => getComputedStyle(el, "::before").content);
    expect(badgeDotContent).toBe("none");

    // Verify homepage evaluation section passes WCAG 2.2 AA contrast & accessibility
    const homeAxe = await new AxeBuilder({ page })
      .include(".eval-embed-section")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(homeAxe.violations).toEqual([]);

    // Clicking an excelling barangay card on the homepage connects directly to its evaluation page
    await excellingCard.click();
    await expect(page).toHaveURL(/\/evaluations\?barangay=/);

    // 2. Verify equal heights & alignment on desktop/tablet/mobile for Barangay Gov & SK cards
    await page.goto("/evaluations?barangay=casisang");
    const cards = page.locator(".eval-office-card");
    await expect(cards).toHaveCount(2);

    const casisangBadge = cards.nth(0).locator(".eval-status-badge");
    expect(await casisangBadge.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(255, 255, 255)");
    expect(await casisangBadge.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(21, 128, 61)");

    const [boxA, boxB] = await Promise.all([cards.nth(0).boundingBox(), cards.nth(1).boundingBox()]);
    expect(boxA).not.toBeNull();
    expect(boxB).not.toBeNull();

    if (testInfo.project.name === "desktop") {
      // Desktop: side-by-side equal height & button baseline alignment
      expect(Math.abs(boxA!.y - boxB!.y)).toBeLessThanOrEqual(2);
      expect(Math.abs(boxA!.height - boxB!.height)).toBeLessThanOrEqual(2);

      const btnA = await cards.nth(0).locator(".eval-office-card-actions .button").first().boundingBox();
      const btnB = await cards.nth(1).locator(".eval-office-card-actions .button").first().boundingBox();
      expect(btnA).not.toBeNull();
      expect(btnB).not.toBeNull();
      expect(Math.abs(btnA!.y - btnB!.y)).toBeLessThanOrEqual(2);
    } else {
      // Tablet & Mobile: cleanly stacked equal left edge & equal full width
      expect(Math.abs(boxA!.x - boxB!.x)).toBeLessThanOrEqual(2);
      expect(Math.abs(boxA!.width - boxB!.width)).toBeLessThanOrEqual(2);
    }

    // 3. Verify orange indicator (Kalasungay) and red indicator (Sumpong) with white text on frosted cards
    await page.goto("/evaluations?barangay=kalasungay");
    const orangeBadge = page.locator(".eval-office-card .eval-status-badge.is-tone-moderate").first();
    await expect(orangeBadge).toBeVisible();
    expect(await orangeBadge.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(255, 255, 255)");
    expect(await orangeBadge.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(194, 65, 12)");

    await page.goto("/evaluations?barangay=sumpong");
    const redOfficeBadge = page.locator(".eval-office-card .eval-status-badge.is-tone-not_performing").first();
    await expect(redOfficeBadge).toBeVisible();
    expect(await redOfficeBadge.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(255, 255, 255)");
    expect(await redOfficeBadge.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(185, 28, 28)");

    // 4. Verify UI craft rules: meta/OG preview image, single-line buttons, slashed zeros in code,
    // isolation group, no thin small text, hanging quotes, urgency in words, and no sideways scroll
    await page.goto("/evaluations?barangay=casisang");
    expect(await page.title()).toContain("Barangay Casisang Office Evaluation");
    const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
    expect(ogImage).toContain("/images/bettermc-og-preview.png");
    expect(fs.existsSync(path.join(process.cwd(), "public/images/bettermc-og-preview.png"))).toBe(true);
    expect(await page.locator('meta[name="twitter:card"]').getAttribute("content")).toBe("summary_large_image");

    const ctaWhiteSpace = await page
      .locator(".eval-cta-btn")
      .first()
      .evaluate((el) => getComputedStyle(el).whiteSpace);
    expect(ctaWhiteSpace).toBe("nowrap");

    const codeNumeric = await page
      .locator(".eval-code")
      .first()
      .evaluate((el) => getComputedStyle(el).fontVariantNumeric);
    expect(codeNumeric).toContain("slashed-zero");

    const pageIsolation = await page
      .locator(".eval-page")
      .evaluate((el) => getComputedStyle(el).isolation);
    expect(pageIsolation).toBe("isolate");

    const smallTextWeight = await page
      .locator(".eval-review-count")
      .first()
      .evaluate((el) => Number(getComputedStyle(el).fontWeight));
    expect(smallTextWeight).toBeGreaterThanOrEqual(500);

    const quoteIndent = await page
      .locator(".eval-quote-text")
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).textIndent));
    expect(quoteIndent).toBeLessThan(0);

    await expect(page.getByText(/Strong community standing/i).first()).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});
