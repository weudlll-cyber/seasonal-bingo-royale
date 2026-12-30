/**
 * @file   apps/web/src/host/AbortMatch.tsx
 * @module web/host
 * @brief  "Abort match" with a reason, for the host in the lobby and while the match runs.
 *
 * Responsibility: a reason (at least 3 characters, shown to players) and the button; the
 *                 server ends the match and every screen shows the cancelled-match page
 *                 (D17). The server refuses anyone but the host; the admin area's Overview
 *                 uses it with its own route, which only Admins may call. A refused abort
 *                 shows the server's refusal as a plain sentence (../game/labels problemText),
 *                 like the other host actions.
 * Depends on:     @seasonal/kit/react, react, ../shell/http, ../game/labels
 * Used by:        ./HostConsole, ./HostLobby, ../admin/AdminOverview
 * Spec:           docs/spec/05-api-design.md §2.3; docs/spec/01-game-design.md §13
 */
import { ActionMessage } from '@seasonal/kit/react';
import { useState, type ReactElement } from 'react';

import { problemText } from '../game/labels.js';
import { api, ApiError } from '../shell/http.js';

interface AbortMatchProps {
  readonly code: string;
  // The admin area aborts through its own route (admin-area §4); the host through the match's.
  readonly path?: string;
  // Told once the server took the abort (the Overview reloads its list).
  readonly onDone?: () => void;
}

export function AbortMatch({ code, path, onDone }: AbortMatchProps): ReactElement {
  const [reason, setReason] = useState('');
  const [note, setNote] = useState<string | null>(null);
  return (
    <form
      className="sbr-row"
      onSubmit={(e) => {
        e.preventDefault();
        api(path ?? `/matches/${code}/abort`, { method: 'POST', body: { reason } })
          .then(() => {
            setNote(null);
            onDone?.();
          })
          .catch((err: unknown) => {
            setNote(err instanceof ApiError ? problemText(err.code, err.reason) : problemText(''));
          });
      }}
    >
      <input
        className="sk-input"
        style={{ flex: '1 1 12rem' }}
        placeholder="Reason for players"
        value={reason}
        minLength={3}
        required
        onChange={(e) => {
          setReason(e.target.value);
        }}
        data-testid="abort-reason"
      />
      <button type="submit" className="sk-btn sk-btn--danger" data-testid="abort-match">
        Abort match
      </button>
      {note === null ? null : <ActionMessage tone="error">{note}</ActionMessage>}
    </form>
  );
}
