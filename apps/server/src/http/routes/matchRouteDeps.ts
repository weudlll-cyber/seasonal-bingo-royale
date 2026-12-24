/**
 * @file   apps/server/src/http/routes/matchRouteDeps.ts
 * @module server/http
 * @brief  What the match routes are given (types only).
 *
 * Responsibility: MatchRouteDeps, in a file of its own so that ./matches, ./matchHost,
 *                 ./awaySummary and ./timeTravel do not import each other for it.
 * Depends on:     @sbr/application, @sbr/contracts, ../../config/maintenance, ../../db/pool,
 *                 ../../match/pgMatchStore, ../../view/liveViews, ../../website/testersOnlyState,
 *                 ./metrics, ./startPresets
 * Used by:        ./matches, ./matchHost, ./awaySummary, ./timeTravel
 * Spec:           docs/spec/05-api-design.md §2.3
 */
import type { MatchEngine } from '@sbr/application';
import type { ScreenSettings } from '@sbr/contracts';

import type { MaintenanceCheck } from '../../config/maintenance.js';
import type { DbPool } from '../../db/pool.js';
import type { PgMatchStore } from '../../match/pgMatchStore.js';
import type { LiveViews } from '../../view/liveViews.js';
import type { TestersOnlyState } from '../../website/testersOnlyState.js';
import type { LiveMetrics } from './metrics.js';
import type { PresetSource } from './startPresets.js';

export interface MatchRouteDeps {
  readonly pool: DbPool;
  readonly engine: MatchEngine;
  readonly store: PgMatchStore;
  readonly dev: boolean;
  // `sbr maintenance on`: no new match is created (../../config/maintenance); the engine
  // holds every start (D22).
  readonly maintenance: MaintenanceCheck;
  // What building the state answers costs (./metrics, 12 §5); none in tests that do not measure.
  readonly live?: LiveMetrics;
  // The server's one replay per live match (../../view/liveViews).
  readonly views: LiveViews;
  // Website mode: matches may be shown on the website (D50); standalone never.
  readonly website: boolean;
  // The published preset a match without a chosen ruleset plays (admin-area §8 (b)); none:
  // the built-in ruleset.
  readonly presets?: PresetSource;
  // List sizes of "Screens and texts" (admin-area §4), read on every request; today's if none.
  readonly screens?: () => ScreenSettings;
  // Website mode: "Coming soon" now; a match started then is a test round (K139).
  readonly testersOnly?: TestersOnlyState | null | undefined;
}
