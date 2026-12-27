// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/leastRows.test.tsx
 * @brief  Every row floor of Bingo's lists is the kit's least rows (kit v0.65.0, K193).
 *
 * Responsibility: the players of an open match, the prizes of a result and the standings ask the kit
 *                 for their least rows; the stylesheets set no row floor of their own.
 * Depends on:     vitest, @testing-library/react, ../components/*, ../test/quickTestFixture
 * Spec:           docs/concepts/arena-look.md "Where a part stops shrinking or growing"
 */
import { readFileSync } from 'node:fs';

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PrizeList } from '../components/Playback.js';
import { PlayerPills } from '../components/PlayerPills.js';
import { Standings } from '../components/Standings.js';
import { playbackAt } from '../playback.js';
import { royaleFixture } from '../test/quickTestFixture.js';

const asked = vi.hoisted(() => [] as (number | undefined)[]);

// The lists ask in two ways: the standings' panel calls useLeastRows, the players and the prizes
// give their ScrollBox `leastRows`. Both are recorded; the box itself is the kit's.
vi.mock('@seasonal/kit/react', async (original) => {
  const kit = await original<typeof import('@seasonal/kit/react')>();
  return {
    ...kit,
    useLeastRows: (rows: number | undefined) => {
      asked.push(rows);
      return () => undefined;
    },
    ScrollBox: (props: Parameters<typeof kit.ScrollBox>[0]) => {
      asked.push(props.leastRows);
      return kit.ScrollBox(props);
    },
  };
});
vi.mock('./socket.js', () => ({ intent: () => Promise.resolve({ ok: true }) }));

const css = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');

afterEach(() => {
  cleanup();
  asked.length = 0;
});

describe('the lists keep their least rows by the kit', () => {
  it("asks for one row of an open match's players", () => {
    render(
      <PlayerPills testId="waiting-players">
        <li>bot-01</li>
      </PlayerPills>,
    );
    expect(asked).toContain(1);
  });

  it('asks for the prizes a place says, and for none where it says none', () => {
    const result = { ...royaleFixture(), gameType: 'classic' as const, tickedPrizes: ['rows-1'] };
    render(<PrizeList result={result} view={playbackAt(result, 11)} least={3} />);
    expect(asked).toContain(3);
    cleanup();
    asked.length = 0;
    render(<PrizeList result={result} view={playbackAt(result, 11)} />);
    expect(asked).toEqual([undefined]);
  });

  it('asks for 3 rows of the standings', () => {
    const result = royaleFixture();
    render(<Standings result={result} view={playbackAt(result, 11)} />);
    expect(asked).toContain(3);
  });

  it('sets no row floor in a stylesheet', () => {
    const floors = css('./wideFloors.css');
    expect(floors).not.toContain('--prize-rows');
    expect(floors).not.toContain(':nth-of-type(7)');
    expect(css('../components/playerPills.css')).not.toContain('min-height: calc(1.9rem');
  });
});
