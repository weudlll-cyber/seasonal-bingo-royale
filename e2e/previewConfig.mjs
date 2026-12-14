/**
 * @file   e2e/previewConfig.mjs
 * @module e2e
 * @brief  The local website preview's fixed settings: ports, addresses and the placeholder secret.
 *
 * Responsibility: one place for what `pnpm preview:game-website` (the game in website mode on 3903)
 *                 and `pnpm preview` (that game and the kit's stand-in website on 4491) share. The proxy
 *                 value is the documented placeholder for this computer only (CONTRIBUTING.md "Look
 *                 at website mode locally"), never a real secret; a value already in the
 *                 environment wins. The database is the preview's own (`sbr_preview` on the dev
 *                 compose Postgres), never the development database. Development only.
 * Depends on:     node:fs, node:os, node:path, ../package.json (the kit entry's port)
 * Used by:        ./previewGame.mjs, ./previewStart.mjs
 * Spec:           CONTRIBUTING.md "Look at website mode locally"; docs/concepts/kit-adoption.md §19
 */
import { readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { URL } from 'node:url';

// The stand-in listens on the port of the kit entry in package.json (kit v0.63.1), so the game
// names the same one; a second preview needs a clone with an entry of its own. The game's port
// and database can still be named (docs/HOW-TO-CHECK.md).
export const GAME_PORT = Number(process.env.SBR_PREVIEW_GAME_PORT ?? 3903);
const entry = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const SITE_PORT = entry.seasonalKit.port;
export const PREVIEW_DB = process.env.SBR_PREVIEW_DB ?? 'sbr_preview';

// The placeholder for this computer only; the same value goes to both processes.
export const PROXY_SECRET =
  process.env.SBR_WEBSITE_PROXY_SECRET ?? 'preview-only-for-this-computer-0000';

// What the game needs in website mode behind the stand-in (the dev compose database `sbr_preview`).
export const GAME_ENV = {
  SBR_WEBSITE_PROXY_SECRET: PROXY_SECRET,
  DATABASE_URL:
    process.env.SBR_PREVIEW_DATABASE_URL ??
    `postgres://sbr:change-me-dev-only@127.0.0.1:5490/${PREVIEW_DB}`,
  SBR_DEV: '1',
  SBR_PORT: String(GAME_PORT),
  SBR_AUTH_MODE: 'website',
  SBR_BASE_PATH: '/games/bingo/',
  SBR_PUBLIC_URL: `http://127.0.0.1:${String(SITE_PORT)}/games/bingo/`,
  SBR_TRUSTED_PROXIES: '127.0.0.1',
  SBR_WEB_DIR: '../web/dist',
  SBR_DATA_DIR: path.join(os.tmpdir(), `sbr-preview-data-${String(GAME_PORT)}`),
};
