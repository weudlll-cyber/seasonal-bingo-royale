/**
 * @file   e2e/acceptance/sweepHints.ts
 * @module e2e/acceptance
 * @brief  What stood where when a look is suspicious: the parts behind a sideways scroll, a
 *         scrolling fitted screen and a sign box that sticks out of its clip.
 *
 * Responsibility: the kit's sweep names a finding but not always its cause ("the page scrolls
 *                 sideways", "fitted screen scrolls", "the sign's words outside their strip" carry no
 *                 widths). A sweep on GitHub runs on other fonts than a developer's machine, so a
 *                 finding there often cannot be reproduced at home. `hintsOf` looks at the page as the
 *                 sweep opens it and, only where one of the three things shows, returns lines for the
 *                 findings log (`HINT <window> <font>: ...`) that name the parts and their edges. A
 *                 hint is a note, never a finding (./kitSweep leaves it out of `sweepFindings`); it
 *                 changes nothing on the page and is taken a moment after the first look, so a part
 *                 still moving is not blamed.
 * Depends on:     @playwright/test (types)
 * Used by:        ./kitSweep
 * Spec:           docs/concepts/fit-audit.md; docs/HOW-TO-CHECK.md "The sweep"
 */
import type { Page } from '@playwright/test';

// Read in the page: the lines that name the parts (empty where nothing is suspicious).
function look(): string[] {
  const name = (el: Element): string => {
    const id = el.getAttribute('data-testid');
    const cls = (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean).slice(0, 2).join('.');
    return `${el.tagName.toLowerCase()}${cls === '' ? '' : `.${cls}`}${id === null ? '' : `[${id}]`}`;
  };
  const edge = (r: DOMRect): string =>
    `${String(Math.round(r.left))}..${String(Math.round(r.right))}`;
  const root = document.documentElement;
  const lines: string[] = [];
  // 1. Parts past the window's right edge, where the page scrolls sideways.
  if (root.scrollWidth > root.clientWidth) {
    const wide = [...document.body.querySelectorAll('*')]
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.right > root.clientWidth + 0.5)
      .slice(0, 8)
      .map(({ el, r }) => `${name(el)} ${edge(r)}`);
    lines.push(
      `sideways by ${String(root.scrollWidth - root.clientWidth)} px: ${wide.join(' | ')}`,
    );
  }
  // 2. A fitted screen that scrolls: the parts that end below its box.
  for (const arena of document.querySelectorAll('.arena')) {
    if (arena.scrollHeight - arena.clientHeight <= 1) continue;
    const box = arena.getBoundingClientRect();
    const low = [...arena.querySelectorAll('*')]
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.height > 0 && r.bottom > box.bottom + 0.5)
      .slice(0, 8)
      .map(
        ({ el, r }) => `${name(el)} ${String(Math.round(r.top))}-${String(Math.round(r.bottom))}`,
      );
    lines.push(
      `${name(arena)} scrolls by ${String(arena.scrollHeight - arena.clientHeight)} px (box ${String(Math.round(box.top))}-${String(Math.round(box.bottom))}): ${low.join(' | ')}`,
    );
  }
  // 3. A "More below" box that sticks out sideways past an ancestor that clips it.
  for (const box of document.body.querySelectorAll('[data-sk-more="true"]')) {
    const r = box.getBoundingClientRect();
    for (let n = box.parentElement; n !== null; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const c = n.getBoundingClientRect();
      if (r.left < c.left - 1 || r.right > c.right + 1) {
        lines.push(`${name(box)} ${edge(r)} sticks out of ${name(n)} ${edge(c)}`);
      }
    }
  }
  return lines;
}

// The lines for the log, or none. A suspicious look is taken twice, a moment apart, and kept only
// where the second look agrees: a part still moving is not a cause.
export async function hintsOf(page: Page): Promise<string[]> {
  const first = await page.evaluate(look);
  if (first.length === 0) return [];
  await page.waitForTimeout(500);
  const again = await page.evaluate(look);
  const size = page.viewportSize();
  const font = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
  const theme = await page.evaluate(
    () => document.documentElement.getAttribute('data-theme') ?? 'light',
  );
  const where = `${String(size?.width)}x${String(size?.height)} ${font} ${theme}`;
  return again.filter((line) => first.includes(line)).map((line) => `${where}: ${line}`);
}
