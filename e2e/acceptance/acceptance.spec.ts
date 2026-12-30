/**
 * @file   e2e/acceptance/acceptance.spec.ts
 * @module e2e/acceptance
 * @brief  Acceptance play-through: every game type × marking × missed numbers × draws.
 *
 * Responsibility: for every combination play one complete match with 20 bots and one owner card
 *                 on a fixed seed, checking the whole screen after every draw (./checks) and
 *                 every cut against server points (./cuts); one royale and one classic run switch
 *                 timed/host draws mid-match; a seed whose round ends on an owner number must see
 *                 a D10 last-number tap. After each match run the simulation again with another seed:
 *                 nothing may remain, then a few draws play. Full-page screenshots of each end
 *                 and restart go to reports/screens/latest/acceptance/. Only with
 *                 SBR_ACCEPTANCE=1 (about half an hour), not in CI.
 * Depends on:     @playwright/test, ../quickTest, ../realGame, ../devStack, ./checks, ./cuts, ./play,
 *                 ./snapshot
 * Spec:           docs/spec/01-game-design.md §3a, §5–§8, §13; docs/spec/12-testing-strategy.md §8
 */
import path from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { REPO_ROOT } from '../devStack.js';
import { startRun, type RunSettings } from '../quickTest.js';
import { tickerItems, SHORTEST_TIMED_SEC } from '../realGame.js';
import { checkFresh, newContext, type GameType, type RunContext } from './checks.js';
import { checkCuts, type ServerResult } from './cuts.js';
import { play } from './play.js';
import { snapshot } from './snapshot.js';

interface Combo {
  readonly gameType: GameType;
  readonly marking: 'tap' | 'markforme';
  readonly missed: 'after3' | 'open' | 'na';
  readonly draws: 'timed' | 'host';
}

const GAME_TYPES: readonly GameType[] = ['royale', 'classicSeasons', 'classic'];
// The fastest timed draws allowed: landing 2.2 s, the 3 s speed window, 0.3 s (D12, 2026-12-08).
const SCREENS = path.join(REPO_ROOT, 'reports', 'screens', 'latest', 'acceptance');

function combos(): Combo[] {
  const list: Combo[] = [];
  for (const gameType of GAME_TYPES) {
    for (const draws of ['timed', 'host'] as const) {
      list.push({ gameType, marking: 'tap', missed: 'after3', draws });
      list.push({ gameType, marking: 'tap', missed: 'open', draws });
      list.push({ gameType, marking: 'markforme', missed: 'na', draws });
    }
  }
  return list;
}

const nameOf = (c: Combo): string => `${c.gameType}-${c.marking}-${c.missed}-${c.draws}`;

function settingsOf(c: Combo, seed: string): RunSettings {
  return {
    gameType: c.gameType,
    seed,
    bots: 20,
    marking: c.marking === 'tap' ? 'manual' : 'auto',
    missed: c.missed === 'open' ? 'noAutoMark' : 'autoMarkAfter',
    drawMode: c.draws === 'timed' ? 'auto' : 'host',
    intervalSec: SHORTEST_TIMED_SEC,
  };
}

function contextOf(c: Combo): RunContext {
  const missed =
    c.marking === 'tap' ? (c.missed === 'open' ? 'noAutoMark' : 'autoMarkAfter') : null;
  return newContext(c.gameType, c.marking === 'tap', missed);
}

// Starts a run (fresh page or Run simulation again) and returns the server's result.
async function run(page: Page, start: () => Promise<void>): Promise<ServerResult> {
  const response = page.waitForResponse((r) => r.url().endsWith('/dev/quicktest'));
  await start();
  const result = (await (await response).json()) as ServerResult;
  await expect(tickerItems(page)).toHaveCount(0);
  return result;
}

interface RoundEvent {
  readonly type: string;
  readonly item?: number;
  readonly cardsByPlayer?: Readonly<
    Record<string, readonly { readonly cells: readonly { readonly value?: number }[] }[]>
  >;
}

// Rounds whose last number is on an owner card (fixed seed): the chances of a D10 tap.
function lastNumberChances(result: ServerResult): number {
  let owned = new Set<number>();
  let last: number | undefined;
  let chances = 0;
  for (const e of result.events as readonly RoundEvent[]) {
    if (e.type === 'roundStarted') {
      const cards = Object.entries(e.cardsByPlayer ?? {}).filter(([id]) => id.startsWith('owner-'));
      owned = new Set(
        cards.flatMap(([, cs]) => cs.flatMap((c) => c.cells.map((x) => x.value ?? -1))),
      );
    } else if (e.type === 'drawMade') last = e.item;
    else if (e.type === 'roundEnded' && last !== undefined && owned.has(last)) chances += 1;
  }
  return chances;
}

// Per round, the number of draws it has: its last draw is the one before its end.
function lastDrawsOf(result: ServerResult, into: Map<number, number>): void {
  let round = -1;
  let draws = 0;
  for (const e of result.events) {
    if (e.type === 'roundStarted') {
      round += 1;
      draws = 0;
    } else if (e.type === 'drawMade') draws += 1;
    else if (e.type === 'roundEnded') into.set(round, draws);
  }
}

for (const combo of combos()) {
  // One royale and one classic run switch draw control mid-match.
  const switches =
    combo.draws === 'timed' &&
    combo.marking === 'tap' &&
    combo.missed === 'after3' &&
    (combo.gameType === 'royale' || combo.gameType === 'classic');
  test(`acceptance: ${nameOf(combo)}${switches ? ' (switches draws mid-match)' : ''}`, async ({
    page,
  }) => {
    test.setTimeout(25 * 60_000);
    const seed = `acc-${nameOf(combo)}`;
    const ctx = contextOf(combo);
    const result = await run(page, () => startRun(page, settingsOf(combo, seed)));
    lastDrawsOf(result, ctx.lastDraws);
    const cuts = checkCuts(result);
    if (combo.gameType === 'royale') expect(cuts.cuts).toBeGreaterThan(0);
    const end = await play(page, ctx, {
      mode: combo.draws === 'timed' ? 'auto' : 'host',
      ...(switches ? { switchAt: 20 } : {}),
    });
    expect(end.finished).toBe(true);
    // D10: with a chance in this seed, at least one last number was tapped inside its window
    // (a screen that saw a draw late may miss one of several chances).
    const chances = ctx.tapping ? lastNumberChances(result) : 0;
    if (chances > 0) expect(ctx.lastNumberTaps).toBeGreaterThan(0);
    expect(ctx.lastNumberTaps).toBeLessThanOrEqual(chances);
    await page.screenshot({ path: path.join(SCREENS, `${nameOf(combo)}.png`), fullPage: true });

    // Run the simulation again with another seed: a fresh match, then a few draws.
    const again = contextOf(combo);
    await run(page, async () => {
      await page.getByTestId('simulation-change').click();
      await page.getByTestId('seed').fill(`${seed}-again`);
      await page.getByTestId('start-run').click();
    });
    checkFresh(await snapshot(page), again);
    await play(page, again, { mode: combo.draws === 'timed' ? 'auto' : 'host', maxDraws: 4 });
    await page.screenshot({
      path: path.join(SCREENS, `${nameOf(combo)}-restart.png`),
      fullPage: true,
    });
    // Evidence for the sheet: cuts checked, ties on points, ms from draw to auto-mark.
    console.log(
      `ACCEPTANCE ${nameOf(combo)} ${JSON.stringify({ cuts, misses: ctx.missTimings, hits: ctx.ownerHits, lastNumberTaps: ctx.lastNumberTaps })}`,
    );
  });
}
