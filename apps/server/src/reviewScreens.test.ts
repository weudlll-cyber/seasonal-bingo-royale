/**
 * @file   apps/server/src/reviewScreens.test.ts
 * @brief  The review pictures' command line and screen table (`pnpm review-pictures`).
 *
 * Responsibility: the command reads its words strictly (a wrong screen, window or port stops it
 *                 before anything starts, and never on the owner's own preview or game port), keeps
 *                 the screens in the table's order, and names every screen the kit's check relies on.
 * Depends on:     vitest, e2e/reviewScreens.ts
 * Spec:           docs/HOW-TO-CHECK.md "Review pictures and compare"
 */
import path from 'node:path';

import { describe, expect, it } from 'vitest';

type Module = typeof import('../../../e2e/reviewScreens.ts');

const load = (): Promise<Module> =>
  import(new URL('../../../e2e/reviewScreens.ts', import.meta.url).href) as Promise<Module>;

const HERE = path.resolve('/work');

describe('the review pictures command line', () => {
  it('reads the folder, the port and the kit, and takes every screen in all three windows', async () => {
    const { parseReviewArgs, SCREENS } = await load();
    const args = parseReviewArgs(['--out', 'pics', '--port', '4601', '--kit', '../kit'], HERE);
    expect(args.out).toBe(path.resolve(HERE, 'pics'));
    expect(args.kit).toBe(path.resolve(HERE, '../kit'));
    expect(args.port).toBe(4601);
    expect(args.windows).toEqual(['a', 'b', 'c']);
    expect(args.screens).toEqual(SCREENS);
  });

  it('keeps the screens in the table order, whatever the order asked', async () => {
    const { parseReviewArgs } = await load();
    const args = parseReviewArgs(
      ['--out', 'p', '--port', '4601', '--screens', 'lobby,waiting_room', '--windows', 'c,a'],
      HERE,
    );
    expect(args.screens.map((s) => s.name)).toEqual(['waiting_room', 'lobby']);
    expect(args.windows).toEqual(['c', 'a']);
    expect(args.kit).toBeNull();
  });

  it('refuses a missing folder, an unknown screen or window, and the owner own ports', async () => {
    const { parseReviewArgs } = await load();
    const ok = ['--out', 'p', '--port', '4601'];
    expect(() => parseReviewArgs(['--port', '4601'], HERE)).toThrow('--out');
    expect(() => parseReviewArgs([...ok, '--screens', 'nope'], HERE)).toThrow('no screen "nope"');
    expect(() => parseReviewArgs([...ok, '--windows', 'd'], HERE)).toThrow('no window "d"');
    expect(() => parseReviewArgs(['--out', 'p', '--port', '80'], HERE)).toThrow('--port');
    expect(() => parseReviewArgs(['--out', 'p', '--port', '4491'], HERE)).toThrow('own');
    expect(() => parseReviewArgs(['--out', 'p', '--port', '3903'], HERE)).toThrow('own');
  });
});

describe('the review pictures screen table', () => {
  it('names the screens of the planner note, each with the state it needs', async () => {
    const { SCREENS } = await load();
    const names = SCREENS.map((s) => s.name);
    expect(names).toEqual([
      'waiting_room',
      'lobby',
      'player_round',
      'host_running',
      'phone_standings',
      'spectator_round',
      'between_rounds',
      'cut_card',
      'result_player',
      'result_watcher',
      'result_host',
    ]);
    expect(new Set(names).size).toBe(names.length);
    // The phone's standings exist in the phone window only.
    expect(SCREENS.find((s) => s.name === 'phone_standings')?.only).toBe('c');
  });
});
