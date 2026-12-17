// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/LobbyScroll.test.tsx
 * @module web/game
 * @brief  The lobby's box: boxed and named on a desktop, plain on a phone.
 *
 * Responsibility: the box is a tab stop with a name; unboxed, the children stand as they are.
 * Depends on:     vitest, @testing-library/react, ./LobbyScroll
 * Used by:        the web unit tests
 * Spec:           docs/concepts/arena-look.md "The lists of 2026-12-11"
 */
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LobbyScroll } from './LobbyScroll.js';

// The kit's ScrollBox owns the hooks of the box (the "More below" sign and the whole rows); a
// stand-in shows what it is given. The box mounts when the desktop view is known, after the first
// render: hooks of the lobby that ran before it held no box and never watched it (owner answer of
// 2026-12-15: half-cut cards and no sign).
vi.mock('@seasonal/kit/react', () => ({
  ScrollBox: ({
    wholeRows,
    leastRows,
    children,
    ...rest
  }: {
    readonly wholeRows?: boolean;
    readonly leastRows?: number;
    readonly children?: ReactNode;
  }) => (
    <div
      {...rest}
      data-kit-box="true"
      data-whole-rows={String(wholeRows)}
      data-least-rows={leastRows}
    >
      {children}
    </div>
  ),
}));

describe('LobbyScroll', () => {
  afterEach(cleanup);

  it('boxes its children as a named tab stop on a desktop', () => {
    render(
      <LobbyScroll boxed>
        <p>card</p>
      </LobbyScroll>,
    );
    const box = screen.getByTestId('lobby-scroll');
    expect(box.getAttribute('aria-label')).toBe('Matches');
    expect(box.getAttribute('tabindex')).toBe('0');
    expect(box.textContent).toBe('card');
  });

  it('leaves its children unboxed on a phone', () => {
    render(
      <LobbyScroll boxed={false}>
        <p>card</p>
      </LobbyScroll>,
    );
    expect(screen.queryByTestId('lobby-scroll')).toBeNull();
    expect(screen.getByText('card')).toBeTruthy();
  });

  it('is the kit ScrollBox with whole rows and two matches at least, also when the desktop view comes late', () => {
    const { rerender } = render(
      <LobbyScroll boxed={false}>
        <p>card</p>
      </LobbyScroll>,
    );
    expect(screen.queryByTestId('lobby-scroll')).toBeNull();
    rerender(
      <LobbyScroll boxed>
        <p>card</p>
      </LobbyScroll>,
    );
    const box = screen.getByTestId('lobby-scroll');
    expect(box.getAttribute('data-kit-box')).toBe('true');
    expect(box.getAttribute('data-whole-rows')).toBe('true');
    expect(box.getAttribute('data-least-rows')).toBe('2');
  });
});
