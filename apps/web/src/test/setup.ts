/**
 * @file   apps/web/src/test/setup.ts
 * @module web/test
 * @brief  What every web test starts from: a game socket that reaches nothing, and a clean page after each test.
 *
 * Responsibility: (1) replaces `../game/socket` for every test file (vitest `setupFiles`): connected
 *                 to nothing, every intent answered "ok", so a screen that opens its socket or sends
 *                 an intent needs no mock in the test; a test that must hear events or read what was
 *                 sent calls its own `vi.mock('<path>/socket.js', …)`, which takes this one's place
 *                 for that file. (2) After each test removes what it rendered and undoes its
 *                 `vi.stubGlobal` calls, so a test file declares neither. Test support only.
 * Depends on:     vitest, @testing-library/react, ../game/socket
 * Used by:        vite.config.ts (test.setupFiles)
 * Spec:           docs/spec/12-testing-strategy.md §2
 */
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

vi.mock('../game/socket.js', () => ({
  gameSocket: () => ({ on: () => undefined, off: () => undefined, connected: false }),
  intent: () => Promise.resolve({ ok: true }),
  resetSocket: () => undefined,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
