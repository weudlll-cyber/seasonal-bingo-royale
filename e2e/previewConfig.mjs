/**
 * @file   e2e/previewConfig.mjs
 * @module e2e
 * @brief  The local website preview's fixed settings: ports, addresses and the placeholder secret.
 *
 * Responsibility: one place for what `pnpm preview:game-website` (the game in website mode on 3902)
 *                 and `pnpm preview` (that game and the kit's stand-in website on 4490) share. The proxy
 *                 value is the documented placeholder for this computer only (CONTRIBUTING.md "Look
 *                 at website mode locally"), never a real secret; a value already in the
 *                 environment wins. The database is the preview's own (`sbr_preview` on the dev
 *                 compose Postgres), never the development database. Development only.
 * Depends on:     node:os, node:path
 * Used by:        ./previewGame.mjs, ./previewStart.mjs
 * Spec:           CONTRIBUTING.md "Look at website mode locally"; docs/concepts/kit-adoption.md §19
 */
import os from 'node:os';
import path from 'node:path';

// A second preview beside the first (a free pair of ports and a database of its own) is started with
// SBR_PREVIEW_SITE_PORT, SBR_PREVIEW_GAME_PORT and SBR_PREVIEW_DB (docs/HOW-TO-CHECK.md).
export const GAME_PORT = Number(process.env.SBR_PREVIEW_GAME_PORT ?? 3902);
export const SITE_PORT = Number(process.env.SBR_PREVIEW_SITE_PORT ?? 4490);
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
