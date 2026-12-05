/**
 * @file   e2e/compare.config.ts
 * @module e2e
 * @brief  Playwright config of the kit's compare capture: one test, in Chromium (kit K140).
 *
 * Responsibility: `pnpm compare` runs ./acceptance/compareScreens.spec and nothing else; the
 *                 acceptance switch is set here, so the command is the same in every shell, and
 *                 the projects are cut to Chromium without the timing specs. The test server,
 *                 the client and the database are the main config's. `sk-compare` runs it in a
 *                 clone of origin/master (the old kit) and in the working tree (the new kit)
 *                 and sets SK_COMPARE_OUT; without that the test skips itself.
 * Depends on:     ./playwright.config
 * Used by:        package.json (compare), docs/concepts/kit-adoption.md
 * Spec:           docs/spec/12-testing-strategy.md §4
 */
import { defineConfig } from '@playwright/test';

// Read by the main config when it loads, so set before it is imported.
process.env['SBR_ACCEPTANCE'] = '1';
process.env['SBR_E2E_BROWSER'] = 'chromium';
const { default: main } = await import('./playwright.config.js');

export default defineConfig({
  ...main,
  testMatch: 'acceptance/compareScreens.spec.ts',
  // The regular project of Chromium only: no timing project waits for it.
  projects: (main.projects ?? []).filter((project) => project.name === 'chromium'),
});
