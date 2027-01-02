/**
 * @file   apps/web/src/game/AwaySummary.tsx
 * @module web/game
 * @brief  "While you were away" on top of an asynchronous match, with Dismiss (01 §11).
 *
 * Responsibility: fetch GET /matches/:code/away-summary when the screen opens and whenever
 *                 the page becomes visible again, then tell the server what the player has
 *                 seen (POST …/away-summary/seen with the answer's seq, 05 §2.3); when the page
 *                 is hidden, do the same once more without showing it. Show the server's summary in plain words —
 *                 numbers drawn, own marks, patterns, seasons, Season Complete, points, rank,
 *                 cuts survived or out, the end — until the player dismisses it. The server
 *                 computes every number; this file only words them.
 *                 The summary is the kit's `Panel` (Dismiss in its head).
 * Depends on:     react, @sbr/contracts (types), @seasonal/kit/react (Panel), ../shell/http
 * Used by:        ./MatchScreen, ./MatchBody
 * Spec:           docs/spec/01-game-design.md §11; docs/spec/06-realtime-architecture.md §6
 */
import type { AwaySummary as Summary } from '@sbr/contracts';
import { Panel } from '@seasonal/kit/react';
import { useEffect, useState, type ReactElement } from 'react';

import { api } from '../shell/http.js';
import { seasonName } from './seasonText.js';

const plural = (n: number, one: string, many: string): string =>
  `${String(n)} ${n === 1 ? one : many}`;

// The rank line: "Rank 5 → 2 (4 still in)", or the rank now when there was none before.
function rankLine(s: Summary): string | null {
  if (s.rankNow === null) return null;
  const still = `(${String(s.playersIn)} still in)`;
  if (s.rankBefore === null) return `Rank ${String(s.rankNow)} ${still}`;
  return `Rank ${String(s.rankBefore)} → ${String(s.rankNow)} ${still}`;
}

function endLine(s: Summary): string | null {
  if (!s.finished) return null;
  return s.finalPlace === null
    ? 'The match has ended.'
    : `The match is over — you finished in place ${String(s.finalPlace)}.`;
}

function cutLine(s: Summary): string | null {
  const survived =
    s.cutsSurvived > 0 ? `You survived ${plural(s.cutsSurvived, 'cut', 'cuts')}` : null;
  if (!s.eliminated) return survived === null ? null : `${survived}.`;
  const out = 'went out in a cut — you can still watch.';
  return survived === null ? `You ${out}` : `${survived}, then ${out}`;
}

// The summary in plain lines, items without content left out.
export function awayLines(s: Summary): readonly string[] {
  const lines = [
    `${plural(s.draws, 'number', 'numbers')} drawn, ${String(s.marks)} marked on your card`,
    s.patterns > 0 ? `${plural(s.patterns, 'pattern', 'patterns')} completed` : null,
    s.seasons.length > 0 ? `Seasons activated: ${s.seasons.map(seasonName).join(', ')}` : null,
    s.seasonComplete ? 'Season Complete — all four seasons!' : null,
    `Points ${String(s.pointsBefore)} → ${String(s.pointsNow)}`,
    rankLine(s),
    cutLine(s),
    endLine(s),
  ];
  return lines.filter((l): l is string => l !== null);
}

// The summary to show (null: nothing new), and Dismiss. Held by the match screen, so it stays
// when the screen changes between its stacked and its wide form (a fetch shows it only once).
export function useAwaySummary(code: string, wanted: boolean): AwayState {
  const [summary, setSummary] = useState<Summary | null>(null);
  useEffect(() => {
    if (!wanted) return undefined;
    // Every answer that has a summary is shown, also one that arrives after a re-run of
    // this effect (React's strict mode runs it twice): it is acknowledged at once (a POST,
    // the read changes nothing), so the next fetch would have nothing.
    const look = (show: boolean): void => {
      api<{ summary: Summary | null; seq: number }>(`/matches/${code}/away-summary`)
        .then(async (r) => {
          if (show && r.summary !== null) setSummary(r.summary);
          await api(`/matches/${code}/away-summary/seen`, { method: 'POST', body: { seq: r.seq } });
        })
        .catch(() => undefined);
    };
    look(true);
    // Hidden: what was on screen counts as seen; visible again: what happened meanwhile.
    const onVisibility = (): void => {
      look(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [code, wanted]);
  return [
    summary,
    () => {
      setSummary(null);
    },
  ];
}

export type AwayState = readonly [Summary | null, () => void];

export function AwaySummary({ away }: { readonly away: AwayState }): ReactElement | null {
  const [summary, dismiss] = away;
  if (summary === null) return null;
  return (
    // Not a scroll box of its own: on the wide screens the whole panel scrolls, head included.
    <Panel
      title="While you were away"
      level={2}
      titleLook="plain"
      look="plain"
      scroll={false}
      className="away-summary"
      data-testid="away-summary"
      data-draws={summary.draws}
      aside={
        <button type="button" className="sk-btn" data-testid="away-dismiss" onClick={dismiss}>
          Dismiss
        </button>
      }
    >
      <ul>
        {awayLines(summary).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </Panel>
  );
}
