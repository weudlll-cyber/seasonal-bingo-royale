/**
 * @file   apps/web/vite.config.ts
 * @module web
 * @brief  Vite config for the player client; bound to 127.0.0.1, port 5390 (08 §1.1).
 *
 * Responsibility: run the React dev server on the project's reserved port (the browser tests
 *                 pass their own ports and get their own cache), proxy /api,
 *                 /ws and the development routes /dev to the server on 3900, inject the dev-badge port via `define`,
 *                 keep HMR local and ignore generated folders; serve and emit the kit's early
 *                 theme script (themeInit) and write its build badge (buildStamp). The build target is
 *                 modern browsers only (ES2023 lib). As the Vitest project config it
 *                 lets tests read motion.css and the design tokens (Vitest skips CSS by
 *                 default).
 * Depends on:     vite, @vitejs/plugin-react, @seasonal/kit/vite
 * Spec:           docs/spec/08-devops-architecture.md §1.1
 */
/// <reference types="vitest/config" />
import { buildStamp, themeInit } from '@seasonal/kit/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// pnpm dev's ports; the browser tests name their own (e2e/playwright.config.ts).
const PORT = Number(process.env['SBR_WEB_PORT'] ?? 5390);
const SERVER = 'http://127.0.0.1:' + (process.env['SBR_API_PORT'] ?? '3900');
export default defineConfig({
  // Relative asset paths: one build serves at "/" or under "/games/bingo/" (09 §1).
  base: './',
  // Each port its own pre-bundle cache: a test run never rewrites a running dev server's.
  cacheDir: 'node_modules/.vite' + (PORT === 5390 ? '' : '-' + String(PORT)),
  // themeInit: the kit's early theme script as theme-init.js (index.html), served and built.
  // buildStamp: which game and commit this server's build is (read before any measurement).
  plugins: [react(), themeInit(), buildStamp('bingo')],
  server: {
    host: '127.0.0.1',
    port: PORT,
    strictPort: true,
    // Generated output never reloads the page (node_modules and .git are ignored by default).
    watch: { ignored: ['**/dist/**', '**/coverage/**', '**/test-results/**'] },
    // The real game talks to the server through the client origin, so the session cookie
    // is first-party and the WebSocket Origin check sees this port (03 §3, 06 §2).
    proxy: {
      '/api': { target: SERVER, changeOrigin: false },
      '/ws': { target: SERVER, ws: true, changeOrigin: false },
      // Development routes (Test a match); the server registers them only with SBR_DEV=1.
      '/dev': { target: SERVER, changeOrigin: false },
    },
  },
  preview: {
    host: '127.0.0.1',
    port: PORT,
    strictPort: true,
  },
  define: {
    __SBR_DEV_PORT__: JSON.stringify(PORT),
  },
  test: {
    // Tests read these as raw text (reduced motion, token contrast); other CSS is skipped.
    css: { include: [/motion\.css/, /tokens\.css/] },
    // Rendering a whole arena in jsdom takes 0.3 s alone but up to 10 s inside "pnpm verify",
    // beside the simulations and the databases; the 5 s default then failed tests that pass.
    testTimeout: 20_000,
    // The game socket reaches no server in any test (a test that must hear it mocks its own),
    // and every test leaves a clean page behind.
    setupFiles: ['./src/test/setup.ts'],
  },
});
