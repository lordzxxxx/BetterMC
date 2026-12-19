import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

type RouteAuditTarget = {
  label: string;
  url: (portSuffix: string) => string;
  expectBottomDock?: boolean;
  expectMicrositePillRail?: boolean;
};

const MAIN_AND_MICROSITE_ROUTES: RouteAuditTarget[] = [
  { label: "Home", url: () => "/", expectBottomDock: true },
  { label: "Services", url: () => "/services", expectBottomDock: true },
  { label: "City Offices Directory", url: () => "/offices", expectBottomDock: true },
  { label: "City Office Profile (Mayor)", url: () => "/offices/mayor", expectBottomDock: true },
  { label: "Barangays Directory", url: () => "/barangays", expectBottomDock: true },
  { label: "Barangay Profile (Casisang)", url: () => "/barangays/casisang", expectBottomDock: true },
  { label: "Government", url: () => "/government", expectBottomDock: true },
  { label: "Legislation", url: () => "/legislation", expectBottomDock: true },
  { label: "Public Hearings", url: () => "/hearings", expectBottomDock: true },
  { label: "Budget", url: () => "/budget", expectBottomDock: true },
  {
    label: "Procurement Livestreams",
    url: () => "/procurement/livestreams",
    expectBottomDock: true,
  },
  {
    label: "Procurement Infrastructure Awards",
    url: () => "/procurement/infrastructure-awards",
    expectBottomDock: true,
  },
  {
    label: "Procurement Goods & Services Awards",
    url: () => "/procurement/goods-awards",
    expectBottomDock: true,
  },
  { label: "Transparency", url: () => "/transparency", expectBottomDock: true },
  { label: "Disaster Monitoring", url: () => "/disaster-monitoring", expectBottomDock: true },
  {
    label: "Evaluations (Main Site)",
    url: () => "/evaluations?barangay=casisang",
    expectBottomDock: true,
  },
  {
    label: "Evaluations (Embed)",
    url: () => "/evaluations/embed?barangay=casisang",
    expectBottomDock: false,
  },
  {
    label: "Evaluation Standalone Microsite",
    url: (p) => `http://evaluate.localhost${p}/?barangay=casisang`,
    expectBottomDock: false,
  },
  {
    label: "City Office Microsite (Mayor)",
    url: (p) => `http://mayor.localhost${p}/`,
    expectBottomDock: false,
    expectMicrositePillRail: true,
  },
  {
    label: "City Office Microsite (PESO)",
    url: (p) => `http://peso.localhost${p}/`,
    expectBottomDock: false,
    expectMicrositePillRail: true,
  },
  {
    label: "Barangay Microsite (Casisang)",
    url: (p) => `http://casisang.localhost${p}/`,
    expectBottomDock: false,
    expectMicrositePillRail: true,
  },
  {
    label: "School Microsite (Bangcud Central)",
    url: (p) => `http://bangcud-central-school.localhost${p}/`,
    expectBottomDock: false,
    expectMicrositePillRail: true,
  },
];

const HORIZONTAL_SCROLLER_SELECTORS = [
  ".procurement-page-nav",
  ".legislation-tabs",
  ".news-category-filter-bar",
  ".barangay-disclosure-tabs",
  ".microsite-mobile-pill-track",
  ".directory-toolbar .tabs",
  ".noah-timeline-pills",
  ".wx-hourly-strip",
  ".weather-hour-list",
];

