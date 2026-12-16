import { test, expect } from "@playwright/test";

test.describe("Site-Wide Scroll-Aware Navbar (Ease Out on Scroll Down, Ease In on Scroll Up)", () => {
  test("eases out on downward scroll and eases back in on upward scroll across main site and microsites", async ({
    page,
  }) => {
    // 1. Main BetterMC site (/)
    await page.goto("/");
    const mainHeader = page.locator("header.site-header");
    await expect(mainHeader).toBeVisible();
    await expect(mainHeader).toHaveAttribute("data-scroll-hidden", "false");

    // Verify sticky positioning on desktop, tablet, and mobile
    const pos = await mainHeader.evaluate((el) => getComputedStyle(el).position);
    expect(pos).toBe("sticky");

    // Scroll down past threshold -> eases out smoothly
    await page.evaluate(() => window.scrollTo(0, 60));
    await page.waitForTimeout(80);
    await page.evaluate(() => window.scrollTo(0, 420));
    await expect(mainHeader).toHaveAttribute("data-scroll-hidden", "true");
    await page.waitForTimeout(360);
    const hiddenStyles = await mainHeader.evaluate((el) => ({
      opacity: getComputedStyle(el).opacity,
      pointerEvents: getComputedStyle(el).pointerEvents,
    }));
    expect(Number(hiddenStyles.opacity)).toBeLessThan(0.05);
    expect(hiddenStyles.pointerEvents).toBe("none");

    // Scroll up -> eases back in smoothly
    await page.evaluate(() => window.scrollTo(0, 320));
    await expect(mainHeader).toHaveAttribute("data-scroll-hidden", "false");
    await page.waitForTimeout(420);
    const revealedStyles = await mainHeader.evaluate((el) => ({
      opacity: getComputedStyle(el).opacity,
      pointerEvents: getComputedStyle(el).pointerEvents,
    }));
    expect(Number(revealedStyles.opacity)).toBeGreaterThan(0.95);
    expect(revealedStyles.pointerEvents).not.toBe("none");

    // 2. Evaluation page (/evaluations)
    await page.goto("/evaluations?barangay=casisang");
    await expect(mainHeader).toHaveAttribute("data-scroll-hidden", "false");
    await page.evaluate(() => window.scrollTo(0, 50));
    await page.waitForTimeout(80);
    await page.evaluate(() => window.scrollTo(0, 460));
    await expect(mainHeader).toHaveAttribute("data-scroll-hidden", "true");
    await page.evaluate(() => window.scrollTo(0, 360));
    await expect(mainHeader).toHaveAttribute("data-scroll-hidden", "false");

    // 3. Standalone Barangay Microsite (casisang.localhost)
    const port = new URL(page.url()).port;
    const portSuffix = port ? `:${port}` : "";
    await page.goto(`http://casisang.localhost${portSuffix}/`);
    const microHeader = page.locator("header.microsite-header");
    await expect(microHeader).toBeVisible();
    await expect(microHeader).toHaveAttribute("data-scroll-hidden", "false");
    await page.evaluate(() => window.scrollTo(0, 50));
    await page.waitForTimeout(80);
    await page.evaluate(() => window.scrollTo(0, 420));
    await expect(microHeader).toHaveAttribute("data-scroll-hidden", "true");
    await page.evaluate(() => window.scrollTo(0, 300));
    await expect(microHeader).toHaveAttribute("data-scroll-hidden", "false");

    // 4. Standalone City Office Microsite (peso.localhost)
    await page.goto(`http://peso.localhost${portSuffix}/`);
    await expect(microHeader).toBeVisible();
    await expect(microHeader).toHaveAttribute("data-scroll-hidden", "false");
    await page.evaluate(() => window.scrollTo(0, 50));
    await page.waitForTimeout(80);
    await page.evaluate(() => window.scrollTo(0, 420));
    await expect(microHeader).toHaveAttribute("data-scroll-hidden", "true");
    await page.evaluate(() => window.scrollTo(0, 300));
    await expect(microHeader).toHaveAttribute("data-scroll-hidden", "false");
  });
});
