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

  it('shows a “1” named “1 to go” in the free centre cell, not in the head; a quiet card keeps the star', () => {
    fourCards({ 'bot-b': ['fullCard'] });
    const card = (id: string) => screen.getByTestId(`watch-card-${id}`);
    const centre = (id: string) => card(id).querySelectorAll('[data-marked]')[12];
    const togo = centre('bot-b')?.querySelector('.watch-togo');
    expect(togo?.textContent).toBe('1');
    expect(togo?.getAttribute('title')).toBe('1 to go: Full card');
    expect(togo?.getAttribute('aria-label')).toBe('1 to go: Full card');
    expect(togo?.getAttribute('role')).toBe('img');
    expect(card('bot-b').querySelector('.watch-head .watch-togo')).toBeNull();
    expect(centre('bot-c')?.textContent).toBe('★');
    expect(card('bot-c').querySelector('.watch-togo')).toBeNull();
  });

  it('shows the star again once the round is over', () => {
    fourCards({ 'bot-b': ['fullCard'] }, true);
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

describe('the watched card’s “1” (2026-12-17)', () => {
  // Owner answer of 2026-12-17: a count, not a drawn number.
  it('draws the "1" on a white disc with a dashed ring', () => {
    const rule = /\.watch-togo \{([^}]*)\}/.exec(css('./watch.css'))?.[1] ?? '';
    expect(rule).toContain('background: #fff;');
    expect(rule).toContain('border: 2px dashed var(--sk-color-on-season);');
    expect(rule).toContain('border-radius: 50%;');
    expect(rule).toContain('color: var(--sk-color-on-season);');
  });
});

describe('the watched cards between rounds (2026-12-17)', () => {
  // Between rounds the cards' column is as wide as two cards with one-line heads where the screen
  // has the room; "Top of the round" takes the rest (owner decision of 2026-12-17).
  it('gives the cards their width first between rounds, two by two', () => {
    expect(css('./wideColumns.css')).toMatch(
      /\.wide-grid--pause:has\(\.watch-cards:not\(\.is-following\)\) \{\s*grid-template-columns:\s*minmax\(min-content, 1fr\)\s*minmax\(min-content, max-content\)\s*minmax\(min-content, max-content\);/,
    );
    expect(css('./watch.css')).toMatch(
      /\.wide-grid--pause \.watch-grid \{\s*flex-direction: column;/,
    );
  });
});
