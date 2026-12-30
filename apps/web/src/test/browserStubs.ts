/**
 * @file   apps/web/src/test/browserStubs.ts
 * @module web/test
 * @brief  The browser features jsdom does not have, as the tests stub them.
 *
 * Responsibility: `stubMatchMedia` gives `window.matchMedia` an answer that matches nothing (the
 *                 bar's theme toggle and the kit's views ask it); undone by
 *                 `vi.unstubAllGlobals`. Test support only.
 * Depends on:     vitest
 * Used by:        the web tests (test helper)
 * Spec:           docs/spec/12-testing-strategy.md §2
 */
import { vi } from 'vitest';

export function stubMatchMedia(): void {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}
