/**
 * @file   e2e/ownPorts.mjs
 * @module e2e
 * @brief  Bingo's own two ports on this computer: the preview's and the game's (owner decision of
 *         2026-12-14).
 *
 * Responsibility: read them from the `seasonalKit` entry in ../package.json, the one place both
 *                 numbers are written: `previewPort` is the preview's, `gamePort` the game server's
 *                 behind the preview and in the played match. The entry's `port` is the kit's own
 *                 key (the client under test, 5392). Another game's ports are never used, so two
 *                 sessions never collide. Plain JavaScript, because
 *                 `pnpm preview` runs without a TypeScript loader; its types are in
 *                 ./ownPorts.d.mts. Development only.
 * Depends on:     node:fs, node:url, ../package.json
 * Used by:        ./buildCommit.mjs, ./ownerViewPages.ts, ./playPorts.ts, ./previewConfig.mjs,
 *                 ./previewMatches.ts, ./testRoundsPreview.spec.ts
 * Spec:           docs/HOW-TO-CHECK.md "The owner's view and the played match"
 */
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

export const SITE_PORT = manifest.seasonalKit.previewPort;
export const GAME_PORT = manifest.seasonalKit.gamePort;
export const SITE_ORIGIN = `http://127.0.0.1:${String(SITE_PORT)}`;
