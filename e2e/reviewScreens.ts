/**
 * @file   e2e/reviewScreens.ts
 * @module e2e
 * @brief  The review pictures' screens, windows and command line (`pnpm review-pictures`).
 *
 * Responsibility: the named screens the command can picture (Bingo's hardest fixed states, owner
 *                 decision of 2026-12-17: titles of 60 letters, member names of 24, 30 players), each
 *                 with the match state it needs, who looks, the route and the window it is for; the
 *                 owner's three windows; and the reading of the command line, so a wrong word stops
 *                 the run before anything starts.
 * Depends on:     node:path, ./acceptance/hardestData, ./ownPorts.mjs
 * Used by:        ./reviewPictures, ./reviewFixtures, ../apps/server/src/reviewScreens.test.ts
 * Spec:           docs/HOW-TO-CHECK.md "Review pictures and compare"
 */
import path from 'node:path';

import { MEMBERS } from './acceptance/hardestData.js';
import { GAME_PORT, SITE_PORT } from './ownPorts.mjs';

// The owner's three windows. The phone's pixel ratio is 2.
export const WINDOWS = {
  a: { name: '1280x630@1.5', width: 1280, height: 630, scale: 1.5, phone: false },
  b: { name: '1279x663@1.5', width: 1279, height: 663, scale: 1.5, phone: false },
  c: { name: '390x844', width: 390, height: 844, scale: 2, phone: true },
} as const;
export type WindowKey = keyof typeof WINDOWS;

// The match state a screen needs: one match each, made when the first screen of its kind is taken.
// `waiting`: 30 seats, the player in, not started; `running`: started, six numbers drawn;
// `between`: held in the pause after round 1 (the cut is made); `finished`: played to the end.
export type Fixture = 'waiting' | 'running' | 'between' | 'finished';
export type Who = 'host' | 'player' | 'watcher';

// The three members of the sweep's fixed data (names of 24 letters): the host, the player who
// never taps (so the row is last and pinned), and the watcher who is no player.
export const MEMBER_IDS: Readonly<Record<Who, number>> = {
  host: MEMBERS[0][0],
  player: MEMBERS[1][0],
  watcher: MEMBERS[2][0],
};

export interface ReviewScreen {
  readonly name: string;
  readonly fixture: Fixture | null;
  readonly who: Who;
  // The hash route; `<code>` stands for the fixture's match.
  readonly route: string;
  // Changes of the page the state alone does not give: the "1" disc is drawn for, the cut card is
  // shown with 27 out and 8 long names, the phone's standings are scrolled into view.
  readonly scene?: 'togo' | 'cutMore' | 'phoneStandings';
  readonly only?: WindowKey;
}

// In the order they are taken: a screen that draws more numbers (the "1" disc) comes after those
// that show the match as it stands.
export const SCREENS: readonly ReviewScreen[] = [
  { name: 'waiting_room', fixture: 'waiting', who: 'player', route: 'match/<code>' },
  { name: 'lobby', fixture: 'waiting', who: 'player', route: '' },
  { name: 'player_round', fixture: 'running', who: 'player', route: 'match/<code>' },
  { name: 'host_running', fixture: 'running', who: 'host', route: 'host/<code>' },
  {
    name: 'phone_standings',
    fixture: 'running',
    who: 'player',
    route: 'match/<code>',
    scene: 'phoneStandings',
    only: 'c',
  },
  {
    name: 'spectator_round',
    fixture: 'running',
    who: 'watcher',
    route: 'match/<code>',
    scene: 'togo',
  },
  { name: 'between_rounds', fixture: 'between', who: 'player', route: 'match/<code>' },
  {
    name: 'cut_card',
    fixture: 'between',
    who: 'player',
    route: 'match/<code>',
    scene: 'cutMore',
  },
  { name: 'result_player', fixture: 'finished', who: 'player', route: 'match/<code>' },
  { name: 'result_watcher', fixture: 'finished', who: 'watcher', route: 'match/<code>' },
  { name: 'result_host', fixture: 'finished', who: 'host', route: 'host/<code>' },
];

export interface ReviewArgs {
  // The kit build to put in (a folder with its package.json, or an `npm pack` tarball), or null:
  // the installed one.
  readonly kit: string | null;
  readonly screens: readonly ReviewScreen[];
  readonly windows: readonly WindowKey[];
  readonly out: string;
  // The stand-in website's port; the game takes a free one.
  readonly port: number;
}

export const USAGE =
  'pnpm review-pictures --out <folder> --port <port> [--kit <folder|tarball>] ' +
  `[--screens <${SCREENS.map((s) => s.name).join('|')}|all>,...] [--windows <a|b|c>,...]\n` +
  '  windows: a 1280x630@1.5, b 1279x663@1.5, c 390x844 (default: all three)';

function value(argv: readonly string[], flag: string): string | undefined {
  const at = argv.indexOf(flag);
  return at < 0 ? undefined : argv[at + 1];
}

function screensOf(list: string | undefined): readonly ReviewScreen[] {
  if (list === undefined || list === 'all') return SCREENS;
  const wanted = list.split(',');
  for (const name of wanted) {
    if (!SCREENS.some((s) => s.name === name)) throw new Error(`no screen "${name}"\n${USAGE}`);
  }
  // Always in the table's order: a screen that draws on follows those that show the match as it stands.
  return SCREENS.filter((s) => wanted.includes(s.name));
}

function windowsOf(list: string | undefined): readonly WindowKey[] {
  if (list === undefined) return ['a', 'b', 'c'];
  return list.split(',').map((key) => {
    if (key !== 'a' && key !== 'b' && key !== 'c') throw new Error(`no window "${key}"\n${USAGE}`);
    return key;
  });
}

// `argv` is the command line after the script's name; relative paths are read from `cwd` (pnpm runs
// the script in another folder, `INIT_CWD` is where the command was typed).
export function parseReviewArgs(argv: readonly string[], cwd: string): ReviewArgs {
  const out = value(argv, '--out');
  const port = Number(value(argv, '--port'));
  if (out === undefined) throw new Error(`--out is missing\n${USAGE}`);
  if (!Number.isInteger(port) || port < 1024 || port > 65_535) {
    throw new Error(`--port must be a port from 1024 to 65535\n${USAGE}`);
  }
  // The owner's own preview and game stay untouched.
  if (port === SITE_PORT || port === GAME_PORT) {
    throw new Error(`--port ${String(port)} is the preview's or the game's own: take another`);
  }
  const kit = value(argv, '--kit');
  return {
    kit: kit === undefined ? null : path.resolve(cwd, kit),
    screens: screensOf(value(argv, '--screens')),
    windows: windowsOf(value(argv, '--windows')),
    out: path.resolve(cwd, out),
    port,
  };
}
