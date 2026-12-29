/**
 * @file   packages/application/src/match/flowCore.ts
 * @module application/match
 * @brief  What the timed flow runs on, and ending a match without a result.
 *
 * Responsibility: FlowDeps (the runner, store, scheduler, clock and maintenance reader the flow
 *                 acts through), setStatus (the stored status and the cached record change
 *                 together) and stopMatch (an abort with a reason and who ended it, D17), in a
 *                 file of their own so that ./flow and ./startRules do not import each other.
 * Depends on:     ./ports, ./runner
 * Used by:        ./flow, ./startRules, ./engine
 * Spec:           docs/spec/02-software-architecture.md §5.3
 */
import type { Clock, MaintenanceReader, MatchStatus, MatchStore, Scheduler } from './ports.js';
import type { MatchRunner } from './runner.js';

export interface FlowDeps {
  readonly runner: MatchRunner;
  readonly store: MatchStore;
  readonly scheduler: Scheduler;
  readonly clock: Clock;
  // Holds the automatic starts while maintenance is on (./startRules, D22).
  readonly maintenance: MaintenanceReader;
}

// The status in the store, then in the cached record (the bus tells the screens).
export async function setStatus(
  deps: FlowDeps,
  matchId: string,
  status: MatchStatus,
): Promise<void> {
  await deps.store.setStatus(matchId, status);
  deps.runner.update(matchId, (m) => ({ ...m, record: { ...m.record, status } }));
}

// Ends the match without a result, with a reason and who ended it (D17).
export async function stopMatch(
  deps: FlowDeps,
  matchId: string,
  reason: string,
  by: 'host' | 'system',
): Promise<void> {
  // A match that has already ended keeps its status (the domain produces nothing).
  const produced = await deps.runner.apply(matchId, [{ type: 'abortMatch', reason, by }]);
  if (produced.length === 0) return;
  await setStatus(deps, matchId, 'aborted');
  await deps.scheduler.cancel(matchId);
}
