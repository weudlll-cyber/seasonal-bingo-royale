/**
 * @file   apps/web/src/host/StartMatch.tsx
 * @module web/host
 * @brief  "Start a match": the Organizer's three steps on one page, then Open the lobby.
 *
 * Responsibility: the loading half: the Organizer's open and running matches (the lobby's list,
 *                 `manageable`), the published presets (GET /presets), the chosen one (the first
 *                 preselected) with this match's values (reset to the preset's values when the preset
 *                 changes) and a refusal as a sentence; "Open the lobby" posts the match
 *                 (./startForm) and opens its console. The server decides the rules and refuses what
 *                 the preset does not allow; the page shows its refusal. What is drawn from them (the
 *                 three steps, the summary line, the button) is ./StartMatchBody, which the screen
 *                 bench also draws from a recording. In place of the host form with seconds and prizes.
 * Depends on:     react, ../game/labels, ../game/Lobby, ../game/LobbyBody, ../shell/http, ../shell/router,
 *                 ./StartMatchBody, ./startForm, ./TimingFields
 * Used by:        ../shell/AppShell
 * Spec:           docs/concepts/admin-area.md §3, §8 (g), (h), §9 piece 4; 05 §2.3
 */
import { useEffect, useState, type ReactElement, type SyntheticEvent } from 'react';

import { problemText } from '../game/labels.js';
import { useMatchList } from '../game/Lobby.js';
import { manageable } from '../game/LobbyBody.js';
import { api, ApiError } from '../shell/http.js';
import { navigate } from '../shell/router.js';
import type { GameType } from '../types.js';
import { initialValues, startBody, type StartPreset, type StartValues } from './startForm.js';
import { StartMatchBody, type Chosen } from './StartMatchBody.js';
import { startTimeProblem } from './TimingFields.js';

const choose = (p: StartPreset): Chosen => ({ preset: p, values: initialValues(p, new Date()) });

// The published presets, the chosen one with this match's values, and a refusal as a sentence.
function useStart() {
  const [presets, setPresets] = useState<readonly StartPreset[] | null>(null);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<{ presets: StartPreset[] }>('/presets')
      .then((r) => {
        setPresets(r.presets);
        const first = r.presets.find((p) => p.gameType === 'royale') ?? r.presets[0];
        // A second answer (strict mode runs the effect twice) keeps the Organizer's choices.
        if (first !== undefined) setChosen((now) => now ?? choose(first));
      })
      .catch((e: unknown) => {
        setError(e instanceof ApiError ? problemText(e.code) : problemText(''));
      });
  }, []);
  const pickType = (g: GameType): void => {
    const first = presets?.find((p) => p.gameType === g);
    if (first !== undefined) setChosen(choose(first));
  };
  const pickPreset = (id: string): void => {
    const p = presets?.find((x) => x.id === id);
    if (p !== undefined) setChosen(choose(p));
  };
  const set = <K extends keyof StartValues>(key: K, value: StartValues[K]): void => {
    setChosen((c) => (c === null ? c : { ...c, values: { ...c.values, [key]: value } }));
  };
  return { presets, chosen, error, setError, pickType, pickPreset, set };
}

export function StartMatch(): ReactElement {
  // The matches first: their request went out before the presets' when they were asked below this component.
  const { matches } = useMatchList();
  const { presets, chosen, error, setError, pickType, pickPreset, set } = useStart();
  const submit = (event: SyntheticEvent): void => {
    event.preventDefault();
    if (chosen === null) return;
    const now = Date.now();
    const startProblem = startTimeProblem(chosen.values.start, now);
    setError(startProblem);
    if (startProblem !== null) return;
    api<{ code: string }>('/matches', {
      method: 'POST',
      body: startBody(chosen.values, chosen.preset, now),
    })
      .then((r) => {
        navigate({ name: 'host', code: r.code });
      })
      .catch((e: unknown) => {
        setError(
          e instanceof ApiError
            ? `Could not open the lobby: ${problemText(e.code)}`
            : 'Could not open the lobby.',
        );
      });
  };
  return (
    <StartMatchBody
      presets={presets}
      chosen={chosen}
      error={error}
      yours={(matches ?? []).filter(manageable)}
      onType={pickType}
      onPreset={pickPreset}
      onSet={set}
      onSubmit={submit}
    />
  );
}
