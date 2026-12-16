/**
 * @file   apps/web/src/sweepFindings.test.ts
 * @module web
 * @brief  The rules behind the sweep findings of 2026-12-16 stay as they were fixed.
 *
 * Responsibility: each test names one finding and the rule that fixes it, read from the stylesheet
 *                 (jsdom lays nothing out, so the sweep on a real browser is the proof; these keep
 *                 the rules from being lost).
 * Depends on:     ./game/liveCard.css, ./host/hostLobby.css, ./game/watch.css,
 *                 ./game/lobbyWide.css, ./components/results.css
 * Used by:        vitest
 * Spec:           docs/concepts/fit-audit.md; docs/MORNING.md (the cause table)
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

// The body of the first rule whose selector holds `selector`.
function body(sheet: string, selector: string): string {
  const rules = [...sheet.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  return rules.find((r) => (r[1] ?? '').includes(selector))?.[2] ?? '';
}

describe('sweep findings of 2026-12-16', () => {
  it('lets the own card’s five cells share the card’s width', () => {
    const sheet = css('./game/liveCard.css');
    expect(body(sheet, '.own-cards .live-card > div')).toContain('minmax(0, var(--cell-size))');
    expect(body(sheet, '.own-cards .live-card [data-marked]')).toContain('width: 100% !important');
  });

  it('lets the abort row wrap instead of holding two columns', () => {
    const sheet = css('./host/hostLobby.css');
    expect(sheet).not.toMatch(/\.host-lobby__controls form\s*\{[^}]*grid-template-columns/);
    expect(body(sheet, '.host-lobby__controls form .sk-input')).toContain('min-width: 0');
  });

  it('keeps a “1 to go” badge’s hidden names inside the badge', () => {
    expect(body(css('./game/watch.css'), '.watch-togo')).toContain('position: relative');
  });

  it('lets two lobby cards stand side by side in a 1024 px window', () => {
    expect(body(css('./game/lobbyWide.css'), '.lobby--wide .lobby-list')).toContain('28rem');
  });

  it('lets no pointer hit the unseen final value of a rolling number', () => {
    expect(body(css('./components/results.css'), '.count-up-final')).toContain(
      'pointer-events: none',
    );
  });
});
