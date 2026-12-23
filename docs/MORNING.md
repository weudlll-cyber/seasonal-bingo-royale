# Morning sheet — 2026-12-23 (part A; part B is added tonight)

The night of 2026-12-22/23 is in git history (merges `e4694dc`, `611a45d`, `6487d4d`, `61c6025`, `aa6efd8`; #98 stays open;
the own login is unreachable embedded, locked by `websiteLogin.integration.test.ts`).

## Part A

- CI of the `aa6efd8` merge (run 51261129868): `security`, `scan`, `changes`, `docs` passed; `verify`, `e2e`, `image` and
  `coverage-integration` were skipped (docs only); ZAP raised warnings, not blocking.
- The nine proposals: guests, the colour literals, `useSettle` and the reduced-motion `!important` stay (nothing to build); the
  colour test now covers the stylesheets (`noFixedColours.test.ts`); `results.css` is 299 lines; the 24 px control finding is
  gone from the sweep with kit v0.67.0, so no rule was needed. Not done: the kit-versus-website colour comparison and the
  stale-branch report.
- Renovate: only #98 (TypeScript 7) is open; it stays.
- Sweep on master with kit v0.67.0 (run 51306416945): BACKLOG "Findings of the fit and the played match" names each kit
  finding with screen, window, branch and commit. Two Bingo findings are open (below).
- Selectors naming kit internals: all 23 kit class and attribute names in the stylesheets exist in v0.67.0. Two batches were
  removed and compared at 1280x630@1.5 and 1279x663@1.5, both reverted: `shell.css` `#root.sk-docked-page > .shell-main`
  (the lobby lost 36 px and a line: worse) and `playerPills.css` `.sk-docked-main > .waiting.fit-window` (the waiting room's
  body no longer fills the screen: worse). The rest are Bingo's own rules for kit parts, each an owner decision. Removed:
  three custom properties nothing reads. No test was dropped.
- Final check at the three windows: 31 pictures viewed at full size, no new fault.
- Lines: code (no tests) 47,243 → CODE_AFTER; docs 6,952 → DOCS_AFTER.

## Open, with a proposal

1. 1024x600 16 px (not an owner window): the host console's grid is 969 px in a 952 px box (`.wide-grid--round`), and the
   result screens cut the player's name in the right column (`.wide-grid--result`). Proposal: end the name in "…" there and
   take one step of width from the host console's standings; needs your word because names never break (2026-12-06).
2. Phone standings (390x844): the pinned own row shows its first line above the sign, its figures line is under the sign.
   Proposal: a kit finding if the copy should stand whole above the sign; nothing built around it.
3. Three sign findings come from the kit's probe (absolute badges inside scrolled content). Proposal: judge them again after
   kit v0.67.1 (K220), which is not tagged yet.
