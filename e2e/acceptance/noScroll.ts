/**
 * @file   e2e/acceptance/noScroll.ts
 * @module e2e/acceptance
 * @brief  The "no unwanted scroll" check of the owner's view (owner decision of 2026-12-10).
 *
 * Responsibility: on the page as it stands, lists everything the owner must never meet: the page
 *                 or any box that scrolls (overflow auto or scroll with more content than room)
 *                 unless it is a declared ranked list (standings, final placement, match log); any
 *                 text or control that an ancestor clips (outside its padding box, or a text cut
 *                 by an ellipsis); and the drum's drawing over the "Last numbers" caption. A half
 *                 row at the edge of a list that scrolls is normal (kit v0.68.0). The page side only
 *                 collects plain numbers (`nodesOf`); the judging is ordinary code
 *                 here, so the rules read in one place. An empty answer is a pass.
 * Depends on:     @playwright/test (types)
 * Used by:        ../ownerView.spec, ./ownerViewPages
 * Spec:           docs/concepts/arena-look.md "The scroll rule of 2026-12-10"
 */
import type { Frame, Page } from '@playwright/test';

// The ranked lists: the only boxes that may scroll, each the kit's scroll box. The lobby's list of matches and the joined players of an open match are lists of this
// kind too (owner decision of 2026-12-11); nothing else on a desktop screen scrolls, the lobby's
// page included. The prizes of a result keep three in sight and scroll the rest in their own box
// (`RESULT_PRIZES`, ../../apps/web/src/game/WideArena.tsx): it is the valve that keeps the page's foot in reach.
const RANKED_LISTS =
  '.standings-panel > .sk-panel-body, :is(.wide-grid--result, .wide-console--result) .prizes-panel > .sk-panel-body, .sk-result-places, .log-sheet__lines, [data-testid="match-log"], .waiting-players, .lobby-scroll';

// In the page: the page itself and every box that scrolls and is no ranked list.
function scrollersOf(lists: string): string[] {
  const nameOf = (el: Element): string => {
    const id = el.getAttribute('data-testid');
    return id === null
      ? `${el.tagName.toLowerCase()}.${[...el.classList].slice(0, 3).join('.')}`
      : `[${id}]`;
  };
  const found: string[] = [];
  const root = document.scrollingElement ?? document.documentElement;
  const rootOver = [root.scrollHeight - root.clientHeight, root.scrollWidth - root.clientWidth];
  if (rootOver.some((px) => px > 1)) found.push(`page scrolls ${rootOver.join('/')}`);
  const scrolls = (overflow: string) => overflow === 'auto' || overflow === 'scroll';
  for (const el of document.body.querySelectorAll<HTMLElement>('*')) {
    if (!el.checkVisibility() || el.matches(lists)) continue;
    const style = getComputedStyle(el);
    const high = scrolls(style.overflowY) ? el.scrollHeight - el.clientHeight : 0;
    const wide = scrolls(style.overflowX) ? el.scrollWidth - el.clientWidth : 0;
    if (high > 1 || wide > 1) found.push(`${nameOf(el)} scrolls ${String(high)}/${String(wide)}`);
  }
  return found;
}

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

// One element of the page as numbers: where it sits in the tree (indexes into the list, -1 for
// none), whether and how it clips (its padding box), the boxes of its own text, and what it is.
interface PageNode {
  readonly parent: number;
  readonly block: number;
  readonly fixed: boolean;
  readonly absolute: boolean;
  readonly pad: Box;
  readonly clipsX: boolean;
  readonly clipsY: boolean;
  readonly list: boolean;
  readonly className: string;
  readonly id: string | null;
  readonly tag: string;
  readonly text: string;
  // A control draws its own box too, and gets 1 px of slack, a text more (see slackOf).
  readonly control: boolean;
  readonly boxes: readonly Box[];
  readonly ellipsis: boolean;
}

