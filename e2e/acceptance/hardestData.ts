/**
 * @file   e2e/acceptance/hardestData.ts
 * @module e2e/acceptance
 * @brief  The sweep's fixed data: the hardest there is (owner decision of 2026-12-17).
 *
 * Responsibility: every title as long as a title may be (60) and a whole sentence (no word cut by the data), every website member's name as long as
 *                 a display name may be (24) with all three Discord steps in the header (`STEPS`), so two
 *                 nights' looks compare the same, worst content.
 *                 A case the nightly random match finds is added here; the set stays small. Checked
 *                 by apps/server/src/sweepData.test.ts.
 * Used by:        ./fitAudit.spec, ../previewMatches, ../reviewFixtures, ../reviewPictures, ../reviewScreens
 * Spec:           docs/HOW-TO-CHECK.md "The sweep"
 */
export const TITLES = {
  audit: 'Fit audit: the longest title a match of this kind may carry.',
  second: 'Sweep second: the longest title a match of this kind may do.',
  classic: 'Fit audit classic: the longest title a match may carry here.',
  royale: 'Sweep royale: the longest title a match of this kind may be.',
  webClassic: 'Sweep classic: the longest title any match of this kind has.',
  divider: 'Sweep divider: the longest title this kind of match may own.',
} as const;

// The header's worst case: all three of a member's Discord steps.
export const STEPS = (
  [
    ['holder', 'Golden', 'a'],
    ['farmer', 'Farmer Bronze', 'b'],
    ['investor', 'Level 2 Investor', 'c'],
  ] as const
).map(([ladder, name, hex]) => ({
  ladder,
  name,
  icon: `/media/step-icons/${hex.repeat(32)}.webp`,
}));

export const MEMBERS = [
  [9101, 'Sweep_Host_Bartholomewus'],
  [9102, 'Sweep_Player_Maximiliane'],
  [9103, 'Sweep_Watcher_Theodosius'],
] as const;
