/**
 * @file   apps/web/src/admin/AdminTestRounds.tsx
 * @module web/admin
 * @brief  The Overview's list of test rounds with the admin's delete (K139).
 *
 * Responsibility: every test round not yet deleted (open or over) with the kit's TEST badge, a
 *                 "Delete" for one and "Delete all test rounds", each asking once more before it
 *                 acts. Only test rounds are in the list and the server's delete reaches test
 *                 rounds only; a match that counts is never offered here. Display and two calls.
 * Depends on:     react, ../components/TestMark, ../game/labels (problemText), ../shell/http
 * Used by:        ./AdminOverview
 * Spec:           kit docs/HANDBOOK.md "Test rounds"; docs/concepts/kit-adoption.md §19
 */
import { useState, type ReactElement } from 'react';

import { TestMark } from '../components/TestMark.js';
import { problemText } from '../game/labels.js';
import { api, ApiError } from '../shell/http.js';

export interface TestRoundRow {
  readonly code: string;
  readonly title: string;
  readonly status: string;
  readonly host: string | null;
}

const STATE: Readonly<Record<string, string>> = {
  lobby: 'In the lobby',
  running: 'Running',
  finished: 'Finished',
  aborted: 'Cancelled',
};

interface Props {
  readonly rounds: readonly TestRoundRow[];
  readonly onChanged: () => void;
}

// A button that asks once more before it acts: "Delete" first, then "Yes, delete" and "Keep".
function Confirmed(props: {
  readonly label: string;
  readonly testId: string;
  readonly run: () => void;
}): ReactElement {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button
        type="button"
        className="sk-btn sk-btn--danger"
        data-testid={props.testId}
        onClick={() => {
          setAsking(true);
        }}
      >
        {props.label}
      </button>
    );
  }
  return (
    <span className="sbr-row">
      <button
        type="button"
        className="sk-btn sk-btn--danger"
        data-testid={`${props.testId}-yes`}
        onClick={props.run}
      >
        Yes, delete
      </button>
      <button
        type="button"
        className="sk-btn"
        onClick={() => {
          setAsking(false);
        }}
      >
        Keep
      </button>
    </span>
  );
}

export function AdminTestRounds({ rounds, onChanged }: Props): ReactElement {
  const [error, setError] = useState<string | null>(null);
  const remove = (path: string): void => {
    setError(null);
    api(path, { method: 'DELETE' })
      .then(onChanged)
      .catch((e: unknown) => {
        setError(e instanceof ApiError ? problemText(e.code) : problemText(''));
      });
  };
  return (
    <section className="sk-panel sk-panel--bare sbr-stack" aria-labelledby="admin-tests-title">
      <h2 id="admin-tests-title">Test rounds</h2>
      <p className="sbr-muted">
        Started while the website shows the game as "Coming soon". They count nowhere and only
        testers, hosts and admins see them.
      </p>
      {rounds.length === 0 ? <p className="sbr-muted">There is no test round.</p> : null}
      <ul className="admin-matches">
        {rounds.map((r) => (
          <li className="admin-match sbr-stack" key={r.code} data-testid={`admin-test-${r.code}`}>
            <div className="admin-match-head">
              <strong>{r.title}</strong>
              <TestMark round />
              <span className="sk-chip">{STATE[r.status] ?? r.status}</span>
            </div>
            <p className="sbr-muted admin-match-facts">
              code {r.code} · host {r.host ?? 'a removed account'}
            </p>
            <Confirmed
              label="Delete"
              testId={`admin-test-delete-${r.code}`}
              run={() => {
                remove(`/admin/test-rounds/${r.code}`);
              }}
            />
          </li>
        ))}
      </ul>
      {error === null ? null : <p className="lobby-error">{error}</p>}
      {rounds.length === 0 ? null : (
        <Confirmed
          label="Delete all test rounds"
          testId="admin-test-delete-all"
          run={() => {
            remove('/admin/test-rounds');
          }}
        />
      )}
    </section>
  );
}
