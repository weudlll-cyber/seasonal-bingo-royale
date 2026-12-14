/**
 * @file   e2e/playPorts.ts
 * @module e2e
 * @brief  The played match's own game port, 3903, and its build badge (owner decision of
 *         2026-12-14).
 *
 * Responsibility: set the test server's port before ./devStack reads it, so it is imported first
 *                 by ./play.config, and the commit the client's build.json names; the servers it
 *                 starts inherit both. The browser suite keeps 3901.
 * Depends on:     node:child_process
 * Used by:        ./play.config.ts
 * Spec:           docs/HOW-TO-CHECK.md "The played match"
 */
import { execFileSync } from 'node:child_process';

process.env['SBR_E2E_GAME_PORT'] ??= '3903';
process.env['SBR_BUILD_COMMIT'] ??= execFileSync('node', ['e2e/buildCommit.mjs', '--head'], {
  encoding: 'utf8',
});
