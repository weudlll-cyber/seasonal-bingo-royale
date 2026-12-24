/**
 * @file   packages/application/src/match/flowCore.ts
 * @module application/match
 * @brief  What the timed flow runs on, and ending a match without a result.
 *
 * Responsibility: FlowDeps (the runner, store, scheduler, clock and maintenance reader the flow
 *                 acts through) and stopMatch (an abort with a reason and who ended it, D17), in a
 *                 file of their own so that ./flow and ./startRules do not import each other.
 * Depends on:     ./ports, ./runner
 * Used by:        ./flow, ./startRules, ./engine
 * Spec:           docs/spec/02-software-architecture.md §5.3
 */
import type { Clock, MaintenanceReader, MatchStore, Scheduler } from './ports.js';
import type { MatchRunner } from './runner.js';

export interface FlowDeps {
  readonly runner: MatchRunner;
  readonly store: MatchStore;
  readonly scheduler: Scheduler;
  readonly clock: Clock;
  // Holds the automatic starts while maintenance is on (./startRules, D22).
  readonly maintenance: MaintenanceReader;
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
  await deps.store.setStatus(matchId, 'aborted');
  deps.runner.update(matchId, (x) => ({ ...x, record: { ...x.record, status: 'aborted' } }));
  await deps.scheduler.cancel(matchId);
}
