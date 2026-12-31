/**
 * @file   apps/web/src/game/VerifyMatch.tsx
 * @module web/game
 * @brief  "Verify this match": the commitment, the revealed seed and whether the match follows from it.
 *
 * Responsibility: ask GET /api/v1/matches/:code/verify and show what the server found (the
 *                 client computes nothing, 01 §9): one verdict line, the commitment published
 *                 when the match opened and the seed revealed after it ended, whether
 *                 sha256(seed) is that commitment, and per round whether the draw order, the
 *                 draws made and the cards dealt follow from the seed (a table that scrolls
 *                 inside its own box on a narrow window). The data can be
 *                 downloaded as JSON to check elsewhere. Before the end the page says the seed
 *                 is revealed once the match is over.
 * Depends on:     react, @seasonal/kit/react (useScrollTabStop), @sbr/contracts (types), ../shell/http, ../shell/router, ./game.css
 * Used by:        ../shell/AppShell
 * Spec:           docs/spec/01-game-design.md §9; docs/spec/05-api-design.md §2.3a
 */
import type { MatchVerificationView, RoundVerification } from '@sbr/contracts';
import { LoadState, type Load, useLoad, useScrollTabStop } from '@seasonal/kit/react';
import type { ReactElement } from 'react';

import { api, ApiError } from '../shell/http.js';
import { hrefOf } from '../shell/router.js';
import './game.css';

// What the server answered: the check, or that there is none to show yet or at all; any other
// failure is the load's.
type Answer =
  | { readonly kind: 'notOver' }
  | { readonly kind: 'missing' }
  | { readonly kind: 'ready'; readonly v: MatchVerificationView };

const fetchVerification = (code: string): Promise<Answer> =>
  api<MatchVerificationView>(`/matches/${encodeURIComponent(code)}/verify`).then(
    (v): Answer => ({ kind: 'ready', v }),
    (error: unknown): Answer => {
      if (error instanceof ApiError && error.code === 'MATCH_NOT_OVER') return { kind: 'notOver' };
      if (error instanceof ApiError && error.code === 'NOT_FOUND') return { kind: 'missing' };
      throw error;
    },
  );

export function VerifyMatch({ code }: { readonly code: string }): ReactElement {
  const loaded = useLoad(() => fetchVerification(code), code);
  return (
    <section className="sk-panel sk-panel--bare sbr-stack verify-page" data-testid="verify-page">
      <h1>Verify this match</h1>
      <VerifyBody loaded={loaded} />
      <a className="sk-btn" href={hrefOf({ name: 'lobby' })}>
        Back to the lobby
      </a>
    </section>
  );
}

function VerifyBody({ loaded }: { readonly loaded: Load<Answer> }): ReactElement {
  if (loaded.kind === 'loading') return <LoadState status="loading" />;
  if (loaded.kind === 'failed') {
    return (
      <LoadState status="failed" onRetry={loaded.retry}>
        The check could not be loaded.
      </LoadState>
    );
  }
  switch (loaded.value.kind) {
    case 'notOver':
      return (
        <p data-testid="verify-not-over">
          The seed is revealed once the match is over. Come back after the end.
        </p>
      );
    case 'missing':
      return <LoadState status="unavailable">There is no match with this code.</LoadState>;
    case 'ready':
      return <VerifyResult v={loaded.value.v} />;
  }
}

function VerifyResult({ v }: { readonly v: MatchVerificationView }): ReactElement {
  const download = `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(v, null, 2))}`;
  return (
    <>
      <p className="sbr-muted">
        {v.title} · code {v.code} · {v.status === 'aborted' ? 'cancelled' : 'finished'}
      </p>
      <p
        className={
          v.verified ? 'verify-verdict verify-verdict--ok' : 'verify-verdict verify-verdict--bad'
        }
        data-testid="verify-verdict"
        data-verified={String(v.verified)}
      >
        {v.verified
          ? 'Everything matches: the seed fits the commitment published when the match opened, and every card and every draw follows from it.'
          : 'Does not match: the match does not follow from the revealed seed (details below).'}
      </p>
      <dl className="verify-facts">
        <dt>Commitment, published when the match opened</dt>
        <dd>
          <code data-testid="verify-commitment">{v.commitment}</code>
        </dd>
        <dt>Seed, revealed after the end</dt>
        <dd>
          <code data-testid="verify-seed">{v.seed}</code>
        </dd>
        <dt>sha256(seed) is the commitment</dt>
        <dd data-testid="verify-commitment-matches">{yesNo(v.commitmentMatches)}</dd>
      </dl>
      {v.rounds.length === 0 ? (
        <p className="sbr-muted">No round was played, so there are no cards or draws to check.</p>
      ) : (
        <RoundTable rounds={v.rounds} />
      )}
      <a
        className="sbr-tap-link"
        href={download}
        download={`verify-${v.code}.json`}
        data-testid="verify-download"
      >
        Download the verification data (JSON)
      </a>
    </>
  );
}

function RoundTable({ rounds }: { readonly rounds: readonly RoundVerification[] }): ReactElement {
  // A box that scrolls the table sideways when the window is narrower than its columns (a
  // phone at a large font): the kit makes it a named tab stop only while it scrolls.
  const stop = useScrollTabStop(undefined, 'Rounds');
  return (
    <div className="verify-rounds-box" ref={stop}>
      <table className="verify-rounds" data-testid="verify-rounds">
        <thead>
          <tr>
            <th scope="col">Round</th>
            <th scope="col">Draw order</th>
            <th scope="col">Draws</th>
            <th scope="col">Cards</th>
          </tr>
        </thead>
        <tbody>
          {rounds.map((r) => (
            <tr key={r.roundIndex} data-testid="verify-round">
              <th scope="row">{r.roundIndex + 1}</th>
              <td>{matches(r.drawOrderMatches)}</td>
              <td>
                {r.draws.length} · {matches(r.drawsMatch)}
              </td>
              <td>
                {r.cardsChecked} · {matches(r.cardsMatch)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const yesNo = (ok: boolean): string => (ok ? 'Yes' : 'No');
const matches = (ok: boolean): string => (ok ? 'matches' : 'differs');
