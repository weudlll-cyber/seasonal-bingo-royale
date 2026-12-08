// @vitest-environment jsdom
/**
 * @file   apps/web/src/components/markingLabels.test.tsx
 * @module web
 * @brief  Labels that cannot be confused, and the missed-number choice (01 §5, §6, D9).
 *
 * Responsibility: the start form and the live controls name marking, missed numbers and
 *                 draws in words that never use "auto" alone; the form sends the chosen
 *                 missed-number rule and timed-draw gap; when the owner taps, the card
 *                 shows the speed bonus apart from the points with the Test a match note,
 *                 the limitation is stated, a missed number follows the chosen rule and
 *                 the seasons counter comes from the server, not from local taps.
 * Depends on:     @testing-library/react, ./StartForm, ./DrawControls, ../quicktest/Simulation,
 *                 ../test/quickTestFixture, ../drawControl, ../api, ../types
 * Spec:           docs/spec/01-game-design.md §5, §6; docs/spec/11-admin-panel.md §3.2
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Simulation } from '../quicktest/Simulation.js';
import type { StartQuickTestInput } from '../api.js';
import { INITIAL_CONTROL, type DrawControl } from '../drawControl.js';
import { renderInSession, serveWithLimits, showWithLimits } from '../test/matchFixture.js';
import { royaleFixture } from '../test/quickTestFixture.js';
import type { MissedNumbers } from '../types.js';
import { DrawControls } from './DrawControls.js';
import { StartForm } from './StartForm.js';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const optionTexts = (testId: string): string[] =>
  [...screen.getByTestId(testId).querySelectorAll('option')].map((o) => o.textContent);

// The form inside the session that sends the server's limits (the ruleset interval it names).
async function renderForm() {
  const onStart = vi.fn<(input: StartQuickTestInput, draw: DrawControl) => void>();
  await showWithLimits(<StartForm onStart={onStart} busy={false} />);
  return onStart;
}

describe('start form labels', () => {
  it('names marking, missed numbers and draws without the word auto', async () => {
    await renderForm();
    const container = document.body;
    expect(optionTexts('marking-mode')).toEqual(['I tap the numbers', 'Mark for me']);
    expect(optionTexts('missed-numbers')).toEqual([
      'Mark for me after 3 seconds',
      'Leave open (tap later, no bonus)',
    ]);
    expect(optionTexts('start-draw-mode')).toEqual([
      'Timed (every 5.5 seconds)',
      'Host presses Draw next',
    ]);
    expect(container.textContent).toContain('Missed numbers');
    expect(container.textContent).not.toMatch(/\bauto\b/i);
  });

  it('names the chosen seconds and hides missed numbers when marking for the owner', async () => {
    await renderForm();
    fireEvent.change(screen.getByTestId('missed-delay'), { target: { value: '5' } });
    fireEvent.change(screen.getByTestId('start-draw-interval'), { target: { value: '8' } });
    expect(optionTexts('missed-numbers')[0]).toBe('Mark for me after 5 seconds');
    expect(optionTexts('start-draw-mode')[0]).toBe('Timed (every 8 seconds)');
    fireEvent.change(screen.getByTestId('marking-mode'), { target: { value: 'auto' } });
    expect(screen.queryByTestId('missed-numbers')).toBeNull();
  });

  it('sends the missed-number rule and the timed-draw gap', async () => {
    const onStart = await renderForm();
    fireEvent.change(screen.getByTestId('missed-delay'), { target: { value: '5' } });
    fireEvent.change(screen.getByTestId('start-draw-interval'), { target: { value: '8' } });
    fireEvent.click(screen.getByTestId('start-run'));
    expect(onStart.mock.calls[0]?.[0]).toMatchObject({
      markingMode: 'manual',
      missedNumbers: { kind: 'autoMarkAfter', delayMs: 5000 },
      drawIntervalMs: 8000,
    });
    fireEvent.change(screen.getByTestId('missed-numbers'), { target: { value: 'noAutoMark' } });
    fireEvent.change(screen.getByTestId('start-draw-mode'), { target: { value: 'host' } });
    fireEvent.click(screen.getByTestId('start-run'));
    const second = onStart.mock.calls[1]?.[0];
    expect(second?.missedNumbers).toEqual({ kind: 'noAutoMark' });
    expect(second).not.toHaveProperty('drawIntervalMs');
  });
});

describe('live draw controls', () => {
  it('reads Timed draws and Host draws, never auto', () => {
    const { container } = render(
      <DrawControls
        control={INITIAL_CONTROL}
        effectiveSec={5}
        canDraw
        onChange={vi.fn()}
        onDrawNext={vi.fn()}
      />,
    );
    expect(screen.getByTestId('draw-mode-timed').textContent).toBe('✓ Timed draws');
    expect(screen.getByTestId('draw-mode-host').textContent).toBe('Host draws');
    expect(container.textContent).not.toMatch(/\bauto\b/i);
  });
});

// The page with a mocked server result, host draws so time passes without new draws.
async function startHostRun(missed: MissedNumbers): Promise<void> {
  vi.useFakeTimers();
  const result = royaleFixture('manual', missed);
  serveWithLimits(() => result);
  await renderInSession(<Simulation />);
  fireEvent.change(screen.getByTestId('start-draw-mode'), { target: { value: 'host' } });
  fireEvent.click(screen.getByTestId('start-run'));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
  fireEvent.click(screen.getByTestId('draw-next')); // draw 1: number 1 at cell 0 (spring)
}

const wait = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const cell0 = () => screen.getByTestId('owner-cell-0').getAttribute('data-marked');

describe('the owner taps (Test a match)', () => {
  it('states the limitation and shows the speed bonus apart from the points', async () => {
    await startHostRun({ kind: 'autoMarkAfter', delayMs: 5000 });
    expect(screen.getByTestId('quicktest-limitation').textContent).toContain(
      'computed on the server before playback',
    );
    expect(screen.getByTestId('owner-bonus').textContent).toBe(
      '+0 speed bonus (not counted in Test a match cuts)',
    );
  });

  it('marks a missed number after the chosen 5 s, not after 3 s', async () => {
    await startHostRun({ kind: 'autoMarkAfter', delayMs: 5000 });
    await wait(4_900);
    expect(cell0()).toBe('false');
    await wait(100);
    expect(cell0()).toBe('true');
  });

  it('still marks when the timer fires a moment before the clock reaches the due time', async () => {
    await startHostRun({ kind: 'autoMarkAfter', delayMs: 5000 });
    // The wall clock lags the timer by 20 ms (as Firefox's rounded Date.now can).
    const timerClock = Date.now.bind(Date);
    vi.spyOn(Date, 'now').mockImplementation(() => timerClock() - 20);
    await wait(5_000);
    await wait(100);
    expect(cell0()).toBe('true');
  });

  it('leaves a missed number open and lets a later tap mark it without bonus', async () => {
    await startHostRun({ kind: 'noAutoMark' });
    await wait(30_000);
    expect(cell0()).toBe('false');
    // The seasons counter comes from the server (which counts the owner's cards as marked
    // after the delay), never from local taps: spring counts although cell 0 is open.
    expect(screen.getByTestId('seasons-collected').dataset['count']).toBe('1');
    fireEvent.click(screen.getByTestId('owner-cell-0'));
    expect(cell0()).toBe('true');
    expect(screen.getByTestId('owner-feedback').textContent).toBe('Marked late · no speed bonus');
    expect(screen.getByTestId('seasons-collected').dataset['count']).toBe('1');
  });
});
