/**
 * @file   apps/web/src/bench/main.tsx
 * @module web/bench
 * @brief  The screen bench's page: draws one recorded screen in the app's own frame (K319).
 *
 * Responsibility: `/bench.html?recording=<url>` reads the recording at that address, and
 *                 `/bench.html?recording=<name>` the checked-in one of that name (./recordings/<name>.json, the
 *                 data the baseline draws; recordings.test.ts reads that each is valid). A recording is the kit's
 *                 version-1 JSON, written by the played match's recorder and checked by the kit's `parseRecording`
 *                 where it is read. The page mounts the screen it names (./mounts) in the app's top bar and box (`AppFrame`),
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
import { MOUNTS, routeOf } from './mounts.js';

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
      <AppFrame route={routeOf(recording.screen, code)} dev={import.meta.env.DEV}>
        {mount(recording)}
      </AppFrame>
    </SessionProvider>
  );
}

// The checked-in recordings by name (the baseline's data).
const CHECKED_IN = import.meta.glob<Recording>('./recordings/*.json', {
  eager: true,
  import: 'default',
});

const rootElement = document.getElementById('root');
if (rootElement === null) throw new Error('missing #root element');
const root = createRoot(rootElement);
const address = new URLSearchParams(window.location.search).get('recording');
const say = (text: string): void => {
  root.render(<p data-sk-bench-error>{text}</p>);
};
if (address === null) say('The bench page is given no recording.');
else {
  const named = CHECKED_IN[`./recordings/${address}.json`];
  (named === undefined
    ? fetch(address).then((answer) => answer.json() as Promise<Recording>)
    : Promise.resolve(named)
  )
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
