/**
 * @file   e2e/benchScreens.ts
 * @module e2e
 * @brief  How a test opens the screen bench's drawing of a recording (K319).
 *
 * Responsibility: `READY` names the test id each match screen shows once it is drawn; `benchScreen(screen, recording)` is
 *                 the kit's `CaptureScreen` that opens `/bench.html?recording=<recording>` (an address the test serves,
 *                 or the name of a checked-in recording) and waits for it. The proof (./benchProve) and the baseline
 *                 (./benchBaseline.spec) both open the bench this way.
 * Depends on:     @playwright/test, @seasonal/kit/testing (type), ./playScreens (type)
 * Used by:        ./benchProve, ./benchBaseline.spec
 * Spec:           kit HANDBOOK "The screen bench"
 */
import { expect } from '@playwright/test';
import type { CaptureScreen } from '@seasonal/kit/testing';

import type { MatchScreen } from './playScreens.js';

// What each screen shows once it is drawn (the page's own test id).
export const READY: Readonly<Record<MatchScreen, string>> = {
  lobby: 'lobby-list',
  start: 'create-match',
  waiting: 'waiting-room',
  cancelled: 'match-cancelled',
  arena: 'arena',
  spectator: 'arena',
  interlude: 'arena',
  result: 'arena',
  hostLobby: 'host-console',
  host: 'host-console',
  hostResult: 'host-console',
  hostCancelled: 'host-console',
};

// The bench's drawing of `recording` (an address the test serves, or a checked-in recording's name).
export const benchScreen = (screen: MatchScreen, recording: string): CaptureScreen => ({
  name: `bench-${screen}`,
  open: async (page) => {
    await page.goto(`/bench.html?recording=${recording}`);
    await expect(page.getByTestId(READY[screen])).toBeVisible({ timeout: 20_000 });
  },
});
