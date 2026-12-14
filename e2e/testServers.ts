/**
 * @file   e2e/testServers.ts
 * @module e2e
 * @brief  The two servers a browser run starts: the test server and the player client.
 *
 * Responsibility: Playwright's `webServer` list, one place for the browser suite and the played
 *                 match. Never a server that is already running: each run gets its own, on an empty
 *                 database (./testServer, kit K125).
 * Depends on:     ./devStack
 * Used by:        ./playwright.config.ts, ./play.config.ts
 * Spec:           docs/spec/12-testing-strategy.md §4
 */
import { CLIENT_URL, REPO_ROOT, SERVER_URL } from './devStack.js';

export const TEST_SERVERS = [
  {
    command: 'pnpm test-server',
    cwd: REPO_ROOT,
    url: `${SERVER_URL}/readyz`,
    reuseExistingServer: false,
    // A start takes under a minute on a free PC and over three beside other projects' runs.
    timeout: 420_000,
  },
  {
    command: 'pnpm --filter @sbr/web dev',
    cwd: REPO_ROOT,
    url: CLIENT_URL,
    env: { SBR_WEB_PORT: new URL(CLIENT_URL).port, SBR_API_PORT: new URL(SERVER_URL).port },
    reuseExistingServer: false,
    timeout: 120_000,
  },
];
