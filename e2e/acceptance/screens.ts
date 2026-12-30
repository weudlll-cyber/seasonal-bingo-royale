/**
 * @file   e2e/acceptance/screens.ts
 * @module e2e/acceptance
 * @brief  The pages without a match that the fit audit and the compare capture both walk.
 *
 * Responsibility: the router's pages a guest and a signed-in host see before any match
 *                 (`[hash, screen name, test ids]`, "a|b" meaning either test id shows), the admin
 *                 area's sections with the name of their screen, the opening of a route (`visit`)
 *                 and of an admin section. One list for both specs, so a new page is
 *                 added once.
 * Depends on:     @playwright/test
 * Used by:        ./fitAudit.spec, ./compareScreens.spec
 * Spec:           docs/HOW-TO-CHECK.md "The sweep"
 */
import { expect, type Page } from '@playwright/test';

// A page: its route hash, the name of its screen, the test ids of which one shows once it is open.
export type PageEntry = readonly [hash: string, screen: string, testIds: string];

export const GUEST_PAGES: readonly PageEntry[] = [
  ['', 'lobby-guest', 'lobby-list|lobby-empty'],
  ['sign-in', 'sign-in', 'sign-in-form'],
  ['register', 'register', 'register-form'],
  ['forgot-password', 'forgot-password', 'forgot-form'],
  ['reset-password', 'reset-password', 'reset-form'],
  ['leaderboard', 'leaderboard', 'leaderboard-page'],
];

export const HOST_PAGES: readonly PageEntry[] = [
  ['', 'lobby', 'lobby-list|lobby-empty'],
  ['account', 'account', 'account-page'],
  ['host/new', 'host-new', 'create-match'],
  ['quicktest', 'quicktest', 'test-page'],
];

export const ADMIN_SECTIONS = [
  '',
  '/history',
  '/presets',
  '/league',
  '/accounts',
  '/screens',
] as const;

// The screen name of an admin section ("admin-overview", "admin-history", …).
export const adminScreen = (section: string): string =>
  `admin${section.replace('/', '-') || '-overview'}`;

// Opens a route and waits for one of its test ids to show ("a|b": either).
export async function visit(page: Page, hash: string, testIds: string): Promise<void> {
  await page.goto(`/#/${hash}`);
  const wanted = testIds.split('|').map((id) => `[data-testid="${id}"]`);
  await expect(page.locator(wanted.join(', ')).first()).toBeVisible({ timeout: 20_000 });
}

// Opens an admin section once its navigation shows and the page is quiet.
export async function openAdmin(page: Page, section: string): Promise<void> {
  await page.goto(`/#/admin${section}`);
  await expect(page.getByRole('navigation', { name: 'Admin' })).toBeVisible();
  await page.waitForLoadState('networkidle');
}
