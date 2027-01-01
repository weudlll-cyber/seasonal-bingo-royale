/**
 * @file   e2e/play.config.ts
 * @module e2e
 * @brief  Playwright config of the played match (`pnpm play`; kit K171, K172).
 *
 * Responsibility: run ./play.spec alone, in Chromium, against the test server and player client of
 *                 the browser tests (an empty database of its own, thrown away afterwards). The
 *                 kit's `playMatch` opens its own contexts, windows and roles, so there is one
 *                 worker and no project matrix. Run by hand or by .github/workflows/play.yml
 *                 (nightly, once for each mode: `SBR_PLAY_MODE`, ./playMode); never part of a push or a
 *                 pull request. Standalone starts the two servers; website starts none here, its stack
 *                 starts in the spec.
 * Depends on:     @playwright/test, ./devStack, ./playMode, ./testServers, ./globalTeardown
 * Used by:        package.json (play)
 * Spec:           docs/concepts/played-match.md
 */
import './playPorts.js';

import { defineConfig } from '@playwright/test';

import { CLIENT_URL } from './devStack.js';
import { PLAY_MODE } from './playMode.js';
import { TEST_SERVERS } from './testServers.js';

export default defineConfig({
  testDir: '.',
  testMatch: 'play.spec.ts',
  outputDir: '../test-results',
  globalTeardown: './globalTeardown.ts',
  // One match of about eight to twenty minutes, watched in every role and window (the script
  // watches for up to 25, ./play.spec.ts).
  timeout: 1_800_000,
  forbidOnly: process.env['CI'] !== undefined,
  retries: 0,
  workers: 1,
  reporter: 'list',
  use: { baseURL: CLIENT_URL },
  // Website mode starts its own stack (./playMode), on the player client's port: no test server, no client.
  webServer: PLAY_MODE === 'website' ? [] : TEST_SERVERS,
});
