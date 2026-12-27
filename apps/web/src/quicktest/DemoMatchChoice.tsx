/**
 * @file   apps/web/src/quicktest/DemoMatchChoice.tsx
 * @module web/quicktest
 * @brief  The one button that starts the demo match of the played-match proof (kit K171).
 *
 * Responsibility: asks the development server for the demo match (about 30 players with the
 *                 longest names, the caller's row last) and opens it; it plays itself to the
 *                 final result. A refusal is said under the button (sign in as a host first).
 * Depends on:     react, ../shell/http, ../shell/router
 * Used by:        ../App (development only)
 * Spec:           docs/concepts/played-match.md
 */
import { useState, type ReactElement } from 'react';

import { api, SLOW_CALL_MS } from '../shell/http.js';
import { navigate } from '../shell/router.js';

export function DemoMatchChoice(): ReactElement {
  const [state, setState] = useState<'idle' | 'starting' | 'refused'>('idle');
  const start = async (): Promise<void> => {
    setState('starting');
    try {
      const { code } = await api<{ code: string }>('/dev/demo-match', {
        method: 'POST',
        timeoutMs: SLOW_CALL_MS,
      });
      navigate({ name: 'match', code });
    } catch {
      setState('refused');
    }
  };
  return (
    <button
      type="button"
      className="sk-panel sk-panel--bare test-choice"
      data-testid="choose-demo"
      disabled={state === 'starting'}
      onClick={() => {
        void start();
      }}
    >
      <strong>Start the demo match</strong>
      <span>
        The hard cases at once: about 30 players with the longest names, your own row last. It plays
        itself to the final result.
      </span>
      {state === 'refused' ? (
        <span role="alert">Not started. Sign in as a host first, then press again.</span>
      ) : null}
    </button>
  );
}
