/**
 * @file   e2e/acceptance/compareLive.ts
 * @module e2e/acceptance
 * @brief  The compare's live screens: a live round as a player and the host's console in the same
 *         round (owner decision of 2026-12-06), so later compares show the arena look.
 *
 * Responsibility: a royale match in the server's fast test profile with host draws, the host and
 *                 one player (`player-1`) plus bots, one number drawn; then two screens in that
 *                 state: the host's console (signed in as the host), and the player's arena
 *                 (signed in as `player-1`). Each screen opens with its data and leaves it shown
 *                 (K140). The server picks the match's seed, so the numbers and the cards differ
 *                 from one run to the next; the layout, colours and the machine are what the two
 *                 screens are for. The match is aborted ("test cleanup", never deleted) by
 *                 `endLive`. Uses the development quick sign-in, so standalone mode only.
 * Depends on:     @playwright/test, @seasonal/kit/testing (types), ../realGame
 * Used by:        ./compareScreens.spec
 * Spec:           docs/spec/12-testing-strategy.md §4; docs/concepts/kit-adoption.md (compare)
 */
import { expect, type Page } from '@playwright/test';
import type { SweepScreen } from '@seasonal/kit/testing';

import {
  drawNext,
  fillAndStart,
  hostMatch,
  joinFromLobby,
  signIn,
  stopMatch,
} from '../realGame.js';

// Signs in and waits until the session carries its CSRF token: a second sign-in as the account
// already signed in shows the chip at once, before the new session is there to post with.
async function signedIn(page: Page, who: 'host' | 'player-1'): Promise<void> {
  await signIn(page, who);
  await expect
    .poll(async () => {
      const session = (await (await page.request.get('/api/v1/session')).json()) as {
        csrfToken: string | null;
      };
      return session.csrfToken;
    })
    .not.toBeNull();
}

// What the live screens share: the match's code once it runs, and who stopped it.
export interface LiveMatch {
  code: string | null;
}

// Four players (the host's bots and `player-1`), one number drawn, the host signed in.
async function startLive(page: Page, live: LiveMatch): Promise<void> {
  await signedIn(page, 'host');
  live.code = await hostMatch(page, {
    title: 'Compare live round',
    gameType: 'royale',
    drawMode: 'host',
    missed: 'noAutoMark',
    pause: 'host',
    fast: true,
  });
  // The player joins from the lobby while the match still waits; the host starts it.
  await signedIn(page, 'player-1');
  await joinFromLobby(page, live.code);
  await signedIn(page, 'host');
  await page.goto(`/#/host/${live.code}`);
  await fillAndStart(page, 4);
  await drawNext(page);
}

// The host's console while the round runs (the machine, the draw controls, the standings).
function hostConsole(live: LiveMatch): SweepScreen {
  return {
    name: 'live-host-console',
    setup: (page) => startLive(page, live),
    open: async (page) => {
      await page.goto(`/#/host/${live.code ?? ''}`);
      await expect(page.getByTestId('host-console')).toBeVisible();
      await expect(page.getByTestId('current-ball')).toHaveAttribute('data-item', /\d+/);
    },
  };
}

// The player's arena in the same round (the machine, the card, the patterns, the standings).
function playerRound(live: LiveMatch): SweepScreen {
  return {
    name: 'live-player-round',
    open: async (page) => {
      await signedIn(page, 'player-1');
      await page.goto(`/#/match/${live.code ?? ''}`);
      await expect(page.getByTestId('arena')).toBeVisible();
      await expect(page.getByTestId('current-ball')).toHaveAttribute('data-item', /\d+/);
    },
  };
}

export const liveScreens = (live: LiveMatch): SweepScreen[] => [
  hostConsole(live),
  playerRound(live),
];

// Teardown: the match is aborted as its host, never deleted (the event log is append-only).
export async function endLive(page: Page, live: LiveMatch): Promise<void> {
  if (live.code === null) return;
  await signedIn(page, 'host');
  await stopMatch(page, live.code);
}
