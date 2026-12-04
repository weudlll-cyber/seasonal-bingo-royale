/**
 * @file   apps/server/src/website/testersOnlyState.ts
 * @module server/website
 * @brief  Whether the website shows Bingo as "Coming soon" now: the newer of two signals (K139).
 *
 * Responsibility: the flag comes twice. The sign-in's authorize answer (member and guest) carries
 *                 `x-game-testers-only`, noted here with the time it came (`noteSignIn`); the
 *                 website's season feed carries `testersOnly` for every game, read by the kit's
 *                 `testersOnlyWatcher` (at most once a minute). The value that is newer wins
 *                 (kit HANDBOOK "Test rounds"); until a value is known (after a restart: no sign-in yet and no feed read, or a failed
 *                 read) the game counts as testers-only (fail closed). Without a watcher (standalone, or a website address that is not
 *                 https, as in the local preview) only the sign-in speaks. Kept in memory: after a
 *                 restart the state is unknown, hence closed, until a sign-in or a feed read.
 * Depends on:     @seasonal/kit/server (types)
 * Used by:        ../http/routes/websiteSignIn, ../http/routes/matches, ../http/app, ../main
 * Spec:           docs/concepts/kit-adoption.md §19; kit docs/HANDBOOK.md "Test rounds"
 */
import type { TestersOnlyWatcher } from '@seasonal/kit/server';

export interface TestersOnlyState {
  // The sign-in's authorize answer said so (`testersOnlyFrom`, `identityFrom`).
  readonly noteSignIn: (value: boolean) => void;
  // The winning value now: the feed read after the sign-in beats the header, the header beats an
  // older feed read.
  readonly current: () => Promise<boolean>;
}

export interface TestersOnlyOptions {
  readonly watcher?: TestersOnlyWatcher | null;
  readonly now?: () => number;
}

export function testersOnlyState(options: TestersOnlyOptions = {}): TestersOnlyState {
  const now = options.now ?? Date.now;
  let header: { readonly value: boolean; readonly at: number } | null = null;
  return {
    noteSignIn: (value) => {
      header = { value, at: now() };
    },
    current: async () => {
      const feed =
        options.watcher === undefined || options.watcher === null
          ? null
          : await options.watcher.current();
      // A feed never read (`at` null) has said nothing: it never beats a header.
      if (feed?.at != null && (header === null || feed.at >= header.at)) return feed.testersOnly;
      // Nothing known yet (a restart, no feed read, a failed read): fail closed.
      return header?.value ?? true;
    },
  };
}
