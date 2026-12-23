/**
 * @file   e2e/reviewScenes.ts
 * @module e2e
 * @brief  The three changes of a page the review pictures make where the match's state alone cannot.
 *
 * Responsibility: `cutMore`: the cut card with the hardest content, the state's answer rewritten in
 *                 the browser to 27 players out, eight of them named with 24 letters ("and 19 more");
 *                 nothing is stored. `phoneStandings`: the standings panel brought into the middle of
 *                 the phone's window. `togo`: the watcher's page, to draw on until the "1" disc shows.
 * Depends on:     @playwright/test, ./reviewScreens
 * Used by:        ./reviewPictures
 * Spec:           docs/HOW-TO-CHECK.md "Review pictures and compare"
 */
import { setTimeout as sleep } from 'node:timers/promises';

import type { Page } from '@playwright/test';

import type { ReviewScreen } from './reviewScreens.js';

// Eight names of 24 letters.
const NAMES = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `W${'w'.repeat(21)}0${String(i)}`);
const OUT_OF = 27;

// The state answer's cut lists, wherever they stand in it.
function rewriteCuts(value: unknown): void {
  if (value === null || typeof value !== 'object') return;
  const node = value as Record<string, unknown>;
  if (Array.isArray(node['out']) && typeof node['outCount'] === 'number') {
    node['out'] = NAMES;
    node['outCount'] = OUT_OF;
  }
  for (const child of Object.values(node)) rewriteCuts(child);
}

// Before the page opens: a page route that rewrites the state answers.
export async function beforeOpen(page: Page, scene: ReviewScreen['scene']): Promise<void> {
  if (scene !== 'cutMore') return;
  await page.route('**/matches/*/state*', async (route) => {
    const response = await route.fetch();
    const body: unknown = await response.json();
    rewriteCuts(body);
    await route.fulfill({ response, json: body });
  });
}

// After it has opened (the page is quiet): the card with the names, or the standings in view.
export async function afterOpen(page: Page, scene: ReviewScreen['scene']): Promise<void> {
  if (scene === 'phoneStandings') {
    await page.locator('.standings-panel').evaluate((el) => {
      el.scrollIntoView({ block: 'center' });
    });
  }
  if (scene !== 'cutMore') return;
  const out = page.getByTestId('recap-out');
  for (let step = 0; step < 4 && !(await out.isVisible()); step += 1) {
    await page.getByRole('button', { name: 'Next' }).click();
    await sleep(600);
  }
  await out.scrollIntoViewIfNeeded();
}

// True while the watcher's page shows the dashed "1" disc of a card one number short.
export async function togoShown(page: Page): Promise<boolean> {
  return page.locator('.watch-togo').first().isVisible();
}