async function assertCleanMobileLayout(
  page: Page,
  routeLabel: string,
  options: { expectBottomDock?: boolean; expectMicrositePillRail?: boolean } = {},
) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(180);

  const diagnostics = await page.evaluate((scrollerSelectors) => {
    const docEl = document.documentElement;
    const viewportWidth = window.innerWidth;
    const docOverflow = docEl.scrollWidth - docEl.clientWidth;
    const bodyOverflow = document.body.scrollWidth - docEl.clientWidth;

    const scrollerIssues: string[] = [];
    for (const sel of scrollerSelectors) {
      for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;

        const isOverflowing = el.scrollWidth > el.clientWidth + 2;
        if (isOverflowing) {
          if (style.justifyContent === "center") {
            scrollerIssues.push(
              `${sel} uses justify-content: center while overflowing (${el.scrollWidth}px > ${el.clientWidth}px)`,
            );
          }
          const firstChild = el.firstElementChild as HTMLElement | null;
          if (firstChild) {
            const firstRect = firstChild.getBoundingClientRect();
            const padLeft = Number.parseFloat(style.paddingLeft) || 0;
            if (firstRect.left < rect.left + padLeft - 4) {
              scrollerIssues.push(
                `${sel} first item is clipped on the left (${Math.round(firstRect.left)}px < ${Math.round(rect.left + padLeft)}px)`,
              );
            }
          }
        }
        if (rect.right > viewportWidth + 2) {
          scrollerIssues.push(
            `${sel} extends beyond viewport right edge (${Math.round(rect.right)}px > ${viewportWidth}px)`,
          );
        }
      }
    }

    const dock = document.querySelector<HTMLElement>(".mobile-bottom-app-bar");
    let dockVisible = false;
    const dockIssues: string[] = [];
    if (dock) {
      const dockStyle = getComputedStyle(dock);
      dockVisible = dockStyle.display !== "none" && dock.getBoundingClientRect().height > 0;
      if (dockVisible) {
        for (const link of Array.from(dock.querySelectorAll<HTMLAnchorElement>("a"))) {
          const linkRect = link.getBoundingClientRect();
          if (linkRect.height < 44) {
            dockIssues.push(
              `Bottom dock link "${link.textContent?.trim()}" height ${Math.round(linkRect.height)}px < 44px`,
            );
          }
          const label = link.querySelector<HTMLElement>("span");
          if (label && label.scrollWidth > link.clientWidth + 1) {
            dockIssues.push(
              `Bottom dock label "${label.textContent?.trim()}" truncated (${label.scrollWidth}px > ${link.clientWidth}px)`,
            );
          }
        }
      }
    }

    const pillRail = document.querySelector<HTMLElement>(".microsite-mobile-pill-rail");
    const pillRailVisible = Boolean(
      pillRail &&
        getComputedStyle(pillRail).display !== "none" &&
        pillRail.getBoundingClientRect().height > 0,
    );

    return {
      viewportWidth,
      docOverflow,
      bodyOverflow,
      scrollerIssues,
      dockVisible,
      dockIssues,
      pillRailVisible,
    };
  }, HORIZONTAL_SCROLLER_SELECTORS);

  expect(
    diagnostics.docOverflow,
    `[${routeLabel}] documentElement horizontal overflow (${diagnostics.docOverflow}px at ${diagnostics.viewportWidth}px)`,
  ).toBeLessThanOrEqual(1);
  expect(
    diagnostics.bodyOverflow,
    `[${routeLabel}] body horizontal overflow (${diagnostics.bodyOverflow}px at ${diagnostics.viewportWidth}px)`,
  ).toBeLessThanOrEqual(1);
  expect(
    diagnostics.scrollerIssues,
    `[${routeLabel}] horizontal scroller clipping issues`,
  ).toEqual([]);
  expect(
    diagnostics.dockIssues,
    `[${routeLabel}] bottom mobile dock issues`,
  ).toEqual([]);

  if (options.expectBottomDock) {
    expect(diagnostics.dockVisible, `[${routeLabel}] mobile bottom app bar should be visible`).toBe(
      true,
    );
  }
  if (options.expectMicrositePillRail) {
    expect(
      diagnostics.pillRailVisible,
      `[${routeLabel}] microsite mobile quick-jump pill rail should be visible`,
    ).toBe(true);
  }
}

