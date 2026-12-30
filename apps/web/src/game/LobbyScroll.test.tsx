// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/LobbyScroll.test.tsx
 * @module web/game
 * @brief  The lobby's box: boxed and named on a desktop, plain on a phone.
 *
 * Responsibility: the box is a tab stop with a name (the kit's stop, here a stand-in that marks the
 *                 box); unboxed, the children stand as they are.
 * Depends on:     vitest, @testing-library/react, ./LobbyScroll
 * Used by:        the web unit tests
 * Spec:           docs/concepts/arena-look.md "The scroll rule of 2026-12-10"
 */
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { LobbyScroll } from './LobbyScroll.js';

// The kit's ScrollBox owns the hooks of the box (the scroll box and the least rows); a
// stand-in shows what it is given. The box mounts when the desktop view is known, after the first
// render: hooks of the lobby that ran before it held no box and never watched it (owner answer of
// 2026-12-15: half-cut cards and no sign).
vi.mock('@seasonal/kit/react', () => ({
  ScrollBox: ({
    leastRows,
    boxRef,
    children,
    ...rest
  }: {
    readonly leastRows?: number;
    readonly boxRef?: (el: HTMLElement | null) => void;
    readonly children?: ReactNode;
  }) => (
    <div {...rest} ref={boxRef} data-kit-box="true" data-least-rows={leastRows}>
      {children}
    </div>
  ),
  useScrollTabStop: () => (el: HTMLElement | null) => {
    el?.setAttribute('tabindex', '0');
    el?.setAttribute('data-sk-scroll-stop', '');
  },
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
    expect(box.getAttribute('data-least-rows')).toBe('2');
  });
});
