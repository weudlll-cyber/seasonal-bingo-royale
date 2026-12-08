// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/endActions.test.tsx
 * @module web/game
 * @brief  The buttons after a match: one row while it holds them all, else all stacked.
 *
 * Responsibility: with the box's and the buttons' widths given (jsdom lays nothing out), the
 *                 three buttons of a result with a live call ("Back to the lobby", "Join the
 *                 call", "Verify this match") stand in one row when their widths and gaps fit
 *                 the box, and are stacked as a whole (`is-stacked`) when they do not, so none
 *                 stands alone on a second line (picture review of 2026-12-08).
 * Depends on:     @testing-library/react, ./EndActions, ../shell/sharedCall
 * Spec:           docs/spec/01-game-design.md §13
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SharedCallContext } from '../shell/sharedCall.js';
import { EndActions } from './EndActions.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// The widths the browser measured at 1280x720 (picture review): a 446 px column, the buttons'
// own widths with 0.75 rem padding, and the 8 px gap.
const BUTTONS = 161 + 117 + 154;

// Lays the box out `box` px wide and each button at its share of `buttons` px.
function layOut(box: number, buttons: number): void {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const share = this.tagName === 'NAV' ? box : buttons / 3;
    return DOMRect.fromRect({ width: share, height: 44 });
  });
  vi.spyOn(window, 'getComputedStyle').mockReturnValue({
    columnGap: '8px',
  } as CSSStyleDeclaration);
}

function renderWithCall(): HTMLElement {
  render(
    <SharedCallContext.Provider value={7}>
      <EndActions host={false} code="ABC123" call />
    </SharedCallContext.Provider>,
  );
  return screen.getByTestId('end-actions');
}

describe('the buttons after a match', () => {
  it('stand in one row when the box holds all three with their gaps', () => {
    layOut(BUTTONS + 16, BUTTONS);
    const nav = renderWithCall();
    expect(nav.textContent).toBe('Back to the lobbyJoin the callVerify this match');
    expect(nav.className).toBe('end-actions');
  });

  it('stack as a whole when one more pixel would be needed, never two and one', () => {
    layOut(BUTTONS + 15, BUTTONS);
    expect(renderWithCall().className).toBe('end-actions is-stacked');
  });
});
