/**
 * @file   e2e/seasonIcons.spec.ts
 * @module e2e
 * @brief  A season cell's icon never covers its number, on every card type and size.
 *
 * Responsibility: in a running royale round (the host plays along; 11 players, three draws) the
 *                 host's own card on the player screen and the watched cards on a spectator's
 *                 screen are measured at 1280x720, 1920x950, 390x844 and 1280x720 at a 24 px root
 *                 font: per season cell, the box of its icon (the badge on the small cards, the
 *                 icon under the number on the own card) must not intersect the box of the
 *                 rendered number text (a Range over its text node). Owner finding of 2026-12-07:
 *                 the badge covered the second digit ("3?", "4?"). Chromium only (CSS rules, one
 *                 engine measures them). Match aborted afterwards, also on failure.
 * Depends on:     @playwright/test, ./realGame, ./layoutChecks
 * Spec:           docs/concepts/arena-look.md "Season cells"; docs/spec/01-game-design.md §13
 */
import { expect, test, type Page } from '@playwright/test';

import {
  closeContexts,
  drawNext,
  fillAndStart,
  hostMatch,
  post,
  signIn,
  stopMatch,
} from './realGame.js';
import { settled } from './layoutChecks.js';

const VIEWS = [
  { name: '1280x720', size: { width: 1280, height: 720 }, font: 16 },
  { name: '1920x950', size: { width: 1920, height: 950 }, font: 16 },
  { name: '390x844', size: { width: 390, height: 844 }, font: 16 },
  { name: '1280x720 at 24 px', size: { width: 1280, height: 720 }, font: 24 },
] as const;

test.afterEach(async ({ browser }) => {
  await closeContexts(browser);
});

interface Covered {
  readonly card: string;
  readonly number: string;
  readonly overlap: string;
}

// Every season cell of the visible cards whose icon box intersects its number's text box.
// Returns the season cells measured and the ones covered.
const coveredNumbers = (page: Page, cards: string) =>
  page.evaluate((selector) => {
    // The icon's box (the badge, or the icon under the number) and its number's text node.
    const numberOf = (icon: Element) => {
      const face = icon.parentElement;
      return [...(face?.childNodes ?? [])].find(
        (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '',
      );
    };
    const overlap = (icon: Element, text: Node) => {
      const range = document.createRange();
      range.selectNodeContents(text);
      const t = range.getBoundingClientRect();
      const b = icon.getBoundingClientRect();
      const w = Math.min(t.right, b.right) - Math.max(t.left, b.left);
      const h = Math.min(t.bottom, b.bottom) - Math.max(t.top, b.top);
      return w > 0.5 && h > 0.5 ? `${w.toFixed(1)}x${h.toFixed(1)} px` : null;
    };
    const covered: Covered[] = [];
    let measured = 0;
    const cardList = [...document.querySelectorAll<HTMLElement>(selector)];
    for (const card of cardList.filter((c) => c.checkVisibility())) {
      const icons = card.querySelectorAll('.cell-season-badge, button .sk-season-icon');
      for (const icon of icons) {
        const text = numberOf(icon);
        if (text === undefined) continue;
        measured += 1;
        const hit = overlap(icon, text);
        if (hit !== null)
          covered.push({
            card: card.dataset.testid ?? card.className,
            number: text.textContent ?? '',
            overlap: hit,
          });
      }
    }
    return { measured, covered };
  }, cards);

async function checkCards(page: Page, cards: string, what: string): Promise<void> {
  for (const { name, size, font } of VIEWS) {
    await page.setViewportSize(size);
    await page.evaluate((px) => {
      document.documentElement.style.fontSize = px === 16 ? '' : `${String(px)}px`;
    }, font);
    await settled(async () => {
      const { measured, covered } = await coveredNumbers(page, cards);
      expect(measured, `${what} ${name}: season cells measured`).toBeGreaterThan(0);
      expect(covered, `${what} ${name}: icons over numbers`).toEqual([]);
    });
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
}

test('a season icon never covers its number, on the own and the watched cards', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'Chromium only');
  test.setTimeout(240_000);
  const host = await (await browser.newContext()).newPage();
  await signIn(host, 'host');
  const code = await hostMatch(host, {
    title: 'Season icons',
    gameType: 'royale',
    drawMode: 'host',
    missed: 'autoMarkAfter',
    maxPlayers: 11,
  });
  try {
    expect((await post(host, `/api/v1/matches/${code}/join`, {})).status()).toBe(204);
    await fillAndStart(host, 11);
    for (let i = 0; i < 3; i += 1) await drawNext(host);
    const player = await (await browser.newContext()).newPage();
    await signIn(player, 'host');
    await player.goto(`/#/match/${code}`);
    await expect(player.locator('.own-cards .live-card').first()).toBeVisible({ timeout: 20_000 });
    await checkCards(player, '.own-cards .live-card', 'own card');
    const watcher = await (await browser.newContext()).newPage();
    await signIn(watcher, 'player-1');
    await watcher.goto(`/#/match/${code}`);
    await expect(watcher.getByTestId('watch-cards')).toBeVisible({ timeout: 20_000 });
    await checkCards(watcher, '[data-testid^="watch-card-"]', 'watched cards');
  } finally {
    await stopMatch(host, code);
  }
});
