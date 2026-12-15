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
import { afterEach, describe, expect, it } from 'vitest';

import { LobbyScroll } from './LobbyScroll.js';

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
});
