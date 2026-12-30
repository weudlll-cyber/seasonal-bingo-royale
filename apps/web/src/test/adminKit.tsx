/**
 * @file   apps/web/src/test/adminKit.tsx
 * @module web/test
 * @brief  What the admin screens' tests share: letting the page settle and showing a screen in a session.
 *
 * Responsibility: `settle` lets the requests the page made answer and the page redraw (one turn of
 *                 the event loop inside `act`); `showIn` renders a screen under the session provider
 *                 and settles. Each test file keeps its own `serve` (the routes it answers).
 *                 Test support only.
 * Depends on:     @testing-library/react, react (types), ../shell/session
 * Used by:        the admin tests (test helper)
 * Spec:           docs/spec/12-testing-strategy.md §2
 */
import { act, render } from '@testing-library/react';
import type { ReactElement } from 'react';

import { SessionProvider } from '../shell/session.js';

export const settle = (): Promise<void> =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

export async function showIn(ui: ReactElement): Promise<void> {
  render(<SessionProvider>{ui}</SessionProvider>);
  await settle();
}
