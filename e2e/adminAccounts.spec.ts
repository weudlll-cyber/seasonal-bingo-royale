/**
 * @file   e2e/adminAccounts.spec.ts
 * @module e2e
 * @brief  Players and accounts: find an account, make it an Organizer, lock and unlock it.
 *
 * Responsibility: a player account the spec registers is found by the Admin (development
 *                 account `dev-admin`) under the start of its name; "Make Organizer" gives the
 *                 role, "Lock" locks it (its sign-in is refused), "Unlock" lets it in again —
 *                 without `sbr admin`. The account is deleted at the end, also on
 *                 failure. Chromium saves admin-8-accounts-*.
 * Depends on:     @playwright/test, ./devStack, ./realGame, ./screens
 * Spec:           docs/concepts/admin-area.md §4 (Players and accounts), §9 piece 8
 */
import { expect, test } from '@playwright/test';
import { captureLook } from '@seasonal/kit/testing';

import {
  closeContexts,
  deleteTestPlayer,
  post,
  registerTestPlayer,
  signIn,
  TEST_PASSWORD,
  testEmail,
} from './realGame.js';
import { SHOTS_DIR } from './screens.js';

test.afterEach(async ({ browser }) => {
  await closeContexts(browser);
});

test('an admin finds an account, makes it an Organizer, locks and unlocks it', async ({
  browser,
}, info) => {
  const shots = info.project.name === 'chromium';
  const name = `acct${String(Date.now() % 1_000_000)}`;
  const player = await registerTestPlayer(name);
  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, 'admin');
  const login = () =>
    player.post('/api/v1/auth/login', {
      data: { email: testEmail(name), password: TEST_PASSWORD },
    });
  try {
    await admin.goto('/#/admin/accounts');
    await admin.getByTestId('accounts-search').fill(name);
    await admin.getByRole('button', { name: 'Find accounts' }).click();
    const card = admin.getByTestId(`account-${name}`);
    await expect(card).toContainText('Player · Active');
    await card.getByRole('button', { name: 'Make Organizer' }).click();
    await expect(admin.getByRole('status')).toHaveText(`Done: Organizer given (${name}).`);
    await expect(card).toContainText('Organizer');
    await card.getByRole('button', { name: 'Lock' }).click();
    await expect(card).toContainText('Locked');
    expect((await login()).status()).not.toBe(200);
    if (shots) await captureLook(admin, SHOTS_DIR, 'admin-8-accounts', card);
    await card.getByRole('button', { name: 'Unlock' }).click();
    await expect(card).toContainText('Active');
  } finally {
    // Unlocked first, so a failure while locked still lets the account delete itself.
    const found = (await (await admin.request.get(`/api/v1/admin/accounts?q=${name}`)).json()) as {
      accounts: { id: string }[];
    };
    const id = found.accounts[0]?.id;
    if (id !== undefined) await post(admin, `/api/v1/admin/accounts/${id}/lock`, { locked: false });
    expect((await login()).status()).toBe(200);
    await deleteTestPlayer(player, name);
  }
});
