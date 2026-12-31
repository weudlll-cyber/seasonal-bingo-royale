/**
 * @file   apps/web/src/admin/AdminTestRounds.tsx
 * @module web/admin
 * @brief  The Overview's list of test rounds with the admin's delete (K139).
 *
 * Responsibility: every test round not yet deleted (open or over) with the kit's TEST badge, a
 *                 "Delete" for one and "Delete all test rounds", each asking once more before it
 *                 acts (the kit's `ConfirmButton`: a refusal stays under the question). Only test
 *                 rounds are in the list and the server's delete reaches test rounds only; a match
 *                 that counts is never offered here. Display and two calls.
 * Depends on:     react, @seasonal/kit/react, ../components/TestMark, ../shell/http,
 *                 ../shell/refusal, ./failure
 * Used by:        ./AdminOverview
 * Spec:           kit docs/HANDBOOK.md "Test rounds"
 */
import { ConfirmButton, LoadState } from '@seasonal/kit/react';
import type { ReactElement } from 'react';

import { TestMark } from '../components/TestMark.js';
import { api } from '../shell/http.js';
import { refusedAs } from '../shell/refusal.js';
import { failure } from './failure.js';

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

// "Delete" first, then the question with "Yes, delete" and "Keep".
function DeleteButton(props: {
  readonly label: string;
  readonly question: string;
  readonly path: string;
  readonly onChanged: () => void;
}): ReactElement {
  return (
    <ConfirmButton
      danger
      label={props.label}
      question={props.question}
      confirmLabel="Yes, delete"
      action={() => refusedAs(failure, api(props.path, { method: 'DELETE' }))}
      onDone={props.onChanged}
    />
  );
}

export function AdminTestRounds({ rounds, onChanged }: Props): ReactElement {
  return (
    <section className="sk-panel sk-panel--bare sbr-stack" aria-labelledby="admin-tests-title">
      <h2 id="admin-tests-title">Test rounds</h2>
      <p className="sbr-muted">
        Started while the website shows the game as "Coming soon". They count nowhere and only
        testers, hosts and admins see them.
      </p>
      {rounds.length === 0 ? <LoadState status="empty">There is no test round.</LoadState> : null}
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
            <DeleteButton
              label="Delete"
              question={`Delete the test round ${r.code}?`}
              path={`/admin/test-rounds/${r.code}`}
              onChanged={onChanged}
            />
          </li>
        ))}
      </ul>
      {rounds.length === 0 ? null : (
        <DeleteButton
          label="Delete all test rounds"
          question="Delete all test rounds?"
          path="/admin/test-rounds"
          onChanged={onChanged}
        />
      )}
    </section>
  );
}
