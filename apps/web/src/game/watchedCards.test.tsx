// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/watchedCards.test.tsx
 * @module web/game
 * @brief  The layout rules of the four watched cards (owner decision of 2026-12-16).
 *
 * Responsibility: the cards stand in pairs that wrap as units (four across or two by two, never
 *                 three and one); a name keeps room for its first ten characters and carries the
 *                 full name; the "1 to go" badge keeps its place when there is nothing to say; no
 *                 stylesheet of the watched cards sizes them by a container, the window or a
 *                 formula of their own. jsdom lays nothing out: the sweep is the proof of the
 *                 sizes, these keep the rules from being lost.
 * Depends on:     @testing-library/react, ./WatchCards, ../playback, ../test/quickTestFixture
 * Spec:           docs/spec/01-game-design.md §13; docs/notes/watched-cards-history.md
 */
import { readFileSync } from 'node:fs';

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { playbackAt } from '../playback.js';
import { royaleFixture } from '../test/quickTestFixture.js';
import { WatchCards } from './WatchCards.js';

afterEach(cleanup);

const LONG = 'Wilhelmina_Maximiliane';

function fourCards(oneToGo: Record<string, readonly string[]> = {}, roundOver = false) {
  const base = playbackAt(royaleFixture(), 15);
  const [first] = base.standings;
  if (first === undefined) throw new Error('the fixture has no players');
  const names = [LONG, 'bot-b', 'bot-c', 'bot-d'];
  const card = base.standings.find((p) => p.cards.length > 0) ?? first;
  const standings = names.map((accountId) => ({ ...card, accountId, eliminated: false }));
  const watch = { top: names, cards: {}, oneToGo };
  render(
    <WatchCards
      watch={watch}
      view={{ ...base, standings, roundOver }}
      followed={null}
      onBack={vi.fn()}
    />,
  );
}

const css = (path: string) =>
  readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

describe('the watched cards’ layout (2026-12-16)', () => {
  it('stands the four in two pairs, so they wrap two by two and never three and one', () => {
    fourCards();
    const pairs = document.querySelectorAll('.watch-grid > .watch-pair');
    expect([...pairs].map((p) => p.querySelectorAll(':scope > .watch-card').length)).toEqual([
      2, 2,
    ]);
  });

  it('keeps room for a name’s first ten characters and carries the full name', () => {
    fourCards();
    const name = screen.getByTestId(`watch-card-${LONG}`).querySelector('.watch-name');
    expect(name?.getAttribute('data-floor')).toContain('Wilhelmina…\n');
    expect(name?.getAttribute('title')).toBe(LONG);
    expect(name?.textContent).toBe(LONG);
    const short = screen.getByTestId('watch-card-bot-b').querySelector('.watch-name');
    // One floor for all four, so they are one size.
    expect(short?.getAttribute('data-floor')).toBe(name?.getAttribute('data-floor'));
  });

  it('keeps the badge’s place on a card with nothing to say, hidden from a screen reader', () => {
    fourCards({ 'bot-b': ['fullCard'] });
    const badge = (id: string) =>
      screen.getByTestId(`watch-card-${id}`).querySelector('.watch-togo');
    expect(badge('bot-c')?.classList.contains('is-none')).toBe(true);
    expect(badge('bot-c')?.getAttribute('aria-hidden')).toBe('true');
    expect(badge('bot-b')?.classList.contains('is-none')).toBe(false);
  });

  it('keeps no place for the badge once the round is over: it would be an empty line', () => {
    fourCards({}, true);
    expect(document.querySelectorAll('.watch-card')).toHaveLength(4);
    expect(document.querySelector('.watch-togo')).toBeNull();
  });

  it('gives every place number the widest one’s room, so the four heads wrap alike', () => {
    expect(css('./watch.css')).toMatch(/\.watch-who strong::after\s*\{\s*content: '#4';/);
  });

  it('keeps the head’s lowest line off the first row’s season marks', () => {
    expect(css('./arenaCards.css')).toContain(
      'margin-block-end: calc(0.07 * var(--cell-size, 2.6rem) + 0.1em)',
    );
  });

  it('sizes the watched cards by no container, window or formula of its own', () => {
    const sheets = css('./watch.css') + css('./wideCards.css') + css('./wideColumns.css');
    expect(sheets).not.toMatch(/@container|@media|cqw|cqh|svh|--watch-card|--watch-pair/);
  });
});
