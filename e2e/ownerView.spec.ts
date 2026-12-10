/**
 * @file   e2e/ownerView.spec.ts
 * @module e2e
 * @brief  The owner's view as a test: whole matches played with bots, "no unwanted scroll" at every phase.
 *
 * Responsibility: against `pnpm preview` (the kit's website preview, its bar and "Coming soon"), plays
 *                 complete matches with bots and, in every phase (lobby, waiting room, each round
 *                 running, each pause with every card of its recap, the final result), for the host,
 *                 a player who is in, a player who is out and a spectator, runs the check of
 *                 ./acceptance/noScroll at the owner's windows (the preview page with its bar at
 *                 devicePixelRatio 1.5: 1280x630 and 1279x663) and at 1024x600, 1280x720, 1366x768
 *                 and 1920x950 without it. The first scenario is a royale with draws by the host; the
 *                 others a royale and a classic match drawn by the clock, and a royale watched. Every
 *                 finding is one line, written to reports/logs/owner-view-<scenario>.log; the test
 *                 fails on any. Run with `pnpm e2e:owner-view -g <scenario>` (docs/HOW-TO-CHECK.md);
 *                 it starts nothing itself.
 * Depends on:     @playwright/test, ./ownerViewPages, ./ownerViewDrive, ./preview.config
 * Spec:           docs/concepts/arena-look.md "The scroll rule of 2026-12-10"
 */
import { appendFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';

import { expect, test } from '@playwright/test';

import { REPO_ROOT } from './devStack.js';
import {
  abort,
  makeMatch,
  nextRound,
  playRound,
  start,
  type Drivers,
  type MatchKind,
} from './ownerViewDrive.js';
import { checkPhase, goTo, knownOpen, openRole, ORIGIN, type Role } from './ownerViewPages.js';

interface Scenario {
  readonly name: string;
  readonly kind: MatchKind;
  // Members by role: the host, the player who stays in (taps), then a player left out, a spectator.
  readonly host: number;
  readonly inPlayer: number;
  readonly other: { readonly role: 'out' | 'spectator'; readonly member: number };
}

const SCENARIOS: readonly Scenario[] = [
  {
    name: 'royale',
    kind: { gameType: 'royale', timed: false },
    host: 1001,
    inPlayer: 1002,
    other: { role: 'out', member: 1003 },
  },
  {
    name: 'royale-watched',
    kind: { gameType: 'royale', timed: false },
    host: 1002,
    inPlayer: 1003,
    other: { role: 'spectator', member: 1001 },
  },
  {
    name: 'royale-timed',
    kind: { gameType: 'royale', timed: true },
    host: 1001,
    inPlayer: 1002,
    other: { role: 'out', member: 1003 },
  },
  {
    name: 'classic-timed',
    kind: { gameType: 'classic', timed: true },
    host: 1001,
    inPlayer: 1002,
    other: { role: 'spectator', member: 1003 },
  },
  {
    name: 'classic',
    kind: { gameType: 'classic', timed: false },
    host: 1002,
    inPlayer: 1003,
    other: { role: 'spectator', member: 1001 },
  },
];

// The preview starts with "Coming soon" on; off while the plain members play, on again after.
const comingSoon = (on: boolean) =>
  fetch(`${ORIGIN}/preview/coming-soon?on=${on ? '1' : '0'}`, {
    method: 'POST',
    redirect: 'manual',
  });

const logFile = (name: string, ext: string): string =>
  path.join(REPO_ROOT, 'reports', 'logs', `owner-view-${name}.${ext}`);

// One text to a log under reports/logs, so a long run can be followed (a list reporter prints at the
// end): `progress` has a line per step, `log` the findings of each phase at once, `open` the counted ones.
function logTo(name: string, ext: string, text: string): void {
  mkdirSync(path.join(REPO_ROOT, 'reports', 'logs'), { recursive: true });
  appendFileSync(logFile(name, ext), text);
}

interface Watching {
  readonly host: Role;
  readonly players: readonly Role[];
  readonly found: string[];
  readonly name: string;
}

// Goes to the screen of a phase (a match's page, or the lobby) and checks it in every window.
async function watch({ host, players, found, name }: Watching, code: string | null, phase: string) {
  logTo(name, 'progress', `${new Date().toISOString()} phase ${phase}\n`);
  await goTo(host, code === null ? '#/' : `#/host/${code}`);
  for (const role of players) await goTo(role, code === null ? '#/' : `#/match/${code}`);
  const before = found.length;
  await checkPhase([host, ...players], phase, found);
  logTo(
    name,
    'log',
    found
      .slice(before)
      .map((line) => `${line}\n`)
      .join(''),
  );
  logTo(
    name,
    'progress',
    `${new Date().toISOString()} phase ${phase} done, ${String(found.length)} findings so far\n`,
  );
}

// The match from its waiting room to its final result, every phase looked at on the way.
async function playThrough(see: Watching, code: string, d: Drivers): Promise<void> {
  await watch(see, code, 'waiting-room');
  await start(d.host, code);
  for (let round = 1; round < 40; round += 1) {
    await playRound(d, code, 4);
    await watch(see, code, `round${String(round)}-running`);
    const more = await playRound(d, code, null);
    await watch(see, code, more ? `round${String(round)}-between` : 'final-result');
    if (!more) return;
    await nextRound(d, code);
  }
}

for (const scenario of SCENARIOS) {
  test(`owner view: ${scenario.name}`, async ({ browser }) => {
    test.setTimeout(60 * 60_000);
    await comingSoon(false);
    const host = await openRole(browser, 'host', scenario.host);
    const inRole = await openRole(browser, 'in', scenario.inPlayer);
    const other = await openRole(browser, scenario.other.role, scenario.other.member);
    const see: Watching = { host, players: [inRole, other], found: [], name: scenario.name };
    knownOpen.length = 0;
    for (const ext of ['log', 'progress', 'open'])
      rmSync(logFile(scenario.name, ext), { force: true });
    const joined = scenario.other.role === 'out' ? [inRole.api, other.api] : [inRole.api];
    await watch(see, null, 'lobby');
    const code = await makeMatch(host.api, scenario.kind, joined);
    try {
      const d: Drivers = { host: host.api, tapper: inRole.api, timed: scenario.kind.timed };
      await playThrough(see, code, d);
    } finally {
      await abort(host.api, code);
      await comingSoon(true);
    }
    logTo(scenario.name, 'open', knownOpen.map((line) => `${line}\n`).join(''));
    expect(
      see.found,
      `${String(see.found.length)} findings, see ${logFile(scenario.name, 'log')}`,
    ).toEqual([]);
  });
}
