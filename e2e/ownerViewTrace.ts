/**
 * @file   e2e/ownerViewTrace.ts
 * @module e2e
 * @brief  The boxes behind a finding of the owner's view: what makes a column high, what cuts a name, where a button lies.
 *
 * Responsibility: `widthTrace(target)` is one text line of the widths the kit's fit judges (its root and box, the fixed parts,
 *                 the grid, the columns, the widest ranked row's boxes). `boxTrace(target)` is one text line for a window that has a finding: each wide column's parts (top, height,
 *                 width, overflow, least height), the texts that end in an ellipsis with their scroll and client width and
 *                 the width of their parent, and the recap's Previous and Next buttons with the box of the card they stand
 *                 in. Read-only; it changes nothing on the page.
 * Depends on:     @playwright/test (types)
 * Used by:        ./ownerViewPages
 * Spec:           docs/STEP-A-INVENTORY.md "The heavy findings of step A"
 */
import type { Frame, Page } from '@playwright/test';

// The kit's last reading at the floor (`fit` in fitSettle.ts), made again by hand: the marks of the fitting off, the lists as
// low as their least rows, then what each column and part reaches, and the marks put back. One text line; the tallest column's
// parts tell which one the box is too small for. It changes nothing that lasts.
export function leastTrace(target: Page | Frame): Promise<string> {
  return target.evaluate(() => {
    const fit = document.querySelector<HTMLElement>('[data-sk-fit-scale]');
    const main = document.querySelector<HTMLElement>('.sk-docked-main');
    if (fit === null || main === null) return 'least -';
    const [rootMark, boxMark] = [fit.dataset['skFit'], main.dataset['skFit']];
    delete fit.dataset['skFit'];
    delete main.dataset['skFit'];
    fit.setAttribute('data-sk-reading', 'least');
    const tag = (el: Element): string =>
      `${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '').split(' ').slice(0, 2).join('.')}`;
    const room = main.clientHeight;
    const top = main.getBoundingClientRect().top;
    const parts = Array.from(fit.querySelectorAll('[data-sk-fit-fixed]'));
    const reach = (parts.length > 0 ? parts : Array.from(fit.children)).map(
      (p) => `${tag(p)} bottom+${(p.getBoundingClientRect().bottom - top).toFixed(1)}`,
    );
    const cols = Array.from(document.querySelectorAll('.wide-col'), (col) => {
      const kids = Array.from(
        col.children,
        (k) => `${tag(k)} ${k.getBoundingClientRect().height.toFixed(1)}`,
      );
      return `col ${col.getBoundingClientRect().height.toFixed(1)} [${kids.join(' | ')}]`;
    });
    const far = Math.max(...Array.from(fit.children, (p) => p.getBoundingClientRect().right));
    const wide = `far=${far.toFixed(2)} boxRight=${main.getBoundingClientRect().right.toFixed(2)}`;
    const text = `least room=${String(room)} ${wide} parts[${reach.join(' | ')}] ${cols.join(' ;; ')}`;
    fit.removeAttribute('data-sk-reading');
    if (rootMark !== undefined) fit.dataset['skFit'] = rootMark;
    if (boxMark !== undefined) main.dataset['skFit'] = boxMark;
    return text;
  });
}

