/**
 * @file   e2e/previewGame.mjs
 * @module e2e
 * @brief  The game in website mode on port 3903 for the local preview (`pnpm preview:game-website`).
 *
 * Responsibility: starts `pnpm --filter @sbr/server start` with the preview's settings
 *                 (./previewConfig.mjs) and stays in front of it until it ends or is stopped. The
 *                 database `sbr_preview` must exist and the client must be built
 *                 (`pnpm --filter @sbr/web build`); see CONTRIBUTING.md "Look at website mode
 *                 locally". It writes nothing of its own. Development only.
 * Depends on:     node:child_process, ./previewConfig.mjs (GAME_ENV, stopTree)
 * Spec:           CONTRIBUTING.md "Look at website mode locally"
 */
import { spawn } from 'node:child_process';

import { GAME_ENV, stopTree } from './previewConfig.mjs';

// One fixed command line through the shell (pnpm is a .cmd file on Windows); nothing is escaped
// because nothing comes from outside.
const child = spawn('pnpm --filter @sbr/server start', {
  env: { ...process.env, ...GAME_ENV },
  stdio: 'inherit',
  shell: true,
});
child.on('exit', (code) => {
  process.exit(code ?? 0);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    stopTree(child, signal);
  });
}
