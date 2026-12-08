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
 *                 In the wide form (owner decisions of 2026-11-28 and 2026-11-30) the frame
 *                 scrolls in a box of its own with a "More below" sign, and the line on how
 *                 places are decided stands under it, always in view.
 * Depends on:     react, @seasonal/kit/react (ResultFrame), ./Podium, ./RankRow, ./Playback
 *                 (props), ../game/labels, ../playback, ../shell/session (useScreens), ../types,
 *                 ./results.css
 * Used by:        ./Playback, ../game/ArenaNotice, ../game/WideArena, ../host/HostConsole,
 *                 ../host/WideConsole
 * Spec:           docs/spec/01-game-design.md §3a.2, §7.5, §13
 */
import { ResultFrame, ScrollBox } from '@seasonal/kit/react';
import type { ReactElement, ReactNode } from 'react';

import type { PlaybackProps } from './Playback.js';
import { GroupLabel, OutNote, RankRow, type ProfileHref } from './RankRow.js';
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
}: PlaybackProps & {
  readonly profileHref?: ProfileHref | undefined;
  readonly wide?: boolean;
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
  const frame = (
    <ResultFrame
      game="bingo"
      panel={{ level: 3 }}
      // One card of small padding, the headline on one row with its lines (K93); no frame around
      // the parts (kit v0.54.0, K144).
      dense
      frameless
      headline="Final placement"
      lines={wide ? null : rule}
      placings={<RankRows shown={shown} result={result} byId={byId} row={row} />}
      // Not fitted (a panel keeps its height), so the signature only names the placings.
      signature={sorted.map((p) => `${p.accountId}:${String(p.place)}`).join(' ')}
    />
  );
  return wide ? (
    <>
      <ScrollBox className="final-list" role="region" aria-label="Final placement" tabIndex={0}>
        {frame}
      </ScrollBox>
      {rule}
    </>
  ) : (
    frame
  );
}

function PlacementRule({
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
function RankRows({ shown, result, byId, row }: RankRowsProps): ReactElement {
  const firstOut = shown.findIndex((p) => byId.get(p.accountId)?.eliminated === true);
  return (
    <ol className="rank-list sk-dense-list">
      {shown.map((p, i) => [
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
    if (cut === null) return `${String(p.points)} pts`;
    return <OutNote cut={cut} points={player?.outPoints ?? p.points} />;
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
