/**
 * @file   e2e/acceptance/sweepHints.ts
 * @module e2e/acceptance
 * @brief  The parts behind a suspicious look: a sideways scroll, a scrolling fitted screen and a
 *         sign box that sticks out of its clip.
 *
 * Responsibility: the kit's sweep names a finding but not always its cause ("the page scrolls
 *                 sideways", "fitted screen scrolls", "the sign's words outside their strip" carry no
 *                 widths). A sweep on GitHub runs on other fonts than a developer's machine, so a
 *                 finding there often cannot be reproduced at home. `hintsOf` looks at the page as the
 *                 sweep opens it and, only where one of the three things shows, returns lines for the
 *                 findings log (`HINT <window> <font> <theme>: ...`) that name the parts and their
 *                 edges. A hint is a note, never a finding (./kitSweep leaves it out of
 *                 `sweepFindings`); it changes nothing on the page and is kept only where a second
 *                 look half a second later says the same, so a part still moving is not blamed. Each
 *                 look below is a function of its own that runs in the page (it cannot share a helper
 *                 with the others), so each carries its own small `name`.
 * Depends on:     @playwright/test (types)
 * Used by:        ./kitSweep
 * Spec:           docs/concepts/fit-audit.md; docs/HOW-TO-CHECK.md "The sweep"
 */
import type { Page } from '@playwright/test';

// Parts past the window's right edge, and the chain of the first one no ancestor clips: what the
// page scrolls sideways for.
function sideways(): string[] {
  const name = (el: Element): string => {
    const id = el.getAttribute('data-testid');
    const cls = (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean).slice(0, 2).join('.');
    return `${el.tagName.toLowerCase()}${cls === '' ? '' : `.${cls}`}${id === null ? '' : `[${id}]`}`;
  };
  const edge = (el: Element): string => {
    const r = el.getBoundingClientRect();
    return `${String(Math.round(r.left))}..${String(Math.round(r.right))}`;
  };
  const root = document.documentElement;
  if (root.scrollWidth <= root.clientWidth) return [];
  const past = [...document.body.querySelectorAll('*')].filter(
    (el) => el.getBoundingClientRect().right > root.clientWidth + 0.5,
  );
  const clipped = (el: Element): boolean => {
    for (let n = el.parentElement; n !== null && n !== document.body; n = n.parentElement) {
      if (getComputedStyle(n).overflowX !== 'visible') return true;
    }
    return false;
  };
  const chain: string[] = [];
  for (let n: Element | null = past.find((el) => !clipped(el)) ?? null; n !== null;) {
    chain.push(`${name(n)} ${edge(n)} ox=${getComputedStyle(n).overflowX}`);
    n = n.parentElement === root ? null : n.parentElement;
  }
  const by = String(root.scrollWidth - root.clientWidth);
  const some = past
    .slice(0, 8)
    .map((el) => `${name(el)} ${edge(el)}`)
    .join(' | ');
  return [`sideways by ${by} px: ${some}`, `the page scrolls for: ${chain.join(' < ')}`];
}

// A fitted screen that scrolls: the parts that end below its box.
function arenaScrolls(): string[] {
  const name = (el: Element): string => {
    const id = el.getAttribute('data-testid');
    const cls = (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean).slice(0, 2).join('.');
    return `${el.tagName.toLowerCase()}${cls === '' ? '' : `.${cls}`}${id === null ? '' : `[${id}]`}`;
  };
  const lines: string[] = [];
  for (const arena of document.querySelectorAll('.arena')) {
    const over = arena.scrollHeight - arena.clientHeight;
    if (over <= 1) continue;
    const box = arena.getBoundingClientRect();
    const low = [...arena.querySelectorAll('*')]
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.height > 0 && r.bottom > box.bottom + 0.5)
      .slice(0, 8)
      .map(
        ({ el, r }) => `${name(el)} ${String(Math.round(r.top))}-${String(Math.round(r.bottom))}`,
      );
    const at = `${String(Math.round(box.top))}-${String(Math.round(box.bottom))}`;
    lines.push(`${name(arena)} scrolls by ${String(over)} px (box ${at}): ${low.join(' | ')}`);
  }
  return lines;
}

// A "More below" box that sticks out sideways past an ancestor that clips it.
function signBoxes(): string[] {
  const edge = (el: Element): string => {
    const r = el.getBoundingClientRect();
    return `${String(Math.round(r.left))}..${String(Math.round(r.right))}`;
  };
  const name = (el: Element): string => {
    const cls = (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean).slice(0, 2).join('.');
    return `${el.tagName.toLowerCase()}${cls === '' ? '' : `.${cls}`}`;
  };
  const lines: string[] = [];
  for (const box of document.body.querySelectorAll('[data-sk-more="true"]')) {
    const r = box.getBoundingClientRect();
    for (let n = box.parentElement; n !== null; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const c = n.getBoundingClientRect();
      if (r.left < c.left - 1 || r.right > c.right + 1) {
        lines.push(`${name(box)} ${edge(box)} sticks out of ${name(n)} ${edge(n)}`);
      }
    }
  }
  return lines;
}

const looks = [sideways, arenaScrolls, signBoxes] as const;

// What the three looks see now.
async function seen(page: Page): Promise<string[]> {
  const lines: string[] = [];
  for (const look of looks) lines.push(...(await page.evaluate(look)));
  return lines;
}

// The lines for the log, or none. A suspicious look is taken twice, a moment apart, and kept only
// where the second look agrees.
export async function hintsOf(page: Page): Promise<string[]> {
  const first = await seen(page);
  if (first.length === 0) return [];
  await page.waitForTimeout(500);
  const again = await seen(page);
  const size = page.viewportSize();
  const font = await page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
  const theme = await page.evaluate(
    () => document.documentElement.getAttribute('data-theme') ?? 'light',
  );
  const where = `${String(size?.width)}x${String(size?.height)} ${font} ${theme}`;
  return again.filter((line) => first.includes(line)).map((line) => `${where}: ${line}`);
}