test.describe("BetterMC Native Mobile App QA Suite", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("https://api.open-meteo.com/**", (route) => route.abort());
    await page.route("https://*.tile.openstreetmap.org/**", (route) => route.abort());
  });

  test("PWA app shell manifest & mobile meta tags are served properly", async ({
    page,
    request,
  }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifest = await manifestRes.json();
    expect(manifest.display).toBe("standalone");
    expect(manifest.theme_color).toBe("#123e9b");
    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons.length).toBeGreaterThanOrEqual(1);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      "href",
      "/manifest.webmanifest",
    );
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#123e9b");
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute(
      "content",
      "yes",
    );
  });

  test("Procurement Livestreams mobile tab rail, touch targets, and bottom-sheet modal", async ({
    page,
  }) => {
    for (const width of [360, 390, 430]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/procurement/livestreams");
      await assertCleanMobileLayout(page, `Procurement Livestreams (${width}px)`, {
        expectBottomDock: true,
      });

      const nav = page.locator(".procurement-page-nav").first();
      await expect(nav).toBeVisible();

      // First pill ("BAC records & recordings") must be completely visible on the left (no left clip)
      const firstPill = nav.locator("a").first();
      await expect(firstPill).toContainText("BAC records");
      const [navBox, firstBox] = await Promise.all([
        nav.boundingBox(),
        firstPill.boundingBox(),
      ]);
      expect(navBox).not.toBeNull();
      expect(firstBox).not.toBeNull();
      expect(firstBox!.x).toBeGreaterThanOrEqual(navBox!.x - 2);
      expect(firstBox!.height).toBeGreaterThanOrEqual(42);

      // Should scroll horizontally all the way to the last pill ("Goods and services awards")
      const lastPill = nav.locator("a").last();
      await lastPill.scrollIntoViewIfNeeded();
      const lastBox = await lastPill.boundingBox();
      expect(lastBox).not.toBeNull();
      expect(lastBox!.x + lastBox!.width).toBeLessThanOrEqual(width + 2);
    }

    // Open a record modal at 390px and verify native bottom-sheet drawer presentation
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/procurement/livestreams");
    const openDetailsBtn = page
      .locator(
        "button:has-text('Details'), button:has-text('Open'), button:has-text('View record'), .bac-record-open",
      )
      .first();

    await expect(openDetailsBtn).toBeVisible();
    await openDetailsBtn.scrollIntoViewIfNeeded();
    await openDetailsBtn.click();
    const dialog = page.locator(".record-dialog").first();
    await expect(dialog).toBeVisible();
    const dialogMetrics = await dialog.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return {
        width: rect.width,
        right: rect.right,
        bottom: rect.bottom,
        radiusTopLeft: Number.parseFloat(style.borderTopLeftRadius) || 0,
      };
    });
    expect(dialogMetrics.right).toBeLessThanOrEqual(392);
    expect(dialogMetrics.radiusTopLeft).toBeGreaterThanOrEqual(16);

    const closeBtn = dialog.locator("button").first();
    const closeBox = await closeBtn.boundingBox();
    expect(closeBox).not.toBeNull();
    expect(closeBox!.width).toBeGreaterThanOrEqual(40);
    expect(closeBox!.height).toBeGreaterThanOrEqual(40);
    await closeBtn.click();
    await expect(dialog).toBeHidden();
  });

  test("Zero horizontal overflow & clean mobile UX across ALL pages, microsites, and embeds (360px & 390px)", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const port = new URL(page.url()).port;
    const portSuffix = port ? `:${port}` : "";

    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 844 });
      for (const target of MAIN_AND_MICROSITE_ROUTES) {
        await page.goto(target.url(portSuffix), { waitUntil: "domcontentloaded" });
        await assertCleanMobileLayout(page, `${target.label} @ ${width}px`, {
          expectBottomDock: target.expectBottomDock,
          expectMicrositePillRail: target.expectMicrositePillRail,
        });
      }
    }
  });

  test("Native bottom app dock navigation switches active state cleanly on mobile", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const dock = page.locator("nav.mobile-bottom-app-bar");
    await expect(dock).toBeVisible();

    await dock.getByRole("link", { name: "Procurement" }).click();
    await expect(page).toHaveURL(/\/procurement\/livestreams/);
    await expect(dock.getByRole("link", { name: "Procurement" })).toHaveClass(/\bactive\b/);
    await expect(dock.getByRole("link", { name: "Procurement" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await dock.getByRole("link", { name: "Barangays" }).click();
    await expect(page).toHaveURL(/\/barangays/);
    await expect(dock.getByRole("link", { name: "Barangays" })).toHaveClass(/\bactive\b/);

    await dock.getByRole("link", { name: "Offices" }).click();
    await expect(page).toHaveURL(/\/offices/);
    await expect(dock.getByRole("link", { name: "Offices" })).toHaveClass(/\bactive\b/);
  });

  test("WCAG 2.2 AA mobile accessibility audit across core pages and microsites", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const port = new URL(page.url()).port;
    const portSuffix = port ? `:${port}` : "";

    const axeTargets = [
      { label: "Procurement Livestreams", url: "/procurement/livestreams" },
      { label: "Home", url: "/" },
      { label: "Evaluations", url: "/evaluations?barangay=casisang" },
      { label: "Transparency", url: "/transparency" },
      { label: "Office Microsite (Mayor)", url: `http://mayor.localhost${portSuffix}/` },
      { label: "Barangay Microsite (Casisang)", url: `http://casisang.localhost${portSuffix}/` },
    ];

    for (const target of axeTargets) {
      await page.goto(target.url, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(250);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .exclude(".leaflet-container")
        .analyze();
      const criticalOrSerious = results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      );
      expect(
        criticalOrSerious,
        `[${target.label}] WCAG 2.2 AA critical/serious violations: ${JSON.stringify(
          criticalOrSerious.map((v) => ({
            id: v.id,
            impact: v.impact,
            nodes: v.nodes.slice(0, 2).map((n) => n.html),
          })),
        )}`,
      ).toEqual([]);
    }
  });
});
