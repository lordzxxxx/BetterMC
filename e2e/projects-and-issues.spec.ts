import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("Interactive Public Projects Map (/projects) & Civic Issue Map (/report)", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("https://*.basemaps.cartocdn.com/**", (route) => route.abort());
    await page.route("https://*.tile.openstreetmap.org/**", (route) => route.abort());
  });

  test("Public Projects Map (/projects): filters projects, records community field check-in, zero sideways scroll, and passes WCAG 2.2 AA", async ({
    page,
  }) => {
    await page.goto("/projects");
    await expect(
      page.getByRole("heading", { level: 1, name: /Interactive Public Projects Map/i }),
    ).toBeVisible();

    // Leaflet map container renders cleanly
    await expect(page.locator(".civic-leaflet-canvas")).toBeVisible();

    // Filter to DPWH 2026 projects
    await page.getByRole("button", { name: "DPWH 2026" }).click();
    await expect(page.locator(".civic-project-card").first()).toBeVisible();

    // Record a community field check-in ("Ongoing") on the first visible project card
    const firstCard = page.locator(".civic-project-card").first();
    const ongoingBtn = firstCard.getByRole("button", { name: /Ongoing/i });
    await ongoingBtn.click();
    await expect(ongoingBtn).toHaveAttribute("aria-pressed", "true");
    await expect(ongoingBtn).toContainText(/[1-9]\d*/);

    // Zero horizontal overflow
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);

    // WCAG 2.2 AA accessibility check (excluding Leaflet internal tile canvas)
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .exclude(".leaflet-container")
      .analyze();
    const severe = axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
    expect(severe).toEqual([]);
  });

  test("Civic Issue Map (/report): requires selecting barangay, publishes screened concern with CAPTCHA, toggles 1-per-device upvote, and passes WCAG 2.2 AA", async ({
    page,
  }, testInfo) => {
    const isMobileProject = testInfo.project.name === "mobile";
    const targetBarangay = isMobileProject ? "Aglayan" : "Sumpong";
    const sampleTitle = isMobileProject
      ? "Clogged roadside drainage canal near market"
      : "Broken streetlights along feeder road";
    const sampleDesc = isMobileProject
      ? "Storm drain near the highway junction backs up onto the pedestrian lane whenever afternoon rain arrives."
      : "Four consecutive lamp posts near the Purok 4 covered court have been dark for two weeks, creating a safety hazard at night.";

    // Capture the dev CAPTCHA answer returned by /api/issues?mode=challenge
    let capturedAnswer = "";
    page.on("response", async (res) => {
      if (res.url().includes("/api/issues?mode=challenge") && res.status() === 200) {
        try {
          const json = (await res.json()) as { devAnswer?: string };
          if (json.devAnswer) capturedAnswer = json.devAnswer;
        } catch {
          // ignore
        }
      }
    });

    await page.goto("/report");
    await expect(
      page.getByRole("heading", { level: 1, name: /Report a Neighborhood Concern/i }),
    ).toBeVisible();

    // Report form Barangay field starts empty (never defaults to Casisang)
    const form = page.locator("#report-concern-form");
    const brgyInput = form.getByRole("combobox", { name: /Barangay \*/i });
    await expect(brgyInput).toHaveValue("");

    // Wait for security code challenge to load
    await expect
      .poll(() => capturedAnswer.length, { timeout: 8000 })
      .toBe(6);

    await brgyInput.click();
    await brgyInput.fill(targetBarangay);
    await brgyInput.press("Enter");

    await form.locator("#issue-purok-input").fill(isMobileProject ? "Purok 2" : "Purok 4");
    await form.locator("#issue-title-input").fill(sampleTitle);
    await form.locator("#issue-desc-input").fill(sampleDesc);
    await form.locator("#issue-captcha-input").fill(capturedAnswer);

    await form.getByRole("button", { name: /Submit Neighborhood Concern/i }).click();

    // Auto-published immediately into the live issue tracker
    const issueCard = page
      .locator(".civic-issue-card")
      .filter({ hasText: sampleTitle })
      .first();
    await expect(issueCard).toBeVisible({ timeout: 10000 });
    await expect(issueCard).toContainText(/^Issue #\d{4,}/);

    // Toggle "Same issue" upvote button (reporter starts upvoted at 1 -> toggles to 0 -> toggles back to 1)
    const upvoteBtn = issueCard.locator(".civic-upvote-btn");
    await expect(upvoteBtn).toHaveAttribute("aria-pressed", "true");
    await upvoteBtn.click();
    await expect(upvoteBtn).toHaveAttribute("aria-pressed", "false");
    await upvoteBtn.click();
    await expect(upvoteBtn).toHaveAttribute("aria-pressed", "true");

    // Zero horizontal overflow
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);

    // WCAG 2.2 AA accessibility check
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .exclude(".leaflet-container")
      .analyze();
    const severe = axe.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
    expect(severe).toEqual([]);
  });
});
