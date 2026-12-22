/**
 * @file   apps/web/src/components/FinalPlacement.tsx
 * @module web
 * @brief  The final placement: one list of ranked rows, a small medal before the first three.
 *
 * Responsibility: every place as a plain row with a thin divider between rows (top 20 unless
 *                 changed in "Screens and texts", plus the owner's row; owner decision of
 *                 2026-12-06, evening: no frame, no coloured bars, no repeated "You finished"
 *                 line: the place stands big in the player's own status); places 1-3 wear a small
 *                 glossy gold, silver or bronze medal before the name. Royale shows points and
 *                 seasons, eliminated dimmed with
 *                 "out" below a divider, ranked by when they went out, with the cut and points
 *                 then (01 §7.5, D23); classic ranks by prizes (01 §3a.2). One line states how
 *                 places are decided. No reveal: Bingo reveals nothing beyond its placings (the card
 *                 and the draws are on the screen). Names link to profiles when `profileHref` is
 *                 passed. The kit's `ResultFrame` carries it as a dense panel (`panel={{ level: 3 }}`,
 *                 `dense`, K93; `frameless`, K144, so no card look); ./results.css styles Bingo's
 *                 content.
 *                 In the wide form (owner decisions of 2026-11-28 and 2026-11-30) the list
 *                 scrolls in a box of its own with a "More below" sign, the own row pinned at its
 *                 foot while out of view (the kit's `data-sk-own-pin`), and the line on how
 *                 places are decided stands under it, always in view; its markup is Bingo's
 *                 own, in the frame's classes, so the kit's fit does not count the whole
 *                 list (`WidePlacement`, 2026-12-10).
 * Depends on:     react, @seasonal/kit/react (ResultFrame, ScrollBox, useLeastRows), ./Podium, ./RankRow, ./Playback
 *                 (props), ../game/labels, ../playback, ../shell/session (useScreens), ../types,
 *                 ./results.css
 * Used by:        ./Playback, ../game/ArenaNotice, ../game/WideArena, ../host/HostConsole,
 *                 ../host/WideConsole
 * Spec:           docs/spec/01-game-design.md §3a.2, §7.5, §13
 */
import { ResultFrame, ScrollBox, useLeastRows } from '@seasonal/kit/react';
import type { CSSProperties, ReactElement, ReactNode } from 'react';

import type { PlaybackProps } from './Playback.js';
import { GroupLabel, noteFloor, RankRow, type ProfileHref } from './RankRow.js';
import { prizeName } from '../game/labels.js';
import type { PlaybackView, PlayerView } from '../playback.js';
import type { QuickTestResult, Season } from '../types.js';
import { useScreens } from '../shell/session.js';
import './results.css';

type Placed = QuickTestResult['players'][number];

export function FinalPlacement({
  result,
  view,
  profileHref,
  wide = false,
  ruleApart = false,
}: PlaybackProps & {
  readonly profileHref?: ProfileHref | undefined;
  readonly wide?: boolean;
  // The wide list alone: its caller puts the rules line (`PlacementRule`) elsewhere.
  readonly ruleApart?: boolean;
}): ReactElement {
  const rows = useScreens().finalPlacementRows;
  const byId = new Map(view.standings.map((p) => [p.accountId, p]));
  const sorted = [...result.players].sort((a, b) => a.place - b.place);
  const shown = sorted.filter((p, i) => p.place <= 3 || i < rows || p.isOwner);
  const row = (p: Placed) => ({
    ...rowFacts(result, view, byId.get(p.accountId), p),
    href: profileHref?.(p.accountId) ?? null,
  });
  const rule = <PlacementRule gameType={result.gameType} />;
  const placings = <RankRows shown={shown} result={result} byId={byId} row={row} />;
  const own = shown.find((p) => p.isOwner);
  return wide ? (
    <WidePlacement
      rule={ruleApart ? null : rule}
      pin={
        own === undefined ? null : (
          <RankRows shown={shown} only={own} result={result} byId={byId} row={row} />
        )
      }
    >
      {placings}
    </WidePlacement>
  ) : (
    <ResultFrame
      game="bingo"
      panel={{ level: 3 }}
      // One card of small padding, the headline on one row with its lines (K93); no frame around
      // the parts (kit v0.54.0, K144).
      dense
      frameless
      headline="Final placement"
      lines={rule}
      placings={placings}
      // Not fitted (a panel keeps its height), so the signature only names the placings.
      signature={sorted.map((p) => `${p.accountId}:${String(p.place)}`).join(' ')}
    />
  );
}

// The first places a wide result keeps in sight (owner decision of 2026-11-24).
const LEAST_PLACES = 7;

