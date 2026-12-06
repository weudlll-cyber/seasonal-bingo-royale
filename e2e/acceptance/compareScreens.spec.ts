/**
 * @file   e2e/acceptance/compareScreens.spec.ts
 * @module e2e/acceptance
 * @brief  The capture test of the kit's compare tool (`sk-compare`, K140): Bingo's screens as images.
 *
 * Responsibility: hands the kit's `captureScreens` the screens whose state does not change from one
 *                 run to the next (and, last of the standalone ones, a live round as a player and the
 *                 host's console in it, ./compareLive: their numbers differ per run, their look is
 *                 what they show), so the old kit (origin/master) and the new one can be compared:
 *                 the pages without a match (guest, signed-in host, the admin area), the Quick
 *                 Test page and two of its runs to the end with fixed seeds (royale and classic
 *                 result, the screens the kit's result frame styles), and the website-mode lobby
 *                 in the docked layout (the kit's stand-in, one member). A live match is the
 *                 exception (./compareLive): its seed is the server's, so the numbers differ. The screens are walked in
 *                 this order, a screen's `setup` signing in (or starting the stand-in) before its
 *                 first look. Writes only under SK_COMPARE_OUT, which `sk-compare` sets.
 *                 SBR_ACCEPTANCE=1, Chromium: `pnpm compare` (./../compare.config) sets both.
 * Depends on:     @playwright/test, @seasonal/kit/testing, ../quickTest, ../realGame,
 *                 ../websiteStack, ./compareLive, ./websiteSweep
 * Used by:        `pnpm compare`, `sk-compare --run "pnpm compare"` (docs/concepts/kit-adoption.md)
 * Spec:           docs/spec/12-testing-strategy.md §4; docs/concepts/fit-audit.md §11
 */
import { expect, test, type Page } from '@playwright/test';
import { captureScreens, type SweepScreen } from '@seasonal/kit/testing';

import { finalPlacement } from '../quickTest.js';
import { signIn, type Who } from '../realGame.js';
import { startWebsiteStack, type WebsiteStack } from '../websiteStack.js';
import { endLive, liveScreens, type LiveMatch } from './compareLive.js';
import { BASE, signInMember } from './websiteSweep.js';

test.use({ trace: 'off' });

// A route of the standalone game, open once one of its test ids shows ("a|b": either).
const route = (name: string, hash: string, testIds: string): SweepScreen => ({
  name,
  open: async (page) => {
    await page.goto(`/#/${hash}`);
    const wanted = testIds.split('|').map((id) => `[data-testid="${id}"]`);
    await expect(page.locator(wanted.join(', ')).first()).toBeVisible({ timeout: 20_000 });
  },
});

// The same, for the first screen that needs a signed-in member.
const signedAs = (who: Who, screen: SweepScreen): SweepScreen => ({
  ...screen,
  setup: (page) => signIn(page, who),
});

// A Test a match run to its end with a fixed seed (two runs of one seed are one match, 01 §12).
const quickRun = (name: string, gameType: 'royale' | 'classic'): SweepScreen => ({
  name,
  open: async (page) => {
    await finalPlacement(page, {
      gameType,
      seed: 'spring-garden',
      bots: 12,
      marking: 'auto',
    });
  },
});

const guestScreens = (): SweepScreen[] => [
  route('lobby-guest', '', 'lobby-list|lobby-empty'),
  route('sign-in', 'sign-in', 'sign-in-form'),
  route('register', 'register', 'register-form'),
  route('forgot-password', 'forgot-password', 'forgot-form'),
  route('reset-password', 'reset-password', 'reset-form'),
  route('leaderboard', 'leaderboard', 'leaderboard-page'),
];

const hostScreens = (): SweepScreen[] => [
  signedAs('host', route('lobby', '', 'lobby-list|lobby-empty')),
  route('account', 'account', 'account-page'),
  route('host-new', 'host/new', 'create-match'),
  route('quicktest', 'quicktest', 'test-page'),
  quickRun('quicktest-royale-result', 'royale'),
  quickRun('quicktest-classic-result', 'classic'),
];

const adminScreens = (): SweepScreen[] => {
  const sections = ['', '/history', '/presets', '/league', '/accounts', '/screens'] as const;
  return sections.map((section, i) => {
    const name = `admin${section.replace('/', '-') || '-overview'}`;
    const screen: SweepScreen = {
      name,
      open: async (page: Page) => {
        await page.goto(`/#/admin${section}`);
        await expect(page.getByRole('navigation', { name: 'Admin' })).toBeVisible();
        await page.waitForLoadState('networkidle');
      },
    };
    return i === 0 ? signedAs('admin', screen) : screen;
  });
};

// The website-mode lobby of the docked layout: the stand-in website and one member, started in
// the screen's setup and closed with the test.
function websiteLobby(started: { stack: WebsiteStack | null }): SweepScreen {
  return {
    name: 'website-lobby',
    setup: async (page) => {
      started.stack = await startWebsiteStack();
      started.stack.addMember({ id: 9101, name: 'Compare_Host', role: 'member', canHost: true });
      await signInMember(page, started.stack, 9101);
    },
    open: async (page) => {
      await page.goto(`${started.stack?.origin ?? ''}${BASE}/#/`);
      await expect(
        page.getByTestId('lobby-list').or(page.getByTestId('lobby-empty')).first(),
      ).toBeVisible({
        timeout: 30_000,
      });
    },
  };
}

test('compare: the screens that stay the same from one run to the next', async ({ page }) => {
  test.setTimeout(30 * 60_000);
  const out = process.env['SK_COMPARE_OUT'];
  test.skip(out === undefined || out === '', 'only under sk-compare, which sets SK_COMPARE_OUT');
  const started: { stack: WebsiteStack | null } = { stack: null };
  const live: LiveMatch = { code: null };
  try {
    const screens = [
      ...guestScreens(),
      ...hostScreens(),
      ...liveScreens(live),
      ...adminScreens(),
      websiteLobby(started),
    ];
    await captureScreens(page, screens, { out: out ?? '' });
  } finally {
    await endLive(page, live);
    await started.stack?.removeAccounts();
    await started.stack?.close();
  }
});
