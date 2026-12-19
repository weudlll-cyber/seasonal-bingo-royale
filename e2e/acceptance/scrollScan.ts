/**
 * @file   e2e/acceptance/scrollScan.ts
 * @module e2e/acceptance
 * @brief  Every box that scrolls on a screen in the owner's windows (owner's task of 2026-11-30).
 *
 * Responsibility: with SBR_SCAN=1 the fit audit, instead of the sweep, looks at each screen at
 *                 1278×629, 1280×720 and 1024×600 at a 16 px root font and writes one line per
 *                 screen and size to reports/logs/<tag>-scan.jsonl: the page, and every element
 *                 that scrolls or clips (its content higher than its box by more than 1 px),
 *                 with the hidden px; the kit's fit scale of the screen; and how many watched
 *                 cards, standings rows and result places are whole.
 * Depends on:     node:fs, node:path, @playwright/test, ../devStack
 * Used by:        ./kitSweep
 * Spec:           docs/concepts/fit-audit.md §13
 */
import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';

import type { Page } from '@playwright/test';

import { REPO_ROOT } from '../devStack.js';

export const SCAN = process.env['SBR_SCAN'] === '1';

const SIZES = [
  [1278, 629],
  [1280, 720],
  [1024, 600],
] as const;

const LOG = path.join(
  REPO_ROOT,
  'reports',
  'logs',
  `${process.env['SBR_FIT_TAG'] ?? 'fit'}-scan.jsonl`,
);

// In the page: the boxes that hide content, and the fit's scale.
function boxesOf(): { boxes: string[]; scale: string | null } {
  const nameOf = (el: Element): string => {
    const id = el.getAttribute('data-testid');
    if (id !== null) return `[${id}]`;
    return `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 3).join('.')}`;
  };
  const over = (el: Element) => el.scrollHeight - el.clientHeight;
  const root = document.scrollingElement ?? document.documentElement;
  const boxes = [...document.body.querySelectorAll<HTMLElement>('*')]
    .filter((el) => el.checkVisibility() && el.clientHeight > 1 && over(el) > 1)
    .filter((el) => getComputedStyle(el).overflowY !== 'visible')
    .map((el) => `${nameOf(el)} ${getComputedStyle(el).overflowY} ${String(over(el))}`);
  if (over(root) > 1) boxes.unshift(`page ${String(over(root))}`);
  const fitted = document.querySelector<HTMLElement>('[data-sk-fit-scale]');
  return { boxes, scale: fitted?.dataset['skFitScale'] ?? null };
}

// In the page: where the fit shrank a screen, the boxes of its marked parts that hide content
// at the full size.
function atFullSize(): string[] {
  const root = document.querySelector<HTMLElement>('[data-sk-fit-scale]');
  const scale = root?.dataset['skFitScale'];
  if (root === null || scale === undefined || scale === '1') return [];
  root.style.setProperty('--fit', '1');
  const parts = [...root.querySelectorAll<HTMLElement>('[data-sk-fit-fixed]')];
  const over = parts
    .flatMap((part) => [part, ...part.querySelectorAll<HTMLElement>('*')])
    .filter((el) => el.scrollHeight - el.clientHeight > 1)
    .filter((el) => getComputedStyle(el).overflowY !== 'visible')
    .map((el) => `${el.className.slice(0, 40)} ${String(el.scrollHeight - el.clientHeight)}`);
  root.style.setProperty('--fit', scale);
  return over;
}

// In the page: how many of a selector's elements are whole in sight, of how many shown.
function wholeOf(selector: string): string | null {
  const items = [...document.querySelectorAll(selector)].filter((el) => el.checkVisibility());
  if (items.length === 0) return null;
  const whole = items.filter((el) => {
    const r = el.getBoundingClientRect();
    return [0.1, 0.9].every((f) =>
      el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height * f)),
    );
  });
  return `${String(whole.length)}/${String(items.length)}`;
}

// One screen at the three windows; the page is left at 1280×720.
export async function scanScreen(page: Page, screen: string): Promise<void> {
  mkdirSync(path.dirname(LOG), { recursive: true });
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    // The fit and the signs settle in the frames after a resize.
    await page.waitForTimeout(700);
    const seen = {
      screen,
      size: `${String(width)}x${String(height)}`,
      ...(await page.evaluate(boxesOf)),
      atFullSize: await page.evaluate(atFullSize),
      cards: await page.evaluate(wholeOf, '[data-testid="watch-cards"] .watch-card'),
      rows: await page.evaluate(
        wholeOf,
        '.standings-panel .rank-list > .rank-row:not([data-sk-own-pin])',
      ),
      places: await page.evaluate(wholeOf, '.sk-result .rank-row'),
    };
    appendFileSync(LOG, `${JSON.stringify(seen)}\n`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
}
