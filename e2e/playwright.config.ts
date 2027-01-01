/**
 * @file   e2e/playwright.config.ts
 * @module e2e
 * @brief  Playwright config: three browsers against a test server and player client.
 *
 * Responsibility: start the test server (./testServer: an empty database of its own) and the
 *                 player client on the tests' ports, then run the specs in Chromium, Firefox and
 *                 WebKit at a phone viewport. Specs timing things in the browser (speed window,
 *                 missed-number delay, timed draws) run afterwards, serially, one browser after
 *                 the other, so nothing starves their timers (NIGHT-3: six failed in the full
 *                 parallel run, passed alone). The database is thrown away at the end
 *                 (./globalTeardown). The acceptance play-through needs SBR_ACCEPTANCE=1.
 *                 SBR_E2E_BROWSER=<name> keeps one browser and its timing specs (CI runs one job
 *                 per browser).
 * Depends on:     @playwright/test, ./devStack, ./testServers, ./globalTeardown
 * Spec:           docs/spec/12-testing-strategy.md §2, §4; docs/spec/15-implementation-plan.md WP-08
 */
import { defineConfig, devices } from '@playwright/test';

import { CLIENT_URL } from './devStack.js';
import { TEST_SERVERS } from './testServers.js';

const CI = process.env['CI'] !== undefined;

// Specs whose checks depend on browser timers firing on time, and the specs that switch the
// whole server (maintenance, the admin area's maintenance and switches): they run alone,
// after every other spec of the browser.
const TIMING = [
  'missedNumbers.spec.ts',
  'speedWindowBar.spec.ts',
  'drawControl.spec.ts',
  'manual.spec.ts',
  'newRun.spec.ts',
  'maintenance.spec.ts',
  'adminMaintenance.spec.ts',
  'adminHistory.spec.ts',
  'adminPresets.spec.ts',
  'adminLeague.spec.ts',
  'adminScreens.spec.ts',
  'adminTechnical.spec.ts',
];
// The test-rounds spec and the owner's-view check run in the kit's website preview
// (./preview.config), never here; the played match has its own config (./play.config).
const PREVIEW = ['testRoundsPreview.spec.ts', 'ownerView.spec.ts', 'play.spec.ts'];
// The screen bench's proof (./benchProof.spec) plays matches and takes 12 minutes: only with SBR_BENCH=1; the baseline
// (./benchBaseline.spec) draws the checked-in recordings: only with SBR_BASELINE=1 (docs/HOW-TO-CHECK.md "The screen bench").
const ACCEPTANCE = [
  ...PREVIEW,
  ...(process.env['SBR_ACCEPTANCE'] === '1' ? [] : ['acceptance/**']),
  ...(process.env['SBR_BENCH'] === '1' ? [] : ['benchProof.spec.ts']),
  ...(process.env['SBR_BASELINE'] === '1' ? [] : ['benchBaseline.spec.ts']),
];
const ALL_BROWSERS = [
  { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  { name: 'webkit-mobile', use: { ...devices['iPhone 13'] } },
] as const;
const ONLY = process.env['SBR_E2E_BROWSER'];
const BROWSERS = ONLY === undefined ? ALL_BROWSERS : ALL_BROWSERS.filter((b) => b.name === ONLY);
if (BROWSERS.length === 0) throw new Error(`SBR_E2E_BROWSER=${ONLY ?? ''} names no browser`);

export default defineConfig({
  testDir: '.',
  // The acceptance play-through (./acceptance) runs only when asked for with
  // SBR_ACCEPTANCE=1, never in CI.
  testIgnore: ACCEPTANCE,
  outputDir: '../test-results',
  globalTeardown: './globalTeardown.ts',
  timeout: 90_000,
  forbidOnly: CI,
  retries: 0,
  // Three workers; the specs that measure time (TIMING) run apart, one worker.
  workers: 3,
  reporter: 'list',
  use: { baseURL: CLIENT_URL, trace: 'retain-on-failure' },
  projects: [
    ...BROWSERS.map((b) => ({ ...b, testIgnore: [...ACCEPTANCE, ...TIMING] })),
    // The timing specs: after all others, one test at a time, one browser after another.
    ...BROWSERS.map((b, i) => ({
      ...b,
      name: `${b.name}-timing`,
      testMatch: TIMING,
      workers: 1,
      dependencies:
        i === 0 ? BROWSERS.map((x) => x.name) : [`${BROWSERS[i - 1]?.name ?? ''}-timing`],
    })),
  ],
  webServer: TEST_SERVERS,
});
