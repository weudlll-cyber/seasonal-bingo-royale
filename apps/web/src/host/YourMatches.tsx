/**
 * @file   apps/web/src/host/YourMatches.tsx
 * @module web/host
 * @brief  The host's open and running matches, each with "Manage", above the create form.
 *
 * Responsibility: list the matches it is given (the ones the server reports as hosted by the
 *                 signed-in account (`youHost`) that are still open or running, ./StartMatch picks
 *                 them), so a host who left the console finds it again. Hidden while there are none.
 * Depends on:     react, ../game/useLiveMatch (types), ../game/labels, ../shell/router
 * Used by:        ./StartMatchBody
 * Spec:           docs/spec/11-admin-panel.md §3.2; docs/spec/05-api-design.md §2.3
 */
import type { ReactElement } from 'react';

import { TestMark } from '../components/TestMark.js';
import { gameTypeName, statusName } from '../game/labels.js';
import type { MatchSummary } from '../game/useLiveMatch.js';
import { hrefOf } from '../shell/router.js';

export function YourMatches({
  matches,
}: {
  readonly matches: readonly MatchSummary[];
}): ReactElement | null {
  if (matches.length === 0) return null;
  return (
    <section
      className="sk-panel sk-panel--bare sbr-stack"
      data-testid="your-matches"
      aria-label="Your matches"
    >
      <h2>Your matches</h2>
      <ul className="own-matches">
        {matches.map((m) => (
          <li key={m.code} className="own-match">
            <span>
              <strong>{m.title}</strong>
              <TestMark round={m.testRound} />
              <span className="sbr-muted">
                {' '}
                · Code {m.code} · {gameTypeName(m.gameType)} · {statusName(m)} · {m.players}/
                {m.maxPlayers} players
              </span>
            </span>
            <a
              className="sk-btn sk-btn--primary"
              href={hrefOf({ name: 'host', code: m.code })}
              data-testid={`your-manage-${m.code}`}
            >
              Manage
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
