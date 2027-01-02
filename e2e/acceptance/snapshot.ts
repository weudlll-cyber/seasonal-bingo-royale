/**
 * @file   e2e/acceptance/snapshot.ts
 * @module e2e/acceptance
 * @brief  One read of everything a match screen shows (Test a match, a player, the host), for the checks.
 *
 * Responsibility: collect in a single page.evaluate the header (round, draws), the number on the
 *                 ball once it has landed, the draw ticker, the owner's cells, status panel,
 *                 bonus and feedback, the standings, who the viewer is and which row is theirs,
 *                 whether the page is wider than the window, the cut screen, the match log and
 *                 the final placement, so every check after a draw works on one consistent
 *                 picture of the page.
 * Depends on:     @playwright/test
 * Used by:        ./play, ./checks, ./livePlayer, ./recap, ./screenPlay, the acceptance specs
 * Spec:           docs/spec/01-game-design.md §5–§8, §13; docs/spec/12-testing-strategy.md §8
 */
import type { Page } from '@playwright/test';

interface CellSnap {
  readonly testId: string;
  readonly value: number | null; // null for the free centre
  readonly marked: boolean;
  readonly season: string; // season of a season cell, else ''
}

interface StandingSnap {
  readonly id: string;
  readonly points: number;
  readonly seasons: number;
  readonly eliminated: boolean;
}

export interface Snap {
  readonly at: number; // Date.now() in the test when the snapshot was taken
  readonly round: number;
  readonly draws: number;
  readonly roundOver: boolean; // the round has ended; its last number is still shown
  // The ball's number once it has landed (a ball on its way is not yet playable, 01 §6), else null.
  readonly item: number | null;
  readonly ticker: readonly number[];
  readonly cells: readonly CellSnap[];
  readonly ownerPoints: number | null;
  readonly ownerRank: number | null;
  readonly seasonsCount: number | null; // null when no seasons panel is shown
  readonly shieldShown: boolean;
  // "Out in cut N" in the status panel once the owner is eliminated, else null.
  readonly ownerOut: string | null;
  readonly bonus: string | null;
  readonly feedback: string;
  readonly standings: readonly StandingSnap[];
  // The account chip reads "Signed in as <name> (player)": the name, else null.
  readonly me: string | null;
  // The standings row highlighted as the viewer's own.
  readonly ownRow: string | null;
  // The page is wider than the window (sideways scrolling, e.g. on the phone).
  readonly overflowX: boolean;
  readonly cutShown: boolean;
  readonly logEntries: number;
  readonly finished: boolean;
  readonly finalOwnerPlace: number | null;
}

export async function snapshot(page: Page): Promise<Snap> {
  const raw = await page.evaluate(() => {
    const q = (sel: string) => document.querySelector<HTMLElement>(sel);
    const all = (sel: string) => [...document.querySelectorAll<HTMLElement>(sel)];
    const data = (sel: string, key: string) => q(sel)?.dataset[key];
    const text = (sel: string) => q(sel)?.textContent ?? null;
    const has = (sel: string) => q(sel) !== null;
    const num = (v: string | undefined) => (v === undefined || v === '' ? null : Number(v));
    const banner = (key: string) => Number(data('[data-testid="stage-banner"]', key) ?? -1);
    const status = (key: string) => num(data('[data-testid^="owner-status-"]', key));
    // A ball on its way (its announcement still empty) is not yet playable: the card takes the
    // number when the ball has landed (01 §6), so the snapshot sees it only then.
    const landed = (text('.ball-wrap [aria-live]') ?? '') !== '';
    // The account chip reads "Signed in as <name> (player)".
    const chip = /^Signed in as (.+) \((?:host|player)\)$/.exec(
      text('[data-testid="signed-in-as"]') ?? '',
    );
    const own = data('[data-testid^="standing-"][data-sk-own]', 'testid') ?? '';
    return {
      round: banner('round'),
      draws: banner('draws'),
      roundOver: data('[data-testid="stage-banner"]', 'roundOver') === 'true',
      item: landed ? num(data('[data-testid="current-ball"]', 'item')) : null,
      ownerPoints: status('points'),
      ownerRank: status('rank'),
      seasonsCount: num(data('[data-testid="seasons-collected"]', 'count')),
      shieldShown: has('[data-testid="effect-shield"]'),
      ownerOut: text('[data-testid="owner-out"]'),
      bonus: text('[data-testid="owner-bonus"]'),
      feedback: text('[data-testid="owner-feedback"]') ?? '',
      me: chip?.[1] ?? null,
      ownRow: own.replace('standing-', '') || null,
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
      ticker: all('[data-testid="draw-ticker"] > *').map((el) => Number(el.dataset['item'])),
      cells: all('[data-testid^="owner-cell-"]').map((el) => ({
        testId: el.dataset['testid'] ?? '',
        value: num(el.dataset['value']),
        marked: el.dataset['marked'] === 'true',
        season: el.dataset['season'] ?? '',
      })),
      standings: all('[data-testid^="standing-"]').map((el) => ({
        id: (el.dataset['testid'] ?? '').replace('standing-', ''),
        points: Number(el.dataset['points']),
        seasons: Number(el.dataset['seasons']),
        eliminated: el.dataset['eliminated'] === 'true',
      })),
      cutShown: has('[data-testid="cut-screen"]'),
      logEntries: all('[data-testid="match-log"] li').length,
      finished: has('[data-testid="result"]'),
      finalOwnerPlace: num(data('[data-testid^="final-row-"][data-account="owner-01"]', 'place')),
    };
  });
  return { ...raw, at: Date.now() };
}

// Changes exactly when a draw is shown (a window close changes the round state only).
export function tickKey(s: Snap): string {
  return `${String(s.round)}/${String(s.ticker.length)}`;
}
