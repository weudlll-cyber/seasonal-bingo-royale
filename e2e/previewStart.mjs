/**
 * @file   e2e/previewStart.mjs
 * @module e2e
 * @brief  The game behind the kit's website stand-in, in one command (`pnpm preview`).
 *
 * Responsibility: the owner's local view is the production frame (owner decision of 2026-12-06):
 *                 builds the client in development mode ("Test a match" works here too), makes the preview database `sbr_preview` when it is missing,
 *                 starts the game in website mode (./previewGame.mjs, port 3903) and the kit's
 *                 `sk-preview` in front of it (port 4491) with the three members the preview
 *                 tests use (1001 admin, 1002 tester who may host, 1003 member) and "Coming soon"
 *                 on; the button on `/preview/` switches it (kit v0.53.0). Prints the address to
 *                 open. Stops both with Ctrl+C. The development database is never used.
 *                 Development only; no part of CI or of a production build.
 * Depends on:     node:child_process, ./previewConfig.mjs, ./previewGame.mjs, @seasonal/kit (sk-preview)
 * Spec:           CONTRIBUTING.md "Look at website mode locally"; docs/concepts/kit-adoption.md §19
 */
import { spawn, spawnSync } from 'node:child_process';

import { headCommit } from './buildCommit.mjs';
import { GAME_PORT, PREVIEW_DB, PROXY_SECRET, SITE_PORT } from './previewConfig.mjs';

// The client built below names it in build.json (the build badge).
process.env.SBR_BUILD_COMMIT = headCommit();

// One fixed command line through the shell (pnpm and docker are .cmd/.exe files on Windows);
// nothing is escaped because nothing comes from outside.
const run = (command, env = {}) =>
  spawnSync(command, { stdio: 'inherit', shell: true, env: { ...process.env, ...env } });

// An existing database is fine: createdb then fails, which is ignored.
run(`docker exec sbr-dev-postgres-1 createdb -U sbr ${PREVIEW_DB}`);
// The client is built in development mode here, so the "Test a match" entry and its pages work
// behind the stand-in as well (the server side has SBR_DEV from ./previewConfig.mjs). A production
// build (`pnpm build`, the image) is never made this way and has none of it.
// `SBR_PREVIEW_PROD=1` builds the real production client instead (no "Test a match"): what the
// owner's eyes and frame times must be judged on (the development build is slower and noisier).
const production = process.env.SBR_PREVIEW_PROD === '1';
const build = production
  ? run('pnpm --filter @sbr/web exec vite build', { NODE_ENV: 'production' })
  : run('pnpm --filter @sbr/web exec vite build --mode development', { NODE_ENV: 'development' });
if (build.status !== 0) {
  process.exit(1);
}

const children = [
  spawn('node e2e/previewGame.mjs', { stdio: 'inherit', shell: true }),
  spawn(
    [
      'pnpm exec sk-preview --slug bingo',
      `--app http://127.0.0.1:${String(GAME_PORT)}`,
      '--secret-header X-Sbr-Proxy-Secret --secret-env SBR_WEBSITE_PROXY_SECRET',
      `--port ${String(SITE_PORT)} --testers-only`,
      '--member "Preview Admin:admin"',
      '--member "Preview Tester:member:host+tester"',
      '--member "Preview Member:member"',
    ].join(' '),
    {
      env: { ...process.env, SBR_WEBSITE_PROXY_SECRET: PROXY_SECRET },
      stdio: 'inherit',
      shell: true,
    },
  ),
];
// One of the two ending ends the other.
for (const child of children) {
  child.on('exit', (code) => {
    for (const other of children) other.kill('SIGTERM');
    process.exit(code ?? 0);
  });
}
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    for (const child of children) child.kill(signal);
  });
}
