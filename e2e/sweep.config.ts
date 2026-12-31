/**
 * @file   e2e/sweep.config.ts
 * @module e2e
 * @brief  Playwright config of the sweep: the fit audit alone, in Chromium (kit K130).
 *
 * Responsibility: `pnpm sweep` runs ./acceptance/fitAudit.spec (every screen, looked at with the
 *                 kit's sweep) and nothing else: the acceptance switch is set here (so the command
 *                 is the same in every shell) and the projects are cut to Chromium without the
 *                 timing specs. The test server, the client and the database are the main
 *                 config's. Run by hand or by .github/workflows/sweep.yml (nightly on master, or
 *                 started on a branch); never part of a push or a pull request.
 * Depends on:     ./playwright.config, ./acceptance/sweepLogSetup
 * Used by:        package.json (sweep), .github/workflows/sweep.yml
 * Spec:           docs/spec/12-testing-strategy.md §4; docs/HOW-TO-CHECK.md "The sweep"
 */
import { defineConfig } from '@playwright/test';

// Read by the main config when it loads, so set before it is imported.
process.env['SBR_ACCEPTANCE'] = '1';
process.env['SBR_E2E_BROWSER'] = 'chromium';
// Tells the audit's last test to judge this run's log.
process.env['SBR_SWEEP_RUN'] = '1';
// The test server inherits it: every match draws the same numbers night after night, so a finding
// comes back (apps/server/src/config/devSeed; owner answer of 2026-12-17). Not a secret.
process.env['SBR_DEV_SEED'] = '5b'.repeat(32);
const { default: main } = await import('./playwright.config.js');

export default defineConfig({
  ...main,
  // A new findings log for the run, made once in the main process.
  globalSetup: './acceptance/sweepLogSetup.ts',
  testMatch: 'acceptance/fitAudit.spec.ts',
  // The regular project of Chromium only: no timing project waits for it.
  projects: (main.projects ?? []).filter((project) => project.name === 'chromium'),
});
