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
 * Depends on:     @playwright/test, ./devStack, ./testServer, ./globalTeardown
 * Spec:           docs/spec/12-testing-strategy.md §2, §4; docs/spec/15-implementation-plan.md WP-08
 */
import { defineConfig, devices } from '@playwright/test';

import { CLIENT_URL, REPO_ROOT, SERVER_URL } from './devStack.js';

const CI = process.env['CI'] !== undefined;

// Specs whose checks depend on browser timers firing on time, and the specs that switch the
// whole server (maintenance, the admin area's maintenance and switches): they run alone,
// after every other spec of the browser.
const TIMING = [
  'missedNumbers.spec.ts',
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
// (./preview.config), never here.
const PREVIEW = ['testRoundsPreview.spec.ts', 'ownerView.spec.ts'];
const ACCEPTANCE = [
  ...PREVIEW,
  ...(process.env['SBR_ACCEPTANCE'] === '1' ? [] : ['acceptance/**']),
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
  // The manual-marking spec measures a 3 s speed window; more workers starve the browsers.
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
  // Never a server that is already running: each run gets its own, on an empty database
  // (./testServer, kit K125).
  webServer: [
    {
      command: 'pnpm test-server',
      cwd: REPO_ROOT,
      url: `${SERVER_URL}/readyz`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: 'pnpm --filter @sbr/web dev',
      cwd: REPO_ROOT,
      url: CLIENT_URL,
      env: { SBR_WEB_PORT: new URL(CLIENT_URL).port, SBR_API_PORT: new URL(SERVER_URL).port },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
