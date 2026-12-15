/**
 * @file   apps/web/src/game/BallRain.tsx
 * @module web/game
 * @brief  Small glossy balls fall over the cards when the player wins the full card or the final.
 *
 * Responsibility: a win is the player's full card in a classic match, or first place at the end
 *                 of a royale match; both facts come from the server's events through the playback
 *                 (`prizeWinners`, `standings`). Then 14 small balls in the column colours fall for
 *                 about two seconds over the cards (the middle column), once per win. The layer
 *                 never takes a tap (`pointer-events: none`), stays inside the cards' box so it
 *                 never covers the chat, is hidden from screen readers, and is not made at all under
 *                 reduced motion. Display only; nothing here decides a win.
 * Depends on:     react, ../playbackTypes, ../types, ../useReducedMotion, ./arenaRain.css
 * Used by:        ./ArenaCards
 * Spec:           docs/spec/01-game-design.md §13; docs/concepts/arena-look.md
 */
import { useEffect, useState, type CSSProperties, type ReactElement } from 'react';

import type { PlaybackView } from '../playbackTypes.js';
import { COLUMN_TONES } from '../types.js';
import { useReducedMotion } from '../useReducedMotion.js';
import './arenaRain.css';

// How long the layer stays: the longest delay plus the fall (./arenaRain.css), a little over 2 s.
export const RAIN_MS = 2600;

// Fourteen balls: where they start across the cards (%), when (ms), how fast, how far they drift.
const BALLS = Array.from({ length: 14 }, (_, i) => ({
  x: 6 + ((i * 37) % 88),
  delay: (i * 90) % 700,
  drift: ((i % 5) - 2) * 10,
  tone: COLUMN_TONES[i % COLUMN_TONES.length] ?? 'spring',
}));

// The viewer won: the full card of a classic match, or the final of a royale match.
export function playerWon(gameType: string, view: PlaybackView): boolean {
  const me = view.owners[0]?.accountId;
  if (me === undefined) return false;
  if (gameType === 'royale') return view.finished && view.standings[0]?.accountId === me;
  return view.prizeWinners['fullCard']?.accountIds.includes(me) === true;
}

export function BallRain({ won }: { readonly won: boolean }): ReactElement | null {
  const reduced = useReducedMotion();
  // idle -> rain -> done: a win plays once; it stays done while `won` stays true.
  const [phase, setPhase] = useState<'idle' | 'rain' | 'done'>('idle');
  useEffect(() => {
    if (won && !reduced && phase === 'idle') setPhase('rain');
  }, [won, reduced, phase]);
  useEffect(() => {
    if (phase !== 'rain') return undefined;
    const id = window.setTimeout(() => {
      setPhase('done');
    }, RAIN_MS);
    return () => {
      window.clearTimeout(id);
    };
  }, [phase]);
  if (phase !== 'rain') return null;
  return (
    <div className="ball-rain" aria-hidden="true" data-testid="ball-rain" data-sk-motion="">
      {BALLS.map((b) => (
        <span
          key={b.x}
          className="rain-ball"
          data-tone={b.tone}
          style={
            {
              '--x': `${String(b.x)}%`,
              '--delay': `${String(b.delay)}ms`,
              '--drift': `${String(b.drift)}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
