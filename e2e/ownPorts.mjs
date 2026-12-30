/**
 * @file   e2e/ownPorts.mjs
 * @module e2e
 * @brief  Bingo's own two ports on this computer: the preview's and the game's (owner decision of
 *         2026-12-14).
 *
 * Responsibility: also the preview's origin (`SBR_PREVIEW_ORIGIN` or the default) and the game's path
 *                 under it. Read the ports from the `seasonalKit` entry in ../package.json, the one place both
 *                 numbers are written: `previewPort` is the preview's, `gamePort` the game server's
 *                 behind the preview and in the played match. The entry's `port` is the kit's own
 *                 key, the client under test (`CLIENT_PORT`, 5392). Another game's ports are never used, so two
 *                 sessions never collide. Plain JavaScript, because
 *                 `pnpm preview` runs without a TypeScript loader; its types are in
 *                 ./ownPorts.d.mts. Development only.
 * Depends on:     node:fs, node:url, ../package.json
 * Used by:        ./buildCommit.mjs, ./devStack.ts, ./ownerView.spec.ts, ./ownerViewDrive.ts, ./ownerViewPages.ts,
 *                 ./playPorts.ts, ./previewClient.ts, ./previewConfig.mjs, ./previewMatches.ts,
 *                 ./testRoundsPreview.spec.ts
 * Spec:           docs/HOW-TO-CHECK.md "The owner's view and the played match"
 */
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

export const SITE_PORT = manifest.seasonalKit.previewPort;
export const GAME_PORT = manifest.seasonalKit.gamePort;
export const CLIENT_PORT = manifest.seasonalKit.port;
export const SITE_ORIGIN = `http://127.0.0.1:${String(SITE_PORT)}`;
// The preview's address (SBR_PREVIEW_ORIGIN when the preview runs elsewhere) and where the game
// stands under it.
export const PREVIEW_ORIGIN = process.env['SBR_PREVIEW_ORIGIN'] ?? SITE_ORIGIN;
export const GAME_PATH = '/games/bingo';
