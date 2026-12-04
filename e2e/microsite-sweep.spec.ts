import { expect, test } from "@playwright/test";
import { barangayMicrosites } from "../src/barangayProfiles";
import { governmentOffices } from "../src/governmentOffices";

test("every barangay and city office profile renders at desktop and mobile widths", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Shared route sweep runs once across explicit viewports");
  test.setTimeout(240_000);
  const routes = [
    ...barangayMicrosites.map((item) => ({ path: `/barangays/${item.slug}`, name: item.name })),
    ...governmentOffices.map((item) => ({ path: `/offices/${item.slug}`, name: item.name })),
  ];
  const failures: string[] = [];
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 850 });
    for (const route of routes) {
      const response = await page.goto(route.path, { waitUntil: "domcontentloaded" });
      const state = await page.evaluate(() => ({
        heading: document.querySelector("h1")?.textContent?.trim() ?? "",
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      }));
      if (response?.status() !== 200 || !state.heading.includes(route.name) || state.overflow) {
        failures.push(`${width}px ${route.path}: HTTP ${response?.status() ?? "none"}, heading=${state.heading}, overflow=${state.overflow}`);
      }
    }
  }
  expect(failures).toEqual([]);
});
