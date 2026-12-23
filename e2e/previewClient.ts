/**
 * @file   e2e/previewClient.ts
 * @module e2e
 * @brief  The preview's own member over HTTP: sign-in, writes, the state and the rounds' draws.
 *
 * Responsibility: what `pnpm preview-matches` does as the preview's one test member: signs in as
 *                 the website does, writes with the session's cookies and CSRF token (a request
 *                 over the server's limit waits and repeats), reads a match's state and status,
 *                 draws a round to its end (tapping the member's numbers or not) and draws a
 *                 number of numbers. Prints nothing and holds no secret beyond the cookie jar.
 * Depends on:     @sbr/contracts (types), ./ownPorts.mjs
 * Used by:        ./previewMatches
 * Spec:           docs/spec/12-testing-strategy.md §4
 */
import { setTimeout as sleep } from 'node:timers/promises';

import type { QuickTestResult } from '@sbr/contracts';

import { SITE_ORIGIN } from './ownPorts.mjs';

export const ORIGIN = process.env['SBR_PREVIEW_ORIGIN'] ?? SITE_ORIGIN;
export const BASE = `${ORIGIN}/games/bingo`;
// A royale ends long before this; past it something is wrong.
const MOST_STEPS = 600;

const jar = new Map<string, string>();

// One request with the session's cookies; a request over the server's limit waits and repeats.
async function call(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('cookie', [...jar].map(([name, value]) => `${name}=${value}`).join('; '));
  const response = await fetch(url, { ...init, headers, redirect: 'manual' });
  for (const line of response.headers.getSetCookie()) {
    const pair = line.split(';')[0] ?? '';
    const at = pair.indexOf('=');
    jar.set(pair.slice(0, at), pair.slice(at + 1));
  }
  if (response.status !== 429) return response;
  await sleep(Number(response.headers.get('retry-after') ?? 5) * 1_000);
  return call(url, init);
}

// The preview's sign-in as the website does it: the login page, then the game's hand-over.
export async function signIn(): Promise<void> {
  let next: string | null = `${ORIGIN}/login?next=%2Fgames%2Fbingo%2Fauth%2Fwebsite`;
  for (let hop = 0; hop < 6 && next !== null; hop += 1) {
    const response: Response = await call(next);
    const to: string | null = response.headers.get('location');
    next = to === null ? null : new URL(to, next).href;
  }
}

export async function post(path: string, data: unknown): Promise<Response> {
  const session = (await (await call(`${BASE}/api/v1/session`)).json()) as { csrfToken: string };
  return call(`${BASE}/api/v1${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'sec-fetch-site': 'same-origin',
      origin: ORIGIN,
      'x-csrf-token': session.csrfToken,
    },
    body: JSON.stringify(data),
  });
}

export async function must(path: string, data: unknown): Promise<string> {
  const response = await post(path, data);
  const text = await response.text();
  if (!response.ok) throw new Error(`${path}: ${String(response.status)} ${text}`);
  return text;
}

export interface State {
  readonly me: string;
  readonly view: QuickTestResult;
}

export async function stateOf(code: string): Promise<State> {
  const response = await call(`${BASE}/api/v1/matches/${code}/state`);
  if (!response.ok) throw new Error(`${code} state: ${String(response.status)}`);
  return (await response.json()) as State;
}

// The round now running (its draws so far and the member's cards), or null between rounds.
export function openRound({ me, view }: State) {
  const from = view.events.findLastIndex((e) => e.type === 'roundStarted');
  const round = view.events[from];
  if (round?.type !== 'roundStarted') return null;
  const since = view.events.slice(from);
  if (since.some((e) => e.type === 'roundEnded')) return null;
  const drawn = since.flatMap((e) => (e.type === 'drawMade' ? [e.item] : []));
  return { drawn, cards: round.cardsByPlayer[me] ?? [] };
}

export const isOut = ({ me, view }: State) =>
  view.events.some((e) => e.type === 'cutApplied' && e.eliminated.includes(me));

// Taps every cell of the member's cards that shows the newest number.
async function tap(code: string, state: State): Promise<void> {
  const round = openRound(state);
  const item = round?.drawn.at(-1);
  if (round === null || item === undefined) return;
  for (const [cardIndex, card] of round.cards.entries()) {
    for (const [cell, face] of card.cells.entries()) {
      if (face.kind !== 'free' && face.value === item)
        await post(`/matches/${code}/marks`, { cardIndex, cell });
    }
  }
}

// Draws until the round is over; waits first while the round has not begun.
export async function playRound(code: string, member: 'plays' | 'watches'): Promise<State> {
  let begun = false;
  for (let step = 0; step < MOST_STEPS; step += 1) {
    const state = await stateOf(code);
    const open = openRound(state) !== null;
    if (begun && !open) return state;
    begun ||= open;
    if (open) {
      await post(`/matches/${code}/draw-next`, {});
      if (member === 'plays') await tap(code, await stateOf(code));
    }
    await sleep(open ? 700 : 1_000);
  }
  throw new Error(`${code}: the round did not end`);
}

// The match's status ("lobby", "running", "finished", ...), read as the member.
export async function statusOf(code: string): Promise<string> {
  const response = await call(`${BASE}/api/v1/matches/${code}`);
  if (!response.ok) throw new Error(`${code}: ${String(response.status)}`);
  return ((await response.json()) as { status: string }).status;
}

// `count` numbers drawn by the host, after the start's countdown.
export async function drawNumbers(code: string, count: number): Promise<void> {
  await sleep(6_000);
  for (let drawn = 0; drawn < count;) {
    const response = await post(`/matches/${code}/draw-next`, {});
    await sleep(response.ok ? 700 : 300);
    if (response.ok) drawn += 1;
  }
}
