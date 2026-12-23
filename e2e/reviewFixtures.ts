/**
 * @file   e2e/reviewFixtures.ts
 * @module e2e
 * @brief  The matches the review pictures look at, made through the game's own API.
 *
 * Responsibility: one match per state a screen needs (./reviewScreens `Fixture`), made when the first
 *                 screen of that state is taken, never earlier: `waiting` (a match with 30 seats, the
 *                 player in, and three more of the lobby's list), `running` (30 players, six numbers
 *                 drawn, the player never taps), `between` (held in the pause after the cut) and
 *                 `finished` (played to the end by the host's draws). The host draws by hand
 *                 (`drawMode: 'host'`), the fast test rules shorten the rounds, the drawn numbers
 *                 follow the stack's seed. `drawUntilPage` draws on while a page has not shown a
 *                 thing yet. Every match made is aborted at the end (never deleted: the stack's
 *                 own database goes with it).
 * Depends on:     @playwright/test, ./websiteStack, ./acceptance/hardestData,
 *                 ./acceptance/websiteSweep, ./reviewScreens
 * Used by:        ./reviewPictures
 * Spec:           docs/HOW-TO-CHECK.md "Review pictures and compare"
 */
import { setTimeout as sleep } from 'node:timers/promises';

import type { APIResponse, Page } from '@playwright/test';

import { TITLES } from './acceptance/hardestData.js';
import { BASE, webPost } from './acceptance/websiteSweep.js';
import type { Fixture, Who } from './reviewScreens.js';
import type { WebsiteStack } from './websiteStack.js';

export interface Review {
  readonly stack: WebsiteStack;
  readonly pages: Readonly<Record<Who, Page>>;
  // The match of each state made so far; the lobby's other matches are in `others`.
  readonly codes: Partial<Record<Fixture, string>>;
  readonly others: string[];
}

const SEATS = 30;
const MOST_DRAWS = 3_000;

// A write of a member; a request over the server's limit waits and repeats.
async function write(
  r: Review,
  who: Who,
  url: string,
  data: Record<string, unknown> = {},
): Promise<APIResponse> {
  const response = await webPost(r.pages[who], r.stack, url, data);
  if (response.status() !== 429) return response;
  await sleep(Number(response.headers()['retry-after'] ?? 5) * 1_000);
  return write(r, who, url, data);
}

function must(response: APIResponse, what: string): void {
  if (response.status() >= 300) throw new Error(`${what}: ${String(response.status())}`);
}

async function createMatch(r: Review, title: string): Promise<string> {
  const made = await write(r, 'host', '/matches', {
    title,
    gameType: 'royale',
    drawMode: 'host',
    missedNumbers: { kind: 'noAutoMark' },
    countsForLeaderboard: false,
    maxPlayers: SEATS,
    roundPause: { kind: 'host' },
    testProfile: 'fast',
    startRule: { kind: 'host' },
  });
  must(made, 'create the match');
  const { code } = (await made.json()) as { code: string };
  must(await write(r, 'player', `/matches/${code}/join`), 'the player joins');
  return code;
}

// The match's state text and its public face, read as the player.
async function read(r: Review, code: string, part: 'state' | ''): Promise<string> {
  const url = `${r.stack.origin}${BASE}/api/v1/matches/${code}${part === '' ? '' : `/${part}`}`;
  return (await r.pages.player.request.get(url)).text();
}

// One number by the host; false while nothing can be drawn (the round is over, a pause holds).
export async function drawOnce(r: Review, code: string): Promise<boolean> {
  const response = await write(r, 'host', `/matches/${code}/draw-next`);
  await sleep(response.ok() ? 700 : 300);
  return response.ok();
}

async function startFull(r: Review, code: string): Promise<void> {
  must(await write(r, 'host', `/matches/${code}/bots`, { upTo: SEATS }), 'the bots');
  must(await write(r, 'host', `/matches/${code}/start`), 'start');
  // The start's countdown.
  await sleep(6_000);
}

async function running(r: Review, draws: number): Promise<string> {
  const code = await createMatch(r, TITLES.royale);
  await startFull(r, code);
  for (let drawn = 0; drawn < draws;) if (await drawOnce(r, code)) drawn += 1;
  return code;
}

async function between(r: Review): Promise<string> {
  const code = await createMatch(r, TITLES.second);
  await startFull(r, code);
  for (let i = 0; i < MOST_DRAWS; i += 1) {
    if (/"roundEnded"/.test(await read(r, code, 'state'))) return code;
    await drawOnce(r, code);
  }
  throw new Error(`${code}: round 1 did not end`);
}

async function finished(r: Review): Promise<string> {
  const code = await createMatch(r, TITLES.classic);
  await startFull(r, code);
  for (let i = 0; i < MOST_DRAWS; i += 1) {
    if (/"status":"finished"/.test(await read(r, code, ''))) return code;
    // A pause holds the next round until the host lets it go on.
    if (!(await drawOnce(r, code))) {
      await write(r, 'host', `/matches/${code}/next-round`);
      await sleep(1_000);
    }
  }
  throw new Error(`${code}: the match did not finish`);
}

// The lobby's "My matches" list: the waiting match and three more, all with the player in.
async function waiting(r: Review): Promise<string> {
  const code = await createMatch(r, TITLES.audit);
  for (const title of [TITLES.webClassic, TITLES.divider, TITLES.royale]) {
    r.others.push(await createMatch(r, title));
  }
  return code;
}

const MAKERS: Readonly<Record<Fixture, (r: Review) => Promise<string>>> = {
  waiting,
  running: (r) => running(r, 6),
  between,
  finished,
};

// The match of a state, made on first use.
export async function codeOf(r: Review, fixture: Fixture): Promise<string> {
  const known = r.codes[fixture];
  if (known !== undefined) return known;
  const made = await MAKERS[fixture](r);
  r.codes[fixture] = made;
  return made;
}

// Draws on until `seen` answers true for the page (at most `most` numbers): the watcher's "1" disc
// shows only on some draws, so the seed's numbers are followed until it does.
export interface DrawFor {
  readonly code: string;
  readonly page: Page;
  readonly seen: (page: Page) => Promise<boolean>;
  readonly most: number;
}

export async function drawUntilPage(r: Review, job: DrawFor): Promise<boolean> {
  for (let drawn = 0; drawn <= job.most; drawn += 1) {
    if (await job.seen(job.page)) return true;
    await drawOnce(r, job.code);
    await sleep(900);
  }
  return false;
}

// An open or running match is aborted, never deleted.
export async function abortAll(r: Review): Promise<void> {
  const codes = [...Object.values(r.codes), ...r.others];
  for (const code of codes) {
    const { status } = JSON.parse(await read(r, code, '')) as { status: string };
    if (status === 'lobby' || status === 'running') {
      await write(r, 'host', `/matches/${code}/abort`, { reason: 'review pictures done' });
    }
  }
}
