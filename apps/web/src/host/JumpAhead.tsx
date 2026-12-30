/**
 * @file   apps/web/src/host/JumpAhead.tsx
 * @module web/host
 * @brief  Development only: "Jump ahead 1 hour" / "Jump ahead 1 day" for an asynchronous match.
 *
 * Responsibility: one line in the host console's header for an asynchronous match: two buttons
 *                 that move the match ahead on the server's development clock (POST
 *                 /api/v1/dev/time-travel), so the owner sees draws, cuts, the lobby's 24 hours
 *                 (D31) and the players' "While you were away" without commands, and a note while
 *                 it runs and with the steps that ran. Loaded on demand only in development
 *                 builds (./HostConsole), so a production build has neither the buttons nor the
 *                 route's address.
 * Depends on:     react, @seasonal/kit/react, ../shell/http, ../shell/refusal
 * Used by:        ./HostConsole (lazy, development only)
 * Spec:           docs/spec/12-testing-strategy.md §4 (journey 2); docs/spec/01-game-design.md §11
 */
import { ActionMessage, useAction } from '@seasonal/kit/react';
import { useState, type ReactElement } from 'react';

import { api, ApiError } from '../shell/http.js';
import { refusedAs } from '../shell/refusal.js';

const JUMPS = [
  { label: 'Jump ahead 1 hour', ms: 3_600_000 },
  { label: 'Jump ahead 1 day', ms: 86_400_000 },
] as const;

const failed = (error: unknown): string =>
  error instanceof ApiError ? `The jump failed (${error.code}).` : 'The jump failed.';

export function JumpAhead({ code }: { readonly code: string }): ReactElement {
  const [note, setNote] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const jump = (label: string, ms: number): void => {
    // A day of draws takes the server a few seconds (more with screens open).
    setNote('Moving the match ahead…');
    void run(() =>
      refusedAs(
        failed,
        api<{ actions: number }>('/dev/time-travel', { method: 'POST', body: { code, ms } }).then(
          (r) => {
            setNote(`${label.replace('Jump ahead', 'Jumped')}: ${String(r.actions)} steps ran.`);
          },
        ),
      ),
    );
  };
  return (
    <div
      className="sbr-row jump-ahead"
      role="group"
      aria-label="Time travel"
      data-testid="jump-ahead"
    >
      <span className="sbr-muted">Development only:</span>
      {JUMPS.map((j) => (
        <button
          key={j.ms}
          type="button"
          className="sk-btn"
          disabled={busy}
          onClick={() => {
            jump(j.label, j.ms);
          }}
        >
          {j.label}
        </button>
      ))}
      {error === null ? null : <ActionMessage tone="error">{error}</ActionMessage>}
      {note === null || error !== null ? null : <ActionMessage tone="info">{note}</ActionMessage>}
    </div>
  );
}
