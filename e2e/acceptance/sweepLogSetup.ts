/**
 * @file   e2e/acceptance/sweepLogSetup.ts
 * @module e2e/acceptance
 * @brief  Starts a new findings log for a run of the sweep.
 *
 * Responsibility: Playwright's global setup of ../sweep.config: once per run, in the main
 *                 process, so a worker that restarts after a failure cannot wipe what the run
 *                 found so far.
 * Depends on:     ./kitSweep
 * Used by:        ../sweep.config
 * Spec:           docs/HOW-TO-CHECK.md "The sweep"
 */
import { resetSweepLog } from './kitSweep.js';

export default function setup(): void {
  resetSweepLog();
}
