# The played match (kit K171, K172; kit v0.61.0)

The kit's proof that a game looks right is a played match: a demo match with the hard cases, watched by the owner and
by `playMatch` (kit HANDBOOK "How we check" and "The played match"). This file holds what Bingo provides for it.

## The demo match

`apps/server/src/dev/demoMatch.ts`, development only (`POST /api/v1/dev/demo-match`; not in the production bundle).

- A royale of its own short rules (`demoRuleset`), timed draws at the shortest interval (5.5 s) and timed pauses, so
  it runs from the start to the final result by itself (about eight minutes).
- All 30 seats taken: the caller, `dev-player-1` and 28 made-up players with names of the longest allowed length
  (24 characters, `Demo_…`). All but the caller mark by themselves.
- The caller's row is last: no number is marked for them, so untouched they score nothing, are cut in the
  first cut and watch four cards. Every card has its four season badges.
- Forced: 36 draws before the first cut (70 % stay) and a Winter shield that saves 30 places below the cut, so someone
  is saved; five patterns in the elimination; a final.
- Left to chance: whether `dev-player-1` survives the cuts.
- Made-up data only. Nothing counts for the leaderboard, nothing is listed on the website.

### The button

On a development server: sign in as the host ("Dev sign-in"), open "Test a match", press **Start the demo match**. The
match opens by itself. The production build (and so the owner's preview with `SBR_PREVIEW_PROD=1`) has no "Test a
match" page.

## The played match (`pnpm play`)

`e2e/play.spec.ts` (config `e2e/play.config.ts`) runs the kit's `playMatch` against the test server:

- Roles: `host` (the host's console), `player` (`dev-player-1`), `out` (the caller, cut in the first cut) and
  `spectator` (`dev-player-3`).
- Phases: lobby, qualification, pause, elimination, final, result.
- Windows: the kit's day set (1280x630 and 1279x663 at 150 %, 390x844), or `SK_PLAY_SET=night`. Animations on.
- The pictures go to `SK_PLAY_OUT`, else the folder of the kit's entry in `package.json` (`sbr-review/play-latest` in the
  home folder): the kit's one rule, `playOutFolder`, which `playMatch` uses itself; Bingo has no copy of it. Only the last
  run's are kept.
- The script watches for up to 25 minutes (the kit's 15 ended a run before the result on a slow machine).
- Each run is compared with the run before by the kit (`compare.md`; a NEW finding fails the run;
  docs/HOW-TO-CHECK.md).
- Nightly on master: `.github/workflows/play.yml` calls the kit's `play.yml` once for each mode (below), each in four parts,
  each part its own match; the pictures are kept one day. A schedule runs from master only, so it starts after the merge.

### The two modes

`SBR_PLAY_MODE` (`e2e/playMode.ts`) is `standalone` (the default) or `website`; `play.yml` runs both, as the matrix of its
one job, so one dispatch plays the match in both:

- `standalone`: the test server and the player client of the browser tests; a role signs in by the development quick sign-in
  and the host presses "Start the demo match" on "Test a match". Jobs: `play (standalone) / played match (part 1/4 … 4/4)`.
- `website`: the game in website mode under `/games/bingo/` behind the kit's stand-in of the website, on the player client's
  port (the kit measures one fixed port), with its production client and a database of its own. The roles are members of the
  stand-in (the host may host; `dev-player-1`, whom the demo match seats by that name, so the website's account is the
  seated player; a watcher the match does not seat) and the demo match is asked of the development route (the production
  client has no "Test a match" page). Jobs: `play (website) / played match (part 1/4 … 4/4)`.

The script, the phases, the windows and the recordings are the same; only the way in differs. Before 2027-01-01 the nightly
run played the standalone mode only (run 53075680457: four parts, all `pnpm play` against the player client); the website
mode was seen by the sweep and the browser suite, not by a played match.

## The screens it records (kit K319)

`playMatch` is also given a `ScreenRecorder` (`e2e/playScreens.ts`): the data a screen is drawn from, read from the live
page. The game side is `apps/web/src/bench/shown.ts`: `MatchBody` (the match screen without its live hook) registers what
it shows under a name (`waiting`, `cancelled`, `arena`, `spectator`, `interlude`, `result`) and `window.__game.read(name)` returns it as plain JSON (ids cut to 8 characters,
since the kit's `parseRecording` refuses secrets and long tokens). The bench page (`apps/web/bench.html`, development
server only, `src/bench/main.tsx`) draws a recording with the same `AppFrame` and `MatchBody` the live page uses, so a
screen can be drawn without a match. The recordings of the six screens are checked in (`apps/web/src/bench/recordings/`); the baseline draws them in every window (docs/HOW-TO-CHECK.md "The baseline").

Two rules keep the bench true: the drum turns by time, so its SVG carries `data-sk-volatile` (the kit paints it magenta in
both pictures); and the proof (`e2e/benchProof.spec.ts`, docs/HOW-TO-CHECK.md "The screen bench") takes the bench first and
the live screen second: with the live screen first, the brand emblem was resampled differently in 1555 pixels of the wide
picture (cause not proven; the phone pictures were equal either way). The proof does not run in the browser suite (`SBR_BENCH=1`).

## Parts that move (`data-sk-motion`)

`playMatch` takes a frame sequence when a part starts to carry the attribute. It is there only while the part moves:

| Part               | Marked                            | Where              |
| ------------------ | --------------------------------- | ------------------ |
| The flying ball    | from the draw until it has landed | `ArenaBall.tsx`    |
| The drum           | while it spins fast               | `useDrumMotion.ts` |
| "Pattern won" pill | its 2.4 s                         | `PatternWon.tsx`   |
| Rain of a win      | while it falls                    | `BallRain.tsx`     |
| Speed-window bar   | from the landing for the window   | `CurrentBall.tsx`  |
| Watched cards      | while they fade in at a new order | `useSettle.ts`     |
| A standings row    | while it slides up, 1.2 s         | `RankRow.tsx`      |

Under reduced motion the drum, the bar and a row are not marked, nothing glides and no rain is made. The endless
pulses (`look-pulse`, `look-breathe`) are not marked: a part that is always marked never starts a new sequence. Short
one-shot effects (the 0.55 s drop on a card, the 180 ms pop) are below what `playMatch` can catch reliably and are not
marked.

## Where Bingo's own parts stop shrinking or growing

The list: [arena-look.md](arena-look.md) "Where a part stops shrinking or growing".
