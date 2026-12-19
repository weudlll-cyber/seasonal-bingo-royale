/**
 * @file   apps/web/src/game/pinnedCopyRow.test.ts
 * @module apps/web/game
 * @brief  The final placement's pinned copy of the own place is as high as the list's rows.
 *
 * Responsibility: the copy is the kit's `data-sk-own-pin` list beside the result section, not inside
 *                 `.sk-result`, so the rows' least height has to name it too (picture check of
 *                 2026-12-18: 28 px against 31.7 px at 1280x630). Reads the CSS text; a browser run
 *                 proves the look.
 * Depends on:     vitest, node:fs, ./wideBase.css
 * Spec:           docs/concepts/arena-look.md
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./wideBase.css', import.meta.url), 'utf8');

describe('the pinned copy of the own place in the final placement', () => {
  it('gets the rows least height of the result it stands beside', () => {
    const at = css.indexOf('.wide :is(.sk-result, [data-sk-own-pin]) .rank-row {');
    expect(at).toBeGreaterThan(-1);
    const rule = css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
    expect(rule).toContain('min-height: max(var(--sk-floor-row), var(--sk-space-3));');
    expect(rule).toContain('padding-block: 0;');
  });
});
