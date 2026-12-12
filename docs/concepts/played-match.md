# The played match (kit K171, K172; kit v0.61.0)

The kit's proof that a game looks right is a played match: a demo match with the hard cases, watched by the owner and,
nightly, by `playMatch` (kit HANDBOOK "How we check" and "The played match"). This file holds what Bingo provides for
it.

## The demo match

`apps/server/src/dev/demoMatch.ts`, development only (`POST /api/v1/dev/demo-match`; not in the production bundle).

- A royale with the fast test rules, timed draws and a timed pause, so it runs from the start to the final result by
  itself (seen 2026-12-12 on the test server: 33 draws, three stages).
- 28 of 30 seats taken: the caller and 27 made-up players with names of the longest allowed length (24 characters,
  `Demo_…`), who mark by themselves. Two seats stay free for further player roles during the start countdown.
- The caller's row is last and pinned: no number is marked for them, so untouched they score nothing, are cut and
  watch the rest.
- Made-up data only. Nothing counts for the leaderboard, nothing is listed on the website.

### The button

On a development server: sign in as the host ("Dev sign-in"), open "Test a match", press **Start the demo match**. The
match opens by itself. The production build (and so the owner's preview with `SBR_PREVIEW_PROD=1`) has no "Test a
match" page.

## Waits for Mini Games' first run

`e2e/play.spec.ts` with `playMatch`, the `play` script and the nightly workflow calling the kit's `play.yml@v0.61.0`
are built after Mini's first run, with what it learned (planner's note of 2026-12-12).
