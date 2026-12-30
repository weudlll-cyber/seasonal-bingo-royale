/**
 * @file   apps/web/src/test/socketMock.ts
 * @module web/test
 * @brief  The game socket every web test gets by default: connected to nothing, every intent answered "ok".
 *
 * Responsibility: replaces `../game/socket` for every test file (vitest `setupFiles`), so a screen
 *                 that opens its socket or sends an intent reaches no server and the test needs no
 *                 mock of its own. A test that must hear events or read what was sent calls its own
 *                 `vi.mock('<path>/socket.js', …)`, which takes the place of this one for that file.
 *                 Test support only.
 * Depends on:     vitest, ../game/socket
 * Used by:        vite.config.ts (test.setupFiles)
 * Spec:           docs/spec/12-testing-strategy.md §2
 */
import { vi } from 'vitest';

vi.mock('../game/socket.js', () => ({
  gameSocket: () => ({ on: () => undefined, off: () => undefined, connected: false }),
  intent: () => Promise.resolve({ ok: true }),
  resetSocket: () => undefined,
}));