// In the page: every element as a PageNode, the body first. Elements that are not on screen have no
// boxes and no ellipsis, so they are never the one that is cut (they may still be the one that cuts).
function nodesOf(lists: string): PageNode[] {
  const controls = 'button, a[href], input, select, textarea, summary, [role="button"]';
  const all = [document.body, ...document.body.querySelectorAll<HTMLElement>('*')];
  const at = (el: Element | null): number => (el === null ? -1 : all.indexOf(el as HTMLElement));
  const boxOf = (r: DOMRect): Box => ({
    left: r.left,
    top: r.top,
    right: r.right,
    bottom: r.bottom,
  });
  const drawnBy = (el: HTMLElement, control: boolean): Box[] => {
    const texts = [...el.childNodes].filter(
      (n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '',
    );
    const rects = texts.map((n) => {
      const range = document.createRange();
      range.selectNodeContents(n);
      return range.getBoundingClientRect();
    });
    const candidates = control ? [el.getBoundingClientRect(), ...rects] : rects;
    return candidates.filter((r) => r.width > 0 && r.height > 0).map(boxOf);
  };
  return all.map((el) => {
    const cs = getComputedStyle(el);
    const own = el.getBoundingClientRect();
    const [left, top] = [own.left + el.clientLeft, own.top + el.clientTop];
    const control = el.matches(controls);
    // A watched card's and a recap row's name end in an ellipsis by design (owner decisions of
    // 2026-12-12 and 2026-12-14).
    const intended = el.closest('.watch-name, .interlude--compact .rank-name') !== null;
    const shown = !intended && el.checkVisibility() && (own.width > 1 || own.height > 1);
    return {
      parent: at(el.parentElement),
      block: at(el.offsetParent),
      fixed: cs.position === 'fixed',
      absolute: cs.position === 'absolute',
      pad: { left, top, right: left + el.clientWidth, bottom: top + el.clientHeight },
      clipsX: cs.overflowX !== 'visible',
      clipsY: cs.overflowY !== 'visible',
      list: el.matches(lists),
      // An SVG's className is no string: the attribute is.
      className: (el.getAttribute('class') ?? '').slice(0, 40) || el.tagName,
      id: el.getAttribute('data-testid'),
      tag: el.tagName.toLowerCase(),
      text: el.textContent.trim().replace(/\s+/g, ' ').slice(0, 24),
      control,
      boxes: shown ? drawnBy(el, control) : [],
      ellipsis: shown && cs.textOverflow === 'ellipsis' && el.scrollWidth - el.clientWidth > 1,
    };
  });
}

const nameOf = (node: PageNode): string =>
  `${node.id === null ? node.tag : `[${node.id}]`} "${node.text}"`;

// A text's font box may stand a little over a tight line box (an h1 with line-height 1): the ink is
// inside, so a text gets 12 % of its height as slack up and down, a control 1 px.
const slackOf = (node: PageNode, box: Box): number =>
  node.control ? 1 : Math.max(1, 0.12 * (box.bottom - box.top));

// The ancestors that can clip a node, nearest first: an absolute part is clipped from its containing
// block up, a fixed one by none.
function clippersOf(nodes: readonly PageNode[], start: number): PageNode[] {
  const found: PageNode[] = [];
  let node = nodes[start];
  let cur = node?.parent ?? -1;
  while (node !== undefined && !node.fixed && cur >= 0) {
    if (node.absolute) cur = upTo(nodes, cur, node.block);
    node = nodes[cur];
    if (node !== undefined) found.push(node);
    cur = node?.parent ?? -1;
  }
  return found;
}

// From a node up to the given one (-1 when the walk leaves the page without meeting it).
function upTo(nodes: readonly PageNode[], from: number, block: number): number {
  let cur = from;
  while (cur >= 0 && cur !== block) cur = nodes[cur]?.parent ?? -1;
  return cur;
}

// What an ancestor clips of one box: sideways by more than 1 px, up or down by more than the slack.
function cutBy(box: Box, clip: PageNode, slack: number): boolean {
  const high = box.top < clip.pad.top - slack || box.bottom > clip.pad.bottom + slack;
  const wide = box.left < clip.pad.left - 1 || box.right > clip.pad.right + 1;
  return (clip.clipsX && wide) || (clip.clipsY && high);
}

// The texts and controls an ancestor clips. A row that a ranked list's own scrolling hides is no
// finding, for any ancestor above it.
function clippedFrom(nodes: readonly PageNode[]): string[] {
  const found = new Set<string>();
  nodes.forEach((node, index) => {
    if (node.ellipsis) found.add(`${nameOf(node)} cut by an ellipsis`);
    for (const box of node.boxes) {
      const slack = slackOf(node, box);
      for (const clip of clippersOf(nodes, index)) {
        const hidden = box.top < clip.pad.top - slack || box.bottom > clip.pad.bottom + slack;
        if (clip.list && hidden) break;
        if (cutBy(box, clip, slack)) found.add(`${nameOf(node)} clipped by ${clip.className}`);
      }
    }
  });
  return [...found];
}

// In the page: the drum's drawing never lies over the "Last numbers" caption under it (owner's
// window 1280x630 at 150 %, 2026-12-10: the caption's line was shorter than its text).
function drumOverCaption(): string[] {
  const drum = document.querySelector('.arena-machine .machine')?.getBoundingClientRect();
  const caption = document.querySelector('.last-numbers .sk-caption')?.getBoundingClientRect();
  if (drum === undefined || caption === undefined) return [];
  const across = caption.left < drum.right && caption.right > drum.left;
  // 1.5 px of tolerance: the drawing's box and the caption's line box are rounded apart at a fractional
  // fit (1.1 px at fit 1.04, 1279x663 at 150 %), and the drawing's last rows are blank shadow.
  return across && caption.top < drum.bottom - 1.5 && caption.bottom > drum.top
    ? ['the drum lies over "Last numbers"']
    : [];
}

// The page itself of a preview page (its bar and the game's frame): nothing may scroll there.
export async function pageScrolls(page: Page): Promise<string[]> {
  return page.evaluate(scrollersOf, RANKED_LISTS);
}

// Everything the owner must not meet in the page or frame now; empty is a pass.
export async function unwantedScroll(target: Page | Frame): Promise<string[]> {
  // A frame that is just reloading has no body for a moment (a live match moves the page on).
  await target.waitForFunction(() => Boolean(document.body));
  return [
    ...(await target.evaluate(scrollersOf, RANKED_LISTS)),
    ...clippedFrom(await target.evaluate(nodesOf, RANKED_LISTS)),
    ...(await target.evaluate(drumOverCaption)),
  ];
}
