/**
 * @file   e2e/playPorts.ts
 * @module e2e
 * @brief  The played match's own game port, 3903 (owner decision of 2026-12-14).
 *
 * Responsibility: set the test server's port before ./devStack reads it, so it is imported first
 *                 by ./play.config; the servers it starts inherit it. The browser suite keeps 3901.
 * Depends on:     nothing
 * Used by:        ./play.config.ts
 * Spec:           docs/HOW-TO-CHECK.md "The played match"
 */
process.env['SBR_E2E_GAME_PORT'] ??= '3903';