// The wide screens: the list is Bingo's own markup in a scrolling box, in the frame's classes and
// attributes (the same look; the sweep's floor of 7 places reads `.sk-result-first`). The kit's
// `ResultFrame` marks its first part as a fixed part of the fit and the fit counts a fixed part
// whole even inside a scrolling box, so 20 places could not fit and the screen scrolled at its
// floor (kit v0.60, `fitScrolls`, 2026-12-10). Here the list only scrolls; the fit does not count
// it, and the rule and the buttons under it keep their place (./game/wideFloors.css).
function WidePlacement({
  rule,
  pin,
  children,
}: {
  readonly rule: ReactElement | null;
  // The viewer's row again, which the kit shows while the list has the row itself out of view.
  readonly pin: ReactElement | null;
  readonly children: ReactElement;
}): ReactElement {
  const slot = useLeastRows<HTMLDivElement>(LEAST_PLACES);
  return (
    <>
      {/* The slot holds the floor of places, so the box inside is free to be cut to whole rows. */}
      <div ref={slot} className="final-slot">
        <ScrollBox
          className="final-list"
          role="region"
          aria-label="Final placement"
          tabIndex={0}
          wholeRows
        >
          <section
            className="sk-result"
            data-testid="result"
            data-sk-layout="list"
            data-sk-variant="panel"
            data-sk-reveal="none"
            data-sk-density="dense"
            data-sk-frame="none"
          >
            <div className="sk-result-first" data-testid="result-first">
              <header className="sk-result-head">
                <h3>Final placement</h3>
              </header>
              <div className="sk-result-places">{children}</div>
            </div>
          </section>
          {pin}
        </ScrollBox>
      </div>
      {rule}
    </>
  );
}

export function PlacementRule({
  gameType,
}: {
  readonly gameType: QuickTestResult['gameType'];
}): ReactElement {
  return (
    <p className="sbr-muted final-rule" data-testid="final-rule">
      {PLACEMENT_RULE[gameType === 'royale' ? 'royale' : 'classic']}
    </p>
  );
}

interface RankRowsProps {
  readonly shown: readonly Placed[];
  readonly result: QuickTestResult;
  readonly byId: ReadonlyMap<string, PlayerView>;
  readonly row: (p: Placed) => ReturnType<typeof rowFacts> & { readonly href: string | null };
  // The pinned copy: this row alone, in a list of the same columns.
  readonly only?: Placed;
}

// A royale player's seasons (podium and rows alike); null where seasons do not exist.
function seasonsOf(
  result: QuickTestResult,
  byId: ReadonlyMap<string, PlayerView>,
  p: Placed,
): readonly Season[] | null {
  return result.gameType === 'royale' ? (byId.get(p.accountId)?.seasons ?? []) : null;
}

// Every shown place as a ranked row, the first three with a medal; in a royale the players out
// below a divider (D23).
function RankRows({ shown, result, byId, row, only }: RankRowsProps): ReactElement {
  const firstOut = shown.findIndex((p) => byId.get(p.accountId)?.eliminated === true);
  return (
    <ol
      className="rank-list sk-dense-list"
      data-sk-own-pin={only === undefined ? undefined : 'bottom'}
      // The points as wide as the highest, so the season marks stand in one column.
      style={
        result.gameType === 'royale'
          ? ({ '--note-floor': noteFloor(shown.map((p) => p.points)) } as CSSProperties)
          : undefined
      }
    >
      {(only === undefined ? shown : [only]).map((p, i) => [
        i === firstOut && i > 0 ? (
          <GroupLabel key="out-divider" text="Out of the match" divider />
        ) : null,
        <RankRow
          key={p.accountId}
          rank={p.place}
          name={p.accountId}
          seasons={seasonsOf(result, byId, p)}
          own={p.isOwner}
          medal={p.place <= 3 ? p.place : undefined}
          {...row(p)}
          {...(only === undefined ? {} : { attrs: { 'data-testid': 'final-own-pin' } })}
        />,
      ])}
    </ol>
  );
}

// What one placed row shows: note, "out" and the test hooks.
function rowFacts(
  result: QuickTestResult,
  view: PlaybackView,
  player: PlayerView | undefined,
  p: Placed,
) {
  return {
    note: finalNote(result, view, player, p),
    out: player?.eliminated === true,
    // A royale out row says "out in cut K · P pts" itself (D23).
    outNoted: result.gameType === 'royale' && (player?.eliminatedCut ?? null) !== null,
    attrs: {
      'data-testid': `final-row-${String(p.place)}`,
      'data-place': p.place,
      'data-account': p.accountId,
    },
  };
}

// A number and its "pts" never break apart, however narrow the note.
function Points({ of }: { readonly of: number }): ReactElement {
  return <span className="note-points">{`${String(of)} pts`}</span>;
}

// Royale: points; a player out says the cut and the points at that moment (01 §7.5, D23).
// Classic types: the prizes won.
function finalNote(
  result: QuickTestResult,
  view: PlaybackView,
  player: PlayerView | undefined,
  p: Placed,
): ReactNode {
  if (result.gameType === 'royale') {
    const cut = player?.eliminatedCut ?? null;
    if (cut === null) return <Points of={p.points} />;
    return (
      <>
        {/* Where the note wraps, the dot ends the first line (a no-break space before it). */}
        {`out in cut ${String(cut)}\u00a0· `}
        <Points of={player?.outPoints ?? p.points} />
      </>
    );
  }
  const won = result.tickedPrizes.filter((k) =>
    view.prizeWinners[k]?.accountIds.includes(p.accountId),
  );
  return won.length === 0 ? 'no prize' : won.map(prizeName).join(', ');
}

// How places are decided, so a high score below a lower one makes sense (01 §7.5, §3a.2).
const PLACEMENT_RULE = {
  royale:
    'Places go by how far a player got: the final decides the top places, players out in an earlier cut rank lower, then points decide.',
  classic:
    'Places go by the most valuable prize won, then the number of prizes, then the marks on the card.',
} as const;