// One text line of the widths the kit's fit judges (`measure`, fitMeasure.ts: the fixed parts' right edge against the box's
// width, within 0.05 px): the fit's root and box, the parts, the grid, each column, and the widest ranked row's boxes.
export function widthTrace(target: Page | Frame): Promise<string> {
  return target.evaluate(() => {
    const span = (el: Element | null): string => {
      if (el === null) return '-';
      const b = el.getBoundingClientRect();
      return `${b.left.toFixed(1)}..${b.right.toFixed(1)}(w${b.width.toFixed(1)})`;
    };
    const tag = (el: Element): string =>
      `${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '').split(' ')[0] ?? ''}`;
    const fit = document.querySelector<HTMLElement>('[data-sk-fit-scale]');
    const main = document.querySelector<HTMLElement>('.sk-docked-main');
    const marked = fit === null ? [] : Array.from(fit.querySelectorAll('[data-sk-fit-fixed]'));
    const parts = marked.length > 0 ? marked : Array.from(fit?.children ?? []);
    const cols = Array.from(document.querySelectorAll('.wide-col'), (c) => span(c));
    const rows = Array.from(document.querySelectorAll<HTMLElement>('.sk-rank-row'));
    const widest = rows.reduce<HTMLElement | null>(
      (best, row) => (best === null || row.scrollWidth > best.scrollWidth ? row : best),
      null,
    );
    const inner =
      widest === null
        ? '-'
        : Array.from(
            widest.querySelectorAll('*'),
            (e) => `${tag(e)} ${e.getBoundingClientRect().width.toFixed(1)}`,
          ).join(', ');
    return [
      `fitroot ${span(fit)} box ${span(main)} cw=${String(main?.clientWidth ?? '-')} sw=${String(main?.scrollWidth ?? '-')}`,
      `parts[${parts.map((p) => `${tag(p)} ${span(p)}`).join(' | ')}]`,
      `grid ${span(document.querySelector('.wide-grid'))} cols[${cols.join(' | ')}]`,
      `widestRow sw=${String(widest?.scrollWidth ?? '-')} ${span(widest)} {${inner}}`,
    ].join(' ;; ');
  });
}

// One text line of the boxes, for the findings of one window.
export function boxTrace(target: Page | Frame): Promise<string> {
  return target.evaluate(() => {
    const box = (el: Element): string => {
      const b = el.getBoundingClientRect();
      return `${b.top.toFixed(0)}+${b.height.toFixed(1)}w${b.width.toFixed(0)}`;
    };
    const name = (el: Element): string =>
      `${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '').split(' ').slice(0, 2).join('.')}`;
    const part = (el: Element): string => {
      const cs = getComputedStyle(el);
      return `${name(el)} ${box(el)} ${cs.overflowY === 'visible' ? '' : `ov=${cs.overflowY} sh=${String(el.scrollHeight)} `}mh=${cs.minHeight}`;
    };
    const cols = Array.from(document.querySelectorAll('.wide-col'), (col) => {
      const kids = Array.from(col.children, (kid) => {
        const inner = Array.from(kid.children, (g) => `(${part(g)})`);
        return `${part(kid)}${inner.length > 0 ? ` {${inner.join(' ')}}` : ''}`;
      });
      return `col ${part(col)} [${kids.join(' | ')}]`;
    });
    const cut = Array.from(document.querySelectorAll<HTMLElement>('*'))
      .filter(
        (el) =>
          getComputedStyle(el).textOverflow === 'ellipsis' && el.scrollWidth - el.clientWidth > 1,
      )
      .map(
        (el) =>
          `${name(el)} "${el.textContent.trim().slice(0, 24)}" sw=${String(el.scrollWidth)} cw=${String(el.clientWidth)} fs=${getComputedStyle(el).fontSize} flex=${getComputedStyle(el).flex} parent=${el.parentElement === null ? '-' : `${name(el.parentElement)} w${el.parentElement.getBoundingClientRect().width.toFixed(1)} disp=${getComputedStyle(el.parentElement).display}`}`,
      );
    const nav = ['interlude-prev', 'interlude-next'].map((id) => {
      const el = document.querySelector(`[data-testid="${id}"]`);
      return el === null
        ? `${id} -`
        : `${id} ${box(el)} in ${el.parentElement === null ? '-' : part(el.parentElement)}`;
    });
    const recap = document.querySelector('[data-testid="interlude"]');
    const recapBox = recap === null ? '-' : part(recap);
    const fit = document.querySelector<HTMLElement>('[data-sk-fit-scale]');
    const mode = `fit[${fit?.dataset['skFit'] ?? '-'} scale=${fit?.dataset['skFitScale'] ?? '-'} attrs=${Object.keys(fit?.dataset ?? {}).join(',')}]`;
    return `boxes ${mode} ${cols.join(' ;; ')} ;; cut[${cut.join(' | ')}] nav[${nav.join(' | ')}] recap ${recapBox}`;
  });
}
