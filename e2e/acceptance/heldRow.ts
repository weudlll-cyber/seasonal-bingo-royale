/**
 * @file   e2e/acceptance/heldRow.ts
 * @module e2e/acceptance
 * @brief  The held own row as an edge of a list's visible area, for the measuring tools.
 *
 * Responsibility: the kit holds the viewer's own row (`.sk-scroll-box [data-sk-own]`) at an edge of
 *                 its list, opaque, over the rows that scroll under it. So a row's seen part is its
 *                 part inside the box minus the held row, the same as the box's own edge cuts it.
 *                 `outsideHeld` is that subtraction on boxes. It is pure and uses nothing outside
 *                 itself: the fit probe serialises it into the page (./fitProbe), the layout checks
 *                 call it in Node (../layoutChecks).
 * Depends on:     nothing
 * Used by:        ./fitProbe, ../layoutChecks
 * Spec:           docs/concepts/arena-look.md "A list is the kit's scroll box"
 */
export interface HeldBox {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

// The pieces of `r` that no held row lies over (none when it lies wholly under one).
export function outsideHeld(r: HeldBox, held: readonly HeldBox[]): HeldBox[] {
  let rest: HeldBox[] = [r];
  for (const h of held) {
    rest = rest.flatMap((p) => {
      const o = {
        top: Math.max(p.top, h.top),
        left: Math.max(p.left, h.left),
        bottom: Math.min(p.bottom, h.bottom),
        right: Math.min(p.right, h.right),
      };
      if (o.right <= o.left || o.bottom <= o.top) return [p];
      const pieces: HeldBox[] = [];
      if (p.top < o.top) pieces.push({ top: p.top, left: p.left, bottom: o.top, right: p.right });
      if (o.bottom < p.bottom)
        pieces.push({ top: o.bottom, left: p.left, bottom: p.bottom, right: p.right });
      if (p.left < o.left)
        pieces.push({ top: o.top, left: p.left, bottom: o.bottom, right: o.left });
      if (o.right < p.right)
        pieces.push({ top: o.top, left: o.right, bottom: o.bottom, right: p.right });
      return pieces;
    });
  }
  return rest;
}
