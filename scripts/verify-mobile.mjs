#!/usr/bin/env node
/**
 * Strict automated QA runner for the BetterMC Native Mobile App Experience.
 * Runs ESLint, TypeScript checks, Vitest unit/integration suite, production Vite build,
 * and Playwright strict mobile QA across all pages, subdomains, microsites, and embeds.
 */
import { spawnSync } from "node:child_process";

const steps = [
  { name: "ESLint", cmd: "npm", args: ["run", "lint"] },
  { name: "TypeScript (client + API)", cmd: "npm", args: ["run", "typecheck"] },
  { name: "Vitest (all unit & API tests)", cmd: "npm", args: ["test"] },
  { name: "Production Vite Build", cmd: "npx", args: ["vite", "build"] },
  {
    name: "Playwright Strict Mobile App QA (360px/390px/430px + WCAG 2.2 AA)",
    cmd: "npx",
    args: ["playwright", "test", "e2e/mobile-app-qa.spec.ts", "--project=mobile"],
  },
  {
    name: "Playwright Scroll-Aware Navbar Regression (mobile + desktop)",
    cmd: "npx",
    args: [
      "playwright",
      "test",
      "e2e/navbar-scroll.spec.ts",
      "--project=mobile",
      "--project=desktop",
    ],
  },
  {
    name: "Playwright Evaluation Regression (mobile + desktop)",
    cmd: "npx",
    args: [
      "playwright",
      "test",
      "e2e/barangay-evaluation.spec.ts",
      "--project=mobile",
      "--project=desktop",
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
    console.error(
      `✖ [${step.name}] FAILED (exit ${res.status}) in ${(durationMs / 1000).toFixed(1)}s`,
    );
    break;
  }
  console.log(`✓ [${step.name}] PASSED in ${(durationMs / 1000).toFixed(1)}s`);
}

console.log("\n=== Mobile App Automated Verification Summary ===");
for (const r of results) {
  console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name} (${(r.durationMs / 1000).toFixed(1)}s)`);
}

process.exit(failed ? 1 : 0);
