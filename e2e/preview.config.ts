/**
 * @file   e2e/preview.config.ts
 * @module e2e
 * @brief  Playwright config of the two preview specs (test rounds, the owner's view): the kit's website preview, one browser.
 *
 * Responsibility: runs ./testRoundsPreview.spec and ./ownerView.spec in Chromium against a running `sk-preview`
 *                 (SBR_PREVIEW_ORIGIN, default http://127.0.0.1:4491) whose game server runs in
 *                 website mode on a database of its own, with `--testers-only` and three members:
 *                 an admin, a tester who may host and a member without "May test" (CONTRIBUTING.md
 *                 "Test rounds in the website preview"). It starts nothing itself and is no part
 *                 of the main config, CI or the nightly run.
 * Depends on:     @playwright/test
 * Used by:        package.json (e2e:preview)
 * Spec:           docs/spec/12-testing-strategy.md §4
 */
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: ['testRoundsPreview.spec.ts', 'ownerView.spec.ts'],
  outputDir: '../test-results',
  timeout: 180_000,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: { trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
