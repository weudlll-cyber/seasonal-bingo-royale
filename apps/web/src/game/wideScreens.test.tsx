// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/wideScreens.test.tsx
 * @module web/game
 * @brief  The match screens on a wide page (owner decisions of 2026-11-28).
 *
 * Responsibility: between rounds the head row names the wait and offers the match's settings behind a
 *                 link, the rules line and the event lines are gone, the cut's strip has no
 *                 button, the recap's head reads "Title · lead" with the steps beside it, the
 *                 log opens over the screen and closes again, and the host's console keeps
 *                 "Start next round" in a column of its own, and fits again when the recap arrives.
 * Depends on:     @testing-library/react, @sbr/contracts (types), ../host/HostConsole,
 *                 ./MatchScreen, ../test/*
 * Spec:           docs/spec/01-game-design.md §13; docs/concepts/fit-audit.md §12
 */
import type { RoundRecap } from '@sbr/contracts';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HostConsole } from '../host/HostConsole.js';
import { matchSummary, serveMatch, show } from '../test/matchFixture.js';
import { royaleFixture } from '../test/quickTestFixture.js';
import { MatchScreen } from './MatchScreen.js';

vi.mock('./socket.js', () => ({
  gameSocket: () => ({ on: () => undefined, off: () => undefined, connected: false }),
  intent: () => Promise.resolve({ ok: true }),
  resetSocket: () => undefined,
}));

// What each render told the kit's fit (its signature), the fit itself left as it is.
const fitted = vi.hoisted(() => [] as string[]);
vi.mock('@seasonal/kit/react', async (original) => {
  const kit = await original<typeof import('@seasonal/kit/react')>();
  return {
    ...kit,
    useFitScale: (...args: Parameters<typeof kit.useFitScale>) => {
      fitted.push(args[1]);
      return kit.useFitScale(...args);
    },
  };
});

const RECAP: RoundRecap = {
  roundIndex: 0,
  cut: { outCount: 3, out: ['p1', 'p2', 'p3'], saved: [] },
  facts: { numbersDrawn: 12, playersLeft: 11 },
};

