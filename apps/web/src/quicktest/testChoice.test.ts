/**
 * @file   apps/web/src/quicktest/testChoice.test.ts
 * @module web/quicktest
 * @brief  The test page's choices look like buttons.
 *
 * Responsibility: the entries of "Ways to test" are bare panels (no background, no border), which
 *                 left them as plain text; their own rule gives each a filled, rounded box with its
 *                 own padding, in a selector that beats the kit's `.sk-panel--bare` (larger test of
 *                 2026-12-15). Reads the CSS text: a browser run proves the look.
 * Depends on:     vitest, node:fs, ./quicktest.css
 * Spec:           docs/concepts/played-match.md
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./quicktest.css', import.meta.url), 'utf8');

describe('the test page choices', () => {
  it('are filled, rounded boxes, not bare text', () => {
    const at = css.indexOf('.sk-panel.test-choice {');
    expect(at).toBeGreaterThan(-1);
    const rule = css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
    expect(rule).toMatch(/background:\s*var\(--sk-color-surface-2\)/);
    expect(rule).toMatch(/border-radius:/);
    expect(rule).toMatch(/padding:/);
  });
});
