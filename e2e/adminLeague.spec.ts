/**
 * @file   e2e/adminLeague.spec.ts
 * @module e2e
 * @brief  The League: change the 1st-place points, correct a player's points, see it on the profile.
 *
 * Responsibility: the admin (dev account `dev-admin`) opens League, changes "1st place" with a
 *                 comment and saves; the History shows "1st place: … → …". A player the spec
 *                 registers gets a correction of +15 with its reason; the League page lists it and
 *                 the profile shows it. It changes the league table of the whole server,
 *                 so it runs alone after the other specs of its browser (TIMING); value restored
 *                 and account deleted (with its correction) at the end, also on failure. Chromium
 *                 saves admin-5-league-* and admin-5-profile-*.
 * Depends on:     @playwright/test, ./devStack, ./realGame, ./screens
 * Spec:           docs/concepts/admin-area.md §4 (League), §6, §9 piece 5
 */
import { expect, test } from '@playwright/test';
import { captureLook } from '@seasonal/kit/testing';

import { closeContexts, deleteTestPlayer, post, registerTestPlayer, signIn } from './realGame.js';
import { SHOTS_DIR } from './screens.js';

test.afterEach(async ({ browser }) => {
  await closeContexts(browser);
});

test('an admin changes the league points and corrects a player', async ({ browser }, info) => {
  const shots = info.project.name.startsWith('chromium');
  const stamp = String(Date.now() % 1_000_000);
  const name = `league${stamp}`;
  const player = await registerTestPlayer(name);
  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, 'admin');
  const before = (
    (await (await admin.request.get('/api/v1/admin/league')).json()) as {
      fields: { path: string; value: number }[];
    }
  ).fields.find((f) => f.path === 'place1')?.value;
  const next = before === 150 ? 160 : 150;
  try {
    await admin.goto('/#/admin/league');
    await admin.getByLabel('1st place').fill(String(next));
    await admin.getByTestId('league-comment').fill('Bigger wins');
    await admin.getByTestId('league-save').click();
    await expect(admin.getByRole('status')).toHaveText(
      'Saved. It applies to matches that finish from now on.',
    );
    await admin.getByTestId('correction-player').fill(name);
    await admin.getByTestId('correction-delta').fill('15');
    await admin.getByTestId('correction-reason').fill('Points of the broken match');
    await admin.getByTestId('correction-add').click();
    const listed = admin.locator('[data-testid^="correction-"]').filter({ hasText: name });
    await expect(listed).toContainText('+15 points — Points of the broken match');
    if (shots) await captureLook(admin, SHOTS_DIR, 'admin-5-league', listed);
    await admin.getByRole('link', { name: 'History', exact: true }).click();
    await expect(admin.getByTestId('admin-history')).toContainText(
      `1st place: ${String(before)} → ${String(next)}`,
    );
    await admin.goto(`/#/players/${name}`);
    await expect(admin.getByTestId('profile-corrections')).toContainText(
      '+15 points — Points of the broken match',
    );
    if (shots) await captureLook(admin, SHOTS_DIR, 'admin-5-profile');
  } finally {
    await post(admin, '/api/v1/admin/league', { values: { place1: before } });
    await deleteTestPlayer(player, name);
  }
});
