/**
 * @file   e2e/ownerViewDrive.ts
 * @module e2e
 * @brief  Drives a whole match with bots through the preview's API for the owner's-view check.
 *
 * Responsibility: makes a royale or classic match (development tools, the fast test rules; draws by
 *                 the host or by the clock), fills it with bots, and plays it a step at a time:
 *                 draw a few numbers, draw to the end of the round, start the next round; a member
 *                 given as the tapper taps every newest number, so the member stays in. Writes go
 *                 through a member's signed-in request context (csrf token, a wait on 429). A
 *                 match made here is aborted at the end by the caller, never deleted.
 * Depends on:     @playwright/test (types), @sbr/contracts (types), ./ownerViewPages
 * Used by:        ./ownerView.spec
 * Spec:           docs/spec/12-testing-strategy.md §4
 */
import type { APIRequestContext } from '@playwright/test';
import type { QuickTestResult } from '@sbr/contracts';

import { API, ORIGIN } from './ownerViewPages.js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface MatchKind {
  readonly gameType: 'royale' | 'classic';
  readonly timed: boolean;
}

// One write with the member's csrf token; over the server's limit it waits as long as it says.
export async function write(req: APIRequestContext, path: string, data: unknown = {}) {
  const session = (await (await req.get(`${API}/session`)).json()) as { csrfToken: string };
  const response = await req.post(`${API}${path}`, {
    data,
    headers: { 'sec-fetch-site': 'same-origin', origin: ORIGIN, 'x-csrf-token': session.csrfToken },
  });
  if (response.status() !== 429) return response;
  await sleep(Number(response.headers()['retry-after'] ?? 5) * 1000);
  return write(req, path, data);
}

// A match with bots, by the host: the host and the players join, the start is the host's.
export async function makeMatch(
  host: APIRequestContext,
  kind: MatchKind,
  joined: APIRequestContext[],
) {
  const made = await write(host, '/matches', {
    title: `Owner view ${kind.gameType}${kind.timed ? ' timed' : ''}`,
    gameType: kind.gameType,
    drawMode: kind.timed ? 'auto' : 'host',
    missedNumbers: { kind: 'noAutoMark' },
    countsForLeaderboard: false,
    maxPlayers: 20,
    roundPause: kind.timed ? { kind: 'wait', ms: 60_000 } : { kind: 'host' },
    testProfile: 'fast',
    startRule: { kind: 'host' },
    devTools: true,
  });
  if (!made.ok()) throw new Error(`no match: ${String(made.status())} ${await made.text()}`);
  const { code } = (await made.json()) as { code: string };
  for (const player of joined) await write(player, `/matches/${code}/join`);
  await write(host, `/matches/${code}/bots`, { upTo: 12 });
  return code;
}

interface State {
  readonly me: string;
  // Absent while the match has not started (its countdown runs): no round is open then.
  readonly view?: QuickTestResult;
}

// A reused connection may have been closed by the server in between (ECONNRESET): read once more.
async function stateOf(req: APIRequestContext, code: string): Promise<State> {
  const get = () => req.get(`${API}/matches/${code}/state`);
  const reply = await get().catch(get);
  return (await reply.json()) as State;
}

// The round now running (its draws so far and the member's cards), or null between rounds.
function openRound({ me, view }: State) {
  if (view === undefined) return null;
  const from = view.events.findLastIndex((e) => e.type === 'roundStarted');
  const round = view.events[from];
  if (round?.type !== 'roundStarted') return null;
  const since = view.events.slice(from);
  if (since.some((e) => e.type === 'roundEnded')) return null;
  const drawn = since.flatMap((e) => (e.type === 'drawMade' ? [e.item] : []));
  return { drawn, cards: round.cardsByPlayer[me] ?? [] };
}

const finishedIn = ({ view }: State): boolean =>
  view?.events.some((e) => e.type === 'matchFinished') === true;

// Taps every cell of the member's cards that shows the newest number.
async function tapNewest(tapper: APIRequestContext, code: string): Promise<void> {
  const round = openRound(await stateOf(tapper, code));
  const item = round?.drawn.at(-1);
  if (round === null || item === undefined) return;
  for (const [cardIndex, card] of round.cards.entries()) {
    for (const [cell, face] of card.cells.entries()) {
      if (face.kind !== 'free' && face.value === item)
        await write(tapper, `/matches/${code}/marks`, { cardIndex, cell });
    }
  }
}

export interface Drivers {
  readonly host: APIRequestContext;
  readonly tapper: APIRequestContext | null;
  readonly timed: boolean;
}

// One move inside an open round: the host draws (a timed match draws by itself), the tapper taps.
async function moveIn(d: Drivers, code: string): Promise<void> {
  if (!d.timed) await write(d.host, `/matches/${code}/draw-next`);
  if (d.tapper !== null) await tapNewest(d.tapper, code);
}

// Plays until `numbers` have been drawn in the open round (null: until the round is over). Returns
// false when the match finished meanwhile. A timed match draws by itself; only the taps are ours.
export async function playRound(
  d: Drivers,
  code: string,
  numbers: number | null,
): Promise<boolean> {
  let begun = false;
  for (let step = 0; step < 900; step += 1) {
    const state = await stateOf(d.host, code);
    const round = openRound(state);
    // A timed match goes on while the windows are looked at, so it may be over before we ask.
    if (round === null && finishedIn(state)) return false;
    if (begun && round === null) return true;
    begun ||= round !== null;
    if (round !== null && numbers !== null && round.drawn.length >= numbers) return true;
    if (round !== null) await moveIn(d, code);
    await sleep(round === null ? 1000 : 700);
  }
  throw new Error(`${code}: the round did not go as planned`);
}

// The host ends the pause and the next round starts (a pause by the clock needs no hand).
export async function nextRound(d: Drivers, code: string): Promise<void> {
  if (!d.timed) await write(d.host, `/matches/${code}/next-round`);
}

export async function start(host: APIRequestContext, code: string): Promise<void> {
  await write(host, `/matches/${code}/start`);
}

export async function abort(host: APIRequestContext, code: string): Promise<void> {
  await write(host, `/matches/${code}/abort`, { reason: 'owner view check: done' });
}
