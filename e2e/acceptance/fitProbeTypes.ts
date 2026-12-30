/**
 * @file   e2e/acceptance/fitProbeTypes.ts
 * @module e2e/acceptance
 * @brief  What one in-page fit measurement reports.
 *
 * Responsibility: the shapes only; the measuring is ./fitProbe.
 * Depends on:     nothing
 * Used by:        ./fitProbe
 * Spec:           docs/HOW-TO-CHECK.md "The sweep"
 */
export interface TextHit {
  readonly sel: string;
  readonly px: number;
  readonly text: string;
}

export interface Probe {
  readonly scale: number;
  readonly view: { readonly width: number; readonly height: number };
  readonly pageScroll: boolean;
  readonly hScroll: boolean;
  // The top bar's height as a share of the window (it takes room from every screen).
  readonly headerShare: number;
  readonly smallText: readonly TextHit[];
  readonly smallCells: readonly TextHit[];
  readonly cut: readonly { sel: string; by: string; text: string }[];
  readonly outside: readonly { sel: string; left: number; right: number }[];
  readonly overlaps: readonly { a: string; b: string }[];
}
