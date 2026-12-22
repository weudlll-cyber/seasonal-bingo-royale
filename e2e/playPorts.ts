/**
 * @file   e2e/playPorts.ts
 * @module e2e
 * @brief  The played match's game port: Bingo's own (owner decision of 2026-12-14).
 *
 * Responsibility: set the test server's port before ./devStack reads it, so it is imported first
 *                 by ./play.config; the servers it starts inherit it. The browser suite keeps 3901.
 * Depends on:     ./ownPorts.mjs
 * Used by:        ./play.config.ts
 * Spec:           docs/HOW-TO-CHECK.md "The owner's view and the played match"
 */
import { GAME_PORT } from './ownPorts.mjs';

process.env['SBR_E2E_GAME_PORT'] ??= String(GAME_PORT);
