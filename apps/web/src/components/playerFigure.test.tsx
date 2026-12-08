// @vitest-environment jsdom
/**
 * @file   apps/web/src/components/playerFigure.test.tsx
 * @module web
 * @brief  The player figure (kit K153) stands before a name, decorative, laughing for the winner.
 *
 * Responsibility: a ranked row whose player has a code shows the kit's bust before the name,
 *                 hidden from screen readers (the name beside it is read); the winner's bust
 *                 differs (the laugh); a name without a code shows no figure; a row that carries
 *                 its own code (league) needs no provider; the full figure beside a name.
 * Depends on:     @seasonal/kit (figureCode, randomFigure), @testing-library/react,
 *                 ./PlayerFigure, ./RankRow
 * Spec:           kit docs/HANDBOOK.md "The player figure"; docs/concepts/arena-look.md
 */
import { figureCode, randomFigure } from '@seasonal/kit';
import { cleanup, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { FiguresProvider, PlayerBust, PlayerFull } from './PlayerFigure.js';
import { RankRow } from './RankRow.js';

afterEach(cleanup);

const code = figureCode(randomFigure('member-7'));
const players = [{ accountId: 'Ada', figure: code }, { accountId: 'Bob' }];

function row(name: string, medal?: number): ReactElement {
  return (
    <FiguresProvider players={players}>
      <ul>
        <RankRow
          rank={1}
          name={name}
          note="10 pts"
          seasons={null}
          own={false}
          out={false}
          attrs={{}}
          medal={medal}
        />
      </ul>
    </FiguresProvider>
  );
}

describe('the player figure', () => {
  it('stands before the name as a decorative bust', () => {
    const { container } = render(row('Ada'));
    const img = container.querySelector('img.player-bust');
    expect(img).not.toBeNull();
    expect(img?.getAttribute('alt')).toBe('');
    expect(img?.nextElementSibling?.textContent).toBe('Ada');
  });

  it("laughs in the winner's row", () => {
    const plain = render(row('Ada')).container.querySelector('img')?.getAttribute('src');
    cleanup();
    const happy = render(row('Ada', 1)).container.querySelector('img')?.getAttribute('src');
    expect(happy).toBeDefined();
    expect(happy).not.toBe(plain);
  });

  it('shows nothing for a name without a code', () => {
    const { container } = render(row('Bob'));
    expect(container.querySelector('img')).toBeNull();
  });

  it("uses a row's own code without a provider (league rows)", () => {
    const { container } = render(<PlayerBust name="Ada" code={code} />);
    expect(container.querySelector('img.player-bust')).not.toBeNull();
  });

  it('draws the full figure beside a name', () => {
    const { container } = render(
      <FiguresProvider players={players}>
        <PlayerFull name="Ada" size="2em" />
      </FiguresProvider>,
    );
    expect(container.querySelector('img.player-full')?.getAttribute('alt')).toBe('');
  });
});
