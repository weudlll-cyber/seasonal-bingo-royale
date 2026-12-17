/**
 * @file   e2e/acceptance/hardestData.ts
 * @module e2e/acceptance
 * @brief  The sweep's fixed data: the hardest there is (owner decision of 2026-12-17).
 *
 * Responsibility: every title as long as a title may be (60), every website member's name as long as
 *                 a display name may be (24), so two nights' looks compare the same, worst content.
 *                 A case the nightly random match finds is added here; the set stays small. Checked
 *                 by apps/server/src/sweepData.test.ts.
 * Used by:        ./fitAudit.spec.ts
 * Spec:           docs/HOW-TO-CHECK.md "Fixed and random data"
 */
export const TITLES = {
  audit: 'Fit audit: the longest title a match of this kind may carry.',
  second: 'Sweep second: the longest title a match of this kind may car',
  classic: 'Fit audit classic: the longest title a match of this kind ma',
  royale: 'Sweep royale: the longest title a match of this kind may car',
  webClassic: 'Sweep classic: the longest title a match of this kind may ca',
  divider: 'Sweep divider: the longest title a match of this kind may ca',
} as const;

export const MEMBERS = [
  [9101, 'Sweep_Host_Bartholomewus'],
  [9102, 'Sweep_Player_Maximiliane'],
  [9103, 'Sweep_Watcher_Theodosius'],
] as const;