// A desktop window, the kit's desktop view (useDockView, K155 of 2026-12-08); reduced motion
// does not match.
beforeEach(() => {
  vi.stubGlobal('innerWidth', 1280);
  vi.stubGlobal('innerHeight', 800);
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function servePause(recaps: readonly RoundRecap[] = [RECAP]): void {
  const view = royaleFixture();
  serveMatch(matchSummary({ status: 'running', youHost: true, waitingForHost: true }), {
    ...view,
    events: view.events.slice(0, 11),
    recaps: [...recaps],
  });
}

describe('a wide page between rounds', () => {
  it('names the wait in the head row and keeps the settings behind a link', async () => {
    servePause();
    await show(<MatchScreen code="MATCH1" />);
    const head = screen.getByTestId('arena').querySelector('.match-head');
    expect(head?.textContent).toContain('Waiting for the host to start round 2');
    expect(screen.getByText('Match settings')).toBeTruthy();
    expect(screen.getByTestId('arena').querySelector('.arena-rules')).toBeNull();
    expect(screen.queryByTestId('recent-events')).toBeNull();
    expect(screen.queryByTestId('current-ball')).toBeNull();
  });

  it('heads the recap with the card alone, its lead in the card; one card has no steps', async () => {
    servePause();
    await show(<MatchScreen code="MATCH1" />);
    const recap = screen.getByTestId('interlude');
    // The head is one short line whatever the card (the longest title beside the buttons wrapped in
    // the narrow column, owner decision of 2026-12-10); the lead stands in the card itself.
    expect(recap.querySelector('h3')?.textContent).toBe('The cut');
    expect(
      within(within(recap).getByTestId('interlude-card-cut')).getByText('3 players are out'),
    ).toBeTruthy();
    expect(within(recap).queryByTestId('interlude-prev')).toBeNull();
  });

  it('opens the whole match log over the screen and closes it again', async () => {
    servePause();
    await show(<MatchScreen code="MATCH1" />);
    fireEvent.click(screen.getByRole('button', { name: /Whole match log/ }));
    const sheet = screen.getByRole('dialog', { name: 'Whole match log' });
    // In the body, so no layout box of the page can shrink it; focus moved into it.
    expect(sheet.parentElement).toBe(document.body);
    expect(sheet.contains(document.activeElement)).toBe(true);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    // Escape closes it too, and the focus goes back to the link.
    const link = screen.getByRole('button', { name: /Whole match log/ });
    fireEvent.click(link);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(link);
  });

  it("keeps the host's Start next round in a column apart from the recap", async () => {
    servePause();
    await show(<HostConsole code="MATCH1" />);
    const start = screen.getByTestId('host-next-round').closest('.wide-col');
    expect(start).not.toBeNull();
    expect(start?.contains(screen.getByTestId('interlude'))).toBe(false);
  });

  it('does not tell the host that the host is awaited', async () => {
    servePause();
    await show(<HostConsole code="MATCH1" />);
    expect(screen.getByTestId('host-next-round')).toBeTruthy();
    expect(screen.queryByTestId('waiting-for-host')).toBeNull();
  });
});

// The final list scrolls, so the fit sees its floor (./wideFloors.css) only where its column is a
// fixed part: without the mark the host's result grew to the ceiling and kept 2 places in sight
// (docked at 1280x630, 2026-12-15).
describe('what the fit of a wide page counts', () => {
  // The fit measures from the first fixed part: with only the columns marked, the head's 56 px were
  // not counted, and a column that much too high was cut with "More below" (docked, 2026-12-15).
  it('counts the head in the fit, for the player and the host', async () => {
    for (const page of [<MatchScreen code="MATCH1" />, <HostConsole code="MATCH1" />]) {
      servePause();
      await show(page);
      expect(document.querySelector('.match-head')?.hasAttribute('data-sk-fit-fixed')).toBe(true);
      cleanup();
    }
  });

  it("counts the final list's column in the fit, for the player and the host", async () => {
    for (const page of [<MatchScreen code="MATCH1" />, <HostConsole code="MATCH1" />]) {
      serveMatch(matchSummary({ status: 'finished', youHost: true }), royaleFixture());
      await show(page);
      const list = screen.getByRole('region', { name: 'Final placement' });
      expect(list.closest('.wide-col')?.hasAttribute('data-sk-fit-fixed')).toBe(true);
      cleanup();
    }
  });
});

// The host's console has no own card: the final list stands alone on the left, the rules line and the
// buttons on the right (owner answer of 2026-12-15, ./resultSide.test.tsx for the same rule).
describe("the host console's result", () => {
  it('keeps the rules line and the buttons beside the list, not under it', async () => {
    serveMatch(matchSummary({ status: 'finished', youHost: true }), royaleFixture());
    await show(<HostConsole code="MATCH1" />);
    const list = screen.getByTestId('result').closest('.wide-col');
    for (const id of ['final-rule', 'end-actions']) {
      const side = screen.getByTestId(id).closest('.wide-col');
      expect(side).not.toBe(list);
      expect(side?.classList.contains('wide-left')).toBe(false);
    }
  });
});

// The wait for the next round can stand before the recap has arrived: the console fits again when
// it does, or it keeps the scale of an empty column (played match of 2026-12-14: the standings ran
// past the window).
describe('the host console between rounds', () => {
  it('fits again when the recap arrives', async () => {
    servePause([]);
    await show(<HostConsole code="MATCH1" />);
    const without = fitted.at(-1);
    cleanup();
    servePause();
    await show(<HostConsole code="MATCH1" />);
    expect(screen.getByTestId('interlude')).toBeTruthy();
    expect(fitted.at(-1)).not.toBe(without);
  });
});
