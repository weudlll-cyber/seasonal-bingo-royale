/**
 * @file   apps/web/src/host/StartMatchBody.tsx
 * @module web/host
 * @brief  What "Start a match" draws, from the data it is given: the drawing half of ./StartMatch.
 *
 * Responsibility: the Organizer's open and running matches (./YourMatches); then the three steps: 1 game
 *                 type, 2 preset, 3 this match (./StartSteps, ./ThisMatchFields), the summary line and
 *                 "Open the lobby". A refusal shows as a sentence under the steps. Everything else of
 *                 the preset (points, seasons, cuts, jackpot) is not shown (admin-area §3). It loads and
 *                 posts nothing: ./StartMatch gives it the presets, the chosen one with this match's
 *                 values, the matches and the handlers; the screen bench draws it from a recording
 *                 (../bench/mounts) and it offers the screen it shows to the recorder (../bench/shown).
 * Depends on:     @seasonal/kit/react, react, ../bench/shown, ../game/useLiveMatch (types), ../types,
 *                 ./startForm, ./StartSteps, ./ThisMatchFields, ./YourMatches, ../game/game.css, ./host.css
 * Used by:        ./StartMatch, ../bench/mounts
 * Spec:           docs/concepts/admin-area.md §3, §8 (g), (h), §9 piece 4; 05 §2.3
 */
import { ActionMessage } from '@seasonal/kit/react';
import type { ReactElement, SyntheticEvent } from 'react';

import { useShownScreen } from '../bench/shown.js';
import type { MatchSummary } from '../game/useLiveMatch.js';
import '../game/game.css';
import './host.css';
import type { GameType } from '../types.js';
import { summaryLine, type StartPreset, type StartValues } from './startForm.js';
import { GameTypeStep, PresetStep } from './StartSteps.js';
import { ThisMatchFields } from './ThisMatchFields.js';
import { YourMatches } from './YourMatches.js';

// The preset the Organizer chose and this match's values for it.
export interface Chosen {
  readonly preset: StartPreset;
  readonly values: StartValues;
}

export interface StartMatchBodyProps {
  // The published presets, and the chosen one (both null until the answer is in).
  readonly presets: readonly StartPreset[] | null;
  readonly chosen: Chosen | null;
  // A refusal as a sentence.
  readonly error: string | null;
  // The Organizer's matches that are open or running.
  readonly yours: readonly MatchSummary[];
  readonly onType: (g: GameType) => void;
  readonly onPreset: (id: string) => void;
  readonly onSet: <K extends keyof StartValues>(key: K, value: StartValues[K]) => void;
  readonly onSubmit: (event: SyntheticEvent) => void;
}

export function StartMatchBody(props: StartMatchBodyProps): ReactElement {
  const { presets, chosen, error, yours, onType, onPreset, onSet, onSubmit } = props;
  useShownScreen('start', { presets, chosen, error, yours }, []);
  const type = chosen?.preset.gameType ?? 'royale';
  return (
    <div className="create-page">
      <YourMatches matches={yours} />
      <form className="create-form" onSubmit={onSubmit} data-testid="create-match">
        <h1>Start a match</h1>
        <p className="sbr-muted">
          Three choices, then open the lobby. Everything else comes from the preset.
        </p>
        {presets === null || chosen === null ? null : (
          <>
            <GameTypeStep value={type} presets={presets} onChange={onType} />
            <PresetStep
              presets={presets.filter((p) => p.gameType === type)}
              value={chosen.preset.id}
              onChange={onPreset}
            />
            <ThisMatchFields preset={chosen.preset} values={chosen.values} set={onSet} />
          </>
        )}
        <SubmitBar chosen={chosen} error={error} />
      </form>
    </div>
  );
}

// Under the steps: the summary, a refusal, Open the lobby.
function SubmitBar(props: {
  readonly chosen: Chosen | null;
  readonly error: string | null;
}): ReactElement {
  const { chosen, error } = props;
  return (
    <div className="start-submit">
      {chosen === null ? null : (
        <p className="start-summary" data-testid="start-summary">
          {summaryLine(chosen.values, chosen.preset)}
        </p>
      )}
      {error === null ? null : <ActionMessage tone="error">{error}</ActionMessage>}
      <button
        type="submit"
        className="sk-btn sk-btn--primary sk-btn--big"
        disabled={chosen === null}
        data-testid="create-submit"
      >
        Open the lobby
      </button>
    </div>
  );
}
