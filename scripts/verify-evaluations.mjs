#!/usr/bin/env node
/**
 * Automated verification runner for the SK & Barangay Evaluation feature.
 * Runs lint, TypeScript checks, Vitest unit + API integration tests,
 * production build, and Playwright E2E + alignment + color-tier + Axe WCAG 2.2 AA scans.
 */
import { spawnSync } from "node:child_process";

const steps = [
  { name: "ESLint", cmd: "npm", args: ["run", "lint"] },
  { name: "TypeScript (client + API)", cmd: "npm", args: ["run", "typecheck"] },
  {
    name: "Vitest (all unit & API tests)",
    cmd: "npm",
    args: ["test"],
  },
  { name: "Production Vite Build", cmd: "npx", args: ["vite", "build"] },
  {
    name: "Playwright E2E, Alignment, Color Tiers & WCAG 2.2 AA Axe (desktop/tablet/mobile)",
    cmd: "npx",
    args: [
      "playwright",
      "test",
      "e2e/barangay-evaluation.spec.ts",
      "--project=desktop",
      "--project=tablet",
      "--project=mobile",
    ],
  },
];

const results = [];
let failed = false;

for (const step of steps) {
  const startedAt = Date.now();
  console.log(`\n▶ [${step.name}] running: ${step.cmd} ${step.args.join(" ")}`);
  const res = spawnSync(step.cmd, step.args, {
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  const durationMs = Date.now() - startedAt;
  const ok = res.status === 0;
  results.push({ name: step.name, ok, durationMs });
  if (!ok) {
    failed = true;
    console.error(`✖ [${step.name}] FAILED (exit ${res.status}) in ${(durationMs / 1000).toFixed(1)}s`);
    break;
  }
  console.log(`✓ [${step.name}] PASSED in ${(durationMs / 1000).toFixed(1)}s`);
}

console.log("\n=== Evaluation Automated Verification Summary ===");
for (const r of results) {
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name} (${(r.durationMs / 1000).toFixed(1)}s)`);
}

process.exit(failed ? 1 : 0);
