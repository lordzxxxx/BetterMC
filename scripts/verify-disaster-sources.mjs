#!/usr/bin/env node

const endpoint = "https://www.bettermalaybalay.cloud/api/disaster-monitoring";
const requiredSources = ["pagasa-minprsd", "pagasa-weather", "open-meteo-rainfall", "open-meteo-glofas"];

async function check() {
  let lastError = "No response";
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(endpoint, {
        signal: AbortSignal.timeout(20_000),
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data.ok !== true || !Array.isArray(data.sourceChecks)) {
        throw new Error("Invalid monitoring response");
      }
      const statuses = new Map(data.sourceChecks.map((source) => [source.id, source.status]));
      for (const id of requiredSources) {
        console.log(`${statuses.get(id) === "synced" ? "OK" : "FAIL"} ${id}: ${statuses.get(id) ?? "missing"}`);
      }
      const failed = requiredSources.filter((id) => statuses.get(id) !== "synced");
      if (failed.length === 0) {
        console.log(`Monitoring check ${data.checkedAt}: ${requiredSources.length}/${requiredSources.length} required sources synced`);
        return;
      }
      lastError = `Required sources unavailable: ${failed.join(", ")}`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    console.error(`Monitoring attempt ${attempt}/3 failed: ${lastError}`);
    if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, 1_000 * attempt));
  }
  throw new Error(lastError);
}

await check();
