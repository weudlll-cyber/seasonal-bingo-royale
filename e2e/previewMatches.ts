/**
 * @file   e2e/previewMatches.ts
 * @module e2e
 * @brief  The test matches of the local website-mode preview: every screen the owner tests, held.
 *
 * Responsibility: through the preview's own address, as its one test member (who hosts), on the
 *                 fixed hardest data (titles of 60 letters, 30 players, owner decision of
 *                 2026-12-23): `waiting` (not started), `running` (six numbers drawn, the member
 *                 never taps, so the own row is pinned; also the running host console), `togo` (the
 *                 member only hosts and so watches; drawn on until a "1" disc shows), `playBetween`
 *                 and `watchBetween` (held in the pause after the member's round: still in, and
 *                 cut), `watchFinished` and `playFinished` (played to the end, the member not
 *                 tapping or tapping; the host console of either is the host's result). Development
 *                 builds only (bots and the fast test rules). Prints the matches' addresses and
 *                 nothing of the session.
 * Depends on:     ./previewClient, ./acceptance/hardestData
 * Used by:        `pnpm preview-matches` (docs/operator-guide.md "Test matches in the preview"),
 *                 ../apps/server/src/previewMatches.test.ts
 * Spec:           docs/spec/12-testing-strategy.md §4
 */
import { setTimeout as sleep } from 'node:timers/promises';

import { TITLES } from './acceptance/hardestData.js';
import {
  BASE,
  drawNumbers,
  isOut,
  must,
  playRound,
  post,
  signIn,
  stateOf,
  statusOf,
} from './previewClient.js';

export const PLAYERS = 30;
const ATTEMPTS = 8;
const MOST_TOGO_DRAWS = 300;

type Member = 'plays' | 'watches';

// The held screens in the order they are made, each with the title of the fixed data it carries.
export const HELD = [
  ['waiting', 'waiting room, not started', TITLES.audit],
  ['running', 'round 1 running: the own row pinned, the running host console', TITLES.royale],
  ['togo', 'the watcher sees the "1" disc', TITLES.webClassic],
  ['playBetween', 'you play, between rounds', TITLES.second],
  ['watchBetween', 'you watch, between rounds', TITLES.classic],
  ['watchFinished', 'finished, watched; the host console is the host result', TITLES.divider],
  ['playFinished', 'finished, played; the host console is the host result', TITLES.audit],
] as const;
export type HeldName = (typeof HELD)[number][0];

async function createMatch(title: string, member: Member | 'hosts'): Promise<string> {
  const text = await must('/matches', {
    title,
    gameType: 'royale',
    drawMode: 'host',
    missedNumbers:
      member === 'plays' ? { kind: 'autoMarkAfter', delayMs: 3_000 } : { kind: 'noAutoMark' },
    countsForLeaderboard: false,
    maxPlayers: PLAYERS,
    roundPause: { kind: 'host' },
    testProfile: 'fast',
    startRule: { kind: 'host' },
    devTools: true,
  });
  const { code } = JSON.parse(text) as { code: string };
  // The member who only hosts never joins, so the match screen is the watcher's.
  if (member !== 'hosts') await must(`/matches/${code}/join`, {});
  await must(`/matches/${code}/bots`, { upTo: PLAYERS });
  return code;
}

async function started(title: string, member: Member | 'hosts'): Promise<string> {
  const code = await createMatch(title, member);
  await must(`/matches/${code}/start`, {});
  return code;
}

// A card without luck is cut however fast the taps, so such a match is aborted and another played.
async function heldPlaying(title: string): Promise<string> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
    const code = await started(title, 'plays');
    if (!isOut(await playRound(code, 'plays'))) return code;
    await must(`/matches/${code}/abort`, { reason: 'preview: the member was cut' });
  }
  throw new Error('the member was cut in every attempt');
}

// Left in the pause one round after the member's cut: the member then watches the others' cards.
async function heldWatching(title: string): Promise<string> {
  const code = await started(title, 'watches');
  while (!isOut(await playRound(code, 'watches'))) await must(`/matches/${code}/next-round`, {});
  await must(`/matches/${code}/next-round`, {});
  await playRound(code, 'watches');
  return code;
}

// Played to the end: a pause holds the next round until the host lets it go on.
async function finishedMatch(title: string, member: Member): Promise<string> {
  const code = await started(title, member);
  while ((await statusOf(code)) !== 'finished') {
    await playRound(code, member);
    if ((await statusOf(code)) !== 'finished') await post(`/matches/${code}/next-round`, {});
  }
  return code;
}

// Drawn on until the server names a card one number short for the watcher (the "1" disc).
async function heldToGo(title: string): Promise<string> {
  const code = await started(title, 'hosts');
  await drawNumbers(code, 6);
  for (let step = 0; step < MOST_TOGO_DRAWS; step += 1) {
    const { view } = await stateOf(code);
    if (Object.values(view.watch?.oneToGo ?? {}).some((patterns) => patterns.length > 0)) {
      return code;
    }
    await post(`/matches/${code}/draw-next`, {});
    await sleep(700);
  }
  throw new Error(`${code}: no card came one short`);
}

async function running(title: string): Promise<string> {
  const code = await started(title, 'watches');
  await drawNumbers(code, 6);
  return code;
}

export const MAKERS: Readonly<Record<HeldName, (title: string) => Promise<string>>> = {
  waiting: (title) => createMatch(title, 'watches'),
  running,
  togo: heldToGo,
  playBetween: heldPlaying,
  watchBetween: heldWatching,
  watchFinished: (title) => finishedMatch(title, 'watches'),
  playFinished: (title) => finishedMatch(title, 'plays'),
};

if (process.argv[1]?.endsWith('previewMatches.ts') === true) {
  await signIn();
  for (const [name, what, title] of HELD) {
    const code = await MAKERS[name](title);
    console.log(`Preview: ${what}`);
    console.log(`  player screen: ${BASE}/#/match/${code}`);
    console.log(`  host console:  ${BASE}/#/host/${code}`);
  }
}
