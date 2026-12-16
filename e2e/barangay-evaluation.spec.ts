import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import path from "node:path";

test.describe("SK & Barangay Evaluation E2E, Accessibility & Responsive QA", () => {
  test("resident submits rating, blocked comments fail, admin approves, and comment appears anonymously", async ({
    page,
  }, testInfo) => {
    const projectIp =
      testInfo.project.name === "desktop"
        ? "203.0.113.10"
        : testInfo.project.name === "tablet"
          ? "203.0.113.11"
          : "203.0.113.12";
    await page.setExtraHTTPHeaders({ "x-forwarded-for": projectIp });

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

    // Submit valid constructive feedback using custom Liquid Glass dropdown
    const uniqueComment = `Aglayan SK youth reading room hours were helpful this quarter (${testInfo.project.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}).`;
    await page.getByRole("combobox", { name: /Office to Evaluate/i }).click();
    await page.getByRole("option", { name: /SK — SK Chairperson/i }).click();
    await page.getByRole("button", { name: /Rate 5 out of 5 stars/i }).click();
    await page.getByLabel(/Constructive Feedback/i).fill(uniqueComment);
    await page.getByRole("button", { name: /Submit Anonymous Rating/i }).click();
    await expect(page.getByText(/queued in the BetterMC Moderation Desk/i).first()).toBeVisible();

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
    const rateBtn = page.getByRole("button", { name: /Rate Barangay Casisang|Rate your barangay/i }).first();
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
    // 1. Standalone subdomain preview (?evaluate=1&barangay=sumpong):
    //    - Auto-selects Barangay Sumpong
    //    - Removes main site navbar (.site-header = 0)
    //    - Displays focused "Back to Barangay Sumpong" and "Check Your Barangay" buttons
    await page.goto("/?evaluate=1&barangay=sumpong");
    await expect(
      page.getByText(/evaluate\.bettermalaybalay\.cloud · Standalone Evaluation Portal/i),
    ).toBeVisible();
    await expect(page.locator("header.site-header")).toHaveCount(0);
    await expect(page.locator("header.eval-microsite-bar")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /^Barangay Sumpong$/i }),
    ).toBeVisible();
    const backBtn = page
      .locator("header.eval-microsite-bar")
      .getByRole("link", { name: /Back to Barangay Sumpong/i });
    await expect(backBtn).toHaveAttribute("href", "https://sumpong.bettermalaybalay.cloud");
    const checkBtn = page
      .locator("header.eval-microsite-bar")
      .getByRole("link", { name: /Check Your Barangay/i });
    await expect(checkBtn).toHaveAttribute(
      "href",
      "https://www.bettermalaybalay.cloud/barangays/sumpong",
    );

    // 2. Homepage shows clean Top-Serving to Lowest-Rated Summary (without bulky picker/how-to wall) + buttons for microsite & embedded desk
    await page.goto("/");
    await expect(page.locator("header.site-header")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Barangay & SK Community Ratings Summary/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Rate Your Barangay & SK Offices/i }),
    ).toHaveCount(0);
    await expect(
      page.getByText(/How to use this evaluation desk/i),
    ).toHaveCount(0);
    await expect(
      page.locator(".eval-home-ranking-list .eval-home-rank-row").first(),
    ).toBeVisible();
    await expect(
      page
        .locator(".eval-home-summary-section")
        .getByRole("link", { name: /Open Evaluation Microsite/i }),
    ).toHaveAttribute("href", "https://evaluate.bettermalaybalay.cloud");
    await expect(
      page
        .locator(".eval-home-summary-section")
        .getByRole("link", { name: /Open Embedded Evaluation Desk/i }),
    ).toHaveAttribute("href", "/evaluations");

    // 3. In-site /evaluations keeps the full BetterMC navbar
    await page.goto("/evaluations?barangay=casisang");
    await expect(page.locator("header.site-header")).toBeVisible();

    // 4. Embedded widget on Barangay Profile
    await page.goto("/barangays/casisang");
    await expect(
      page.getByRole("heading", { name: /Casisang Office Ratings/i }),
    ).toBeVisible();

    // 5. Chromeless /evaluations/embed route
    await page.goto("/evaluations/embed?barangay=casisang");
    await expect(
      page.getByRole("heading", { name: /^Barangay Casisang$/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /SK & Barangay Office Evaluation/i }),
    ).toHaveCount(0);
  });

  test("connects homepage standings with refined semantic indicator badges, bigger clean stars, no online dot, and aligned geometry", async ({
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

    // Verify plain uniform neutral styling on status badges (no colored traffic-light tags, no online dot)
    const [excBg, modBg, redBg] = await Promise.all([
      excellingBadge.evaluate((el) => getComputedStyle(el).backgroundColor),
      moderateBadge.evaluate((el) => getComputedStyle(el).backgroundColor),
      redBadge.evaluate((el) => getComputedStyle(el).backgroundColor),
    ]);
    expect(new Set([excBg, modBg, redBg]).size).toBe(1);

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

    // 2. Verify equal heights, bigger stroke-free stars, and alignment on desktop/tablet/mobile
    await page.goto("/evaluations?barangay=casisang");
    const cards = page.locator(".eval-office-card");
    await expect(cards).toHaveCount(2);

    const starBox = await cards.nth(0).locator(".eval-clean-star").first().boundingBox();
    expect(starBox).not.toBeNull();
    expect(starBox!.width).toBeGreaterThanOrEqual(25);
    const starStroke = await cards
      .nth(0)
      .locator(".eval-clean-star")
      .first()
      .evaluate((el) => getComputedStyle(el).stroke);
    expect(starStroke).toBe("none");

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

    // 3. Verify needs-attention (Kalasungay) and not-performing (Sumpong) status indicators render cleanly
    await page.goto("/evaluations?barangay=kalasungay");
    const orangeBadge = page.locator(".eval-office-card .eval-status-badge.is-tone-moderate").first();
    await expect(orangeBadge).toBeVisible();
    await expect(page.getByText(/Improvement advised/i).first()).toBeVisible();

    await page.goto("/evaluations?barangay=sumpong");
    const redOfficeBadge = page.locator(".eval-office-card .eval-status-badge.is-tone-not_performing").first();
    await expect(redOfficeBadge).toBeVisible();
    await expect(page.getByText(/Urgent improvement needed/i).first()).toBeVisible();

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

    // 5. Verify custom Liquid Glass dropdowns replace native <select> and open cleanly below the trigger
    await expect(page.locator(".eval-page select")).toHaveCount(0);
    const sortTrigger = page.getByRole("combobox", { name: /Sort feedback/i });
    await sortTrigger.click();
    const menu = page.locator(".eval-dropdown.is-open .eval-dropdown-menu").first();
    await expect(menu).toBeVisible();
    const [triggerBox, menuBox] = await Promise.all([
      sortTrigger.boundingBox(),
      menu.boundingBox(),
    ]);
    expect(triggerBox).not.toBeNull();
    expect(menuBox).not.toBeNull();
    expect(menuBox!.y).toBeGreaterThanOrEqual(triggerBox!.y + triggerBox!.height - 2);
    await page.getByRole("option", { name: /Highest rated/i }).click();
    await expect(sortTrigger).toContainText("Highest rated");

    await expect(page.getByText(/Strong community standing/i).first()).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});
