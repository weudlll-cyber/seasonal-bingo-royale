/**
 * @file   apps/web/src/quicktest/Simulation.tsx
 * @module web/quicktest
 * @brief  "Check a game by seed" on the test page: the seed simulation, replayed in this browser (WP-08).
 *
 * Responsibility: titled "Seed check (simulation)", a computed replay, not a live game; laid out
 *                 apart from the player screen: settings left, replay right on the kit's desktop
 *                 view (stacked on a phone; ./quicktest.css). The start form until the first run, then one line
 *                 with "Change settings" and only the live draw control (`auto` or `host` "Draw
 *                 next", switchable, D8), never two at once. Plays back one draw at a time at the
 *                 pace and landing of a live match (../useDrawTicker, ../drawControl, 2026-12-08)
 *                 through ../components/Playback, remounted for every run so no
 *                 per-run state carries over (fresh-state rule).
 * Depends on:     react, ../api, ../components/*, ../drawControl, ../game/liveTypes (types),
 *                 ../game/labels, ../playback, ../types, ../useDrawTicker, ./quicktest.css
 * Used by:        ../App
 * Spec:           docs/spec/15-implementation-plan.md WP-08; docs/spec/01-game-design.md §3, §5, §13
 */
import { useMemo, useState, type ReactElement } from 'react';

import { startQuickTest, type StartQuickTestInput } from '../api.js';
import { DrawControls } from '../components/DrawControls.js';
import { Playback } from '../components/Playback.js';
import { StartForm } from '../components/StartForm.js';
import { autoIntervalMs, INITIAL_CONTROL, type DrawControl } from '../drawControl.js';
import type { RoundPause } from '../game/liveTypes.js';
import { gameTypeName } from '../game/labels.js';
import { playbackAt } from '../playback.js';
import type { QuickTestResult } from '../types.js';
import { useDrawTicker } from '../useDrawTicker.js';
import './quicktest.css';

export function Simulation(): ReactElement {
  const { result, error, busy, control, setControl, ran, formOpen, setFormOpen, runId, run } =
    useSimulationRun();
  const { step, drawNext } = useDrawTicker(result, control);
  const view = useMemo(() => (result === null ? null : playbackAt(result, step)), [result, step]);
  return (
    <section className="sbr-stack test-section" data-testid="simulation">
      <header className="sbr-stack test-intro">
        <h1>Seed check (simulation)</h1>
        <p>
          A computed replay of one seed, played back in this browser: not a live game, with no
          waiting room and no other people. Use it to reproduce a game or check its scoring.
        </p>
      </header>
      <div className="seed-grid">
        {/* Settings on the left (on a phone above): the form until a run, then its folded
            line and the one live draw control. */}
        <div className="sk-panel sk-panel--bare sbr-stack seed-settings">
          <div hidden={!formOpen}>
            <StartForm onStart={run} busy={busy} />
          </div>
          {error !== null ? <p className="lobby-error">Error: {error}</p> : null}
          {ran !== null ? <RunLine ran={ran} formOpen={formOpen} onToggle={setFormOpen} /> : null}
          {/* One draw control at a time: the form's while it is open, else the live one. */}
          {formOpen || result === null || view === null ? null : (
            <DrawControls
              control={control}
              // The run's own interval in the server's range, as a live match draws it.
              effectiveSec={autoIntervalMs(control, result) / 1000}
              canDraw={!view.finished}
              onChange={setControl}
              onDrawNext={drawNext}
            />
          )}
        </div>
        <div className="seed-replay">
          {result === null || view === null ? (
            <p className="sbr-muted">Nothing yet. Fill in the settings and press Run simulation.</p>
          ) : (
            <Playback key={runId} result={result} view={view} pause={pauseOf(control, result)} />
          )}
        </div>
      </div>
    </section>
  );
}

// The run on screen and its settings: a new run starts with the form's draw control, not
// skipped, and folds the form.
function useSimulationRun() {
  const [result, setResult] = useState<QuickTestResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [control, setControl] = useState<DrawControl>(INITIAL_CONTROL);
  // The settings of the run on screen, for the folded line; the form stays mounted (hidden)
  // so "Change settings" reopens it with the same values.
  const [ran, setRan] = useState<StartQuickTestInput | null>(null);
  const [formOpen, setFormOpen] = useState(true);
  // Identity of the run on screen. It keys the whole match view, so every component
  // with per-run state (owner cards, cut screen, …) mounts fresh for each new run,
  // even with the same seed and settings.
  const [runId, setRunId] = useState(0);
  const run = (input: StartQuickTestInput, draw: DrawControl): void => {
    setBusy(true);
    setError(null);
    setControl({ ...draw, skipped: false });
    startQuickTest(input)
      .then((r) => {
        setResult(r);
        setRan(input);
        setFormOpen(false);
        setRunId((n) => n + 1);
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Unknown error');
      })
      .finally(() => {
        setBusy(false);
      });
  };
  return { result, error, busy, control, setControl, ran, formOpen, setFormOpen, runId, run };
}

// The run on screen in one line, and the switch between its settings and the live control.
function RunLine({
  ran,
  formOpen,
  onToggle,
}: {
  readonly ran: StartQuickTestInput;
  readonly formOpen: boolean;
  readonly onToggle: (open: boolean) => void;
}): ReactElement {
  return (
    <p className="sbr-row sim-run-line" data-testid="simulation-summary">
      <span>
        Running: <strong>{gameTypeName(ran.gameType)}</strong> · seed{' '}
        <strong>{ran.seedText}</strong>
      </span>
      <button
        type="button"
        className="sk-btn"
        data-testid="simulation-change"
        onClick={() => {
          onToggle(!formOpen);
        }}
      >
        {formOpen ? 'Back to the run' : 'Change settings'}
      </button>
    </p>
  );
}

// The pause after a royale round, for the round recap (D20): one draw interval with timed
// draws, until Draw next with host draws.
function pauseOf(control: DrawControl, result: QuickTestResult): RoundPause {
  return control.mode === 'host'
    ? { kind: 'host' }
    : { kind: 'wait', ms: autoIntervalMs(control, result) };
}
