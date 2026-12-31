/**
 * @file   apps/web/src/bench/main.tsx
 * @module web/bench
 * @brief  The screen bench's page: draws one recorded screen in the app's own frame (K319).
 *
 * Responsibility: `/bench.html?recording=<url>` reads the recording at that address (the kit's version-1 JSON,
 *                 written by the played match's recorder, checked by the kit's `parseRecording` where it is
 *                 read), and mounts the screen it names (./mounts) in the app's top bar and box (`AppFrame`),
 *                 inside the session provider, as the live page does. The window and the pixel ratio are the
 *                 page's: `capture` gives them with its sizes. A recording that cannot be drawn shows one
 *                 line saying why (`data-sk-bench-error`). A development page: a production build has none.
 * Depends on:     react-dom, ../styles, ../shell/AppShell (AppFrame), ../shell/session, ./mounts
 * Used by:        ../../bench.html, e2e/benchProof.spec.ts
 * Spec:           kit HANDBOOK "The screen bench"
 */
import '../styles.js';

import type { Recording } from '@seasonal/kit/testing';
import { StrictMode, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';

import { AppFrame } from '../shell/AppShell.js';
import { SessionProvider } from '../shell/session.js';
import { MOUNTS } from './mounts.js';

function Bench({ recording }: { readonly recording: Recording }): ReactElement {
  const mount = MOUNTS[recording.screen];
  if (mount === undefined) {
    return (
      <p data-sk-bench-error>{`The bench has no mount for the screen "${recording.screen}".`}</p>
    );
  }
  const code = (recording.props['live'] as { match: { code: string } }).match.code;
  return (
    <SessionProvider>
      <AppFrame route={{ name: 'match', code }} dev={import.meta.env.DEV}>
        {mount(recording)}
      </AppFrame>
    </SessionProvider>
  );
}

const rootElement = document.getElementById('root');
if (rootElement === null) throw new Error('missing #root element');
const root = createRoot(rootElement);
const address = new URLSearchParams(window.location.search).get('recording');
const say = (text: string): void => {
  root.render(<p data-sk-bench-error>{text}</p>);
};
if (address === null) say('The bench page is given no recording.');
else {
  fetch(address)
    .then((answer) => answer.json() as Promise<Recording>)
    .then((recording) => {
      root.render(
        <StrictMode>
          <Bench recording={recording} />
        </StrictMode>,
      );
    })
    .catch(() => {
      say(`The recording at ${address} cannot be read.`);
    });
}
