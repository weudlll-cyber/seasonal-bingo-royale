/**
 * @file   apps/server/src/website/testersOnlySetup.ts
 * @module server/website
 * @brief  The "Coming soon" state of this install: website mode only (K139).
 *
 * Responsibility: standalone: none (the game is never "Coming soon"). Website mode: the state with
 *                 the sign-in's note and, when the website's address is https, the kit's
 *                 `testersOnlyWatcher` over its `seasonFeedReader` (the feed at
 *                 `<origin>/api/public/season`, read through the kit's `guardedFetch`, allowed
 *                 for the website's host only; at most once a minute). An http address (the
 *                 local preview) has no feed reader: the kit's reader reads over https only.
 * Depends on:     @seasonal/kit/server, ../config/env (types), ./testersOnlyState
 * Used by:        ../http/app
 * Spec:           docs/concepts/kit-adoption.md §19; kit docs/HANDBOOK.md "Test rounds"
 */
import { guardedFetch, seasonFeedReader, testersOnlyWatcher } from '@seasonal/kit/server';

import type { Env } from '../config/env.js';
import { testersOnlyState, type TestersOnlyState } from './testersOnlyState.js';

// The game's slug on the website (its card in the season feed).
const SLUG = 'bingo';

export function testersOnlyOf(env: Env): TestersOnlyState | null {
  if (env.SBR_AUTH_MODE !== 'website') return null;
  const origin = new URL(env.SBR_PUBLIC_URL ?? '');
  if (origin.protocol !== 'https:') return testersOnlyState();
  const reader = seasonFeedReader({
    origin: origin.origin,
    fetch: guardedFetch({ allowedHosts: [origin.hostname] }),
  });
  return testersOnlyState({ watcher: testersOnlyWatcher({ reader, slug: SLUG }) });
}
