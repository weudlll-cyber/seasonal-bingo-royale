/**
 * @file   apps/web/src/game/InterludeCards.tsx
 * @module web/game
 * @brief  The body of one recap card in the interlude between royale rounds (D20).
 *
 * Responsibility: what each card shows of the server's recap: the top three on the podium
 *                 with their points in the round; the biggest climber as a standings row
 *                 ("up from #6 to #2"); the cut — how many are out, up to eight names and
 *                 "and N more", the Winter shield's saves; Season Complete with the four
 *                 season marks (./SeasonSet) and the fastest tapper; the round's facts. The viewer's own
 *                 name is highlighted. Texts come from ./labels; nothing is computed here. The
 *                 recap's top three carry no seasons (the recap has points only), so its podium
 *                 shows none. In the wide form (owner decision of 2026-11-28) the top three
 *                 are dense standings rows, the cut names all the server's names, and the cut's
 *                 count leads its card (./Interlude); the climber's row alone says the name and
 *                 the places (owner answer of 2026-12-15).
 * Depends on:     react, @sbr/contracts (types), @seasonal/kit/react (Podium), ../components/PlayerRanking, ../components/podium.css,
 *                 ../components/SeasonIcon, ../components/SeasonSet, ../types, ./labels
 * Used by:        ./Interlude
 * Spec:           docs/spec/01-game-design.md §7 (D20), §13
 */
import type { RoundRecap } from '@sbr/contracts';
import { Podium } from '@seasonal/kit/react';
import type { ReactElement } from 'react';

import '../components/podium.css';
import { PlayerBust } from '../components/PlayerFigure.js';
import { PlayerRanking } from '../components/PlayerRanking.js';
import { SeasonIcon } from '../components/SeasonIcon.js';
import { SeasonSet } from '../components/SeasonSet.js';
import { SEASON_NAMES } from '../types.js';
import {
  climberLine,
  cutOutLine,
  factsLine,
  fastestLine,
  moreLine,
  nameList,
  seasonCompleteLine,
  shieldSavedLine,
  type RecapCard,
} from './labels.js';

// The podium's steps in season colours: first autumn, second winter, third spring.
const PODIUM_TONES = ['autumn', 'winter', 'spring'] as const;

interface CardProps {
  readonly recap: RoundRecap;
  // The viewer's name as the recap writes it; null for the host and spectators.
  readonly me: string | null;
  readonly compact?: boolean;
}

export function RecapCardBody({ card, ...props }: CardProps & { readonly card: RecapCard }) {
  switch (card) {
    case 'top':
      return <TopCard {...props} />;
    case 'climber':
      return <ClimberCard {...props} />;
    case 'cut':
      return <CutCard {...props} />;
    case 'seasons':
      return <SeasonsCard {...props} />;
    case 'facts':
      return (
        <p className="interlude-facts">
          {factsLine(props.recap.facts.numbersDrawn, props.recap.facts.playersLeft)}
        </p>
      );
  }
}

function TopCard({ recap, me, compact }: CardProps): ReactElement {
  const top = recap.top ?? [];
  const own = me ?? undefined;
  const attrs = (i: number) => ({
    'data-testid': `recap-top-${String(i + 1)}`,
    'data-points': top[i]?.points ?? 0,
  });
  if (compact) {
    const rows = top.map((s, i) => ({
      key: s.name,
      place: i + 1,
      name: s.name,
      note: `${String(s.points)} pts`,
      seasons: null,
      attrs: attrs(i),
    }));
    return <PlayerRanking rows={rows} own={own} label="Top three" scroll={false} />;
  }
  // The first place laughs; the kit's cheer of the viewer's step is off (its motion is not marked).
  const placed = top.map((s, i) => ({
    key: s.name,
    place: i + 1,
    name: s.name,
    figure: <PlayerBust name={s.name} happy={i === 0} />,
    note: `${String(s.points)} pts`,
    tone: PODIUM_TONES[i] ?? 'spring',
    attrs: attrs(i),
  }));
  return (
    <Podium
      className="recap-podium"
      placed={placed}
      label="Top three"
      cheer={false}
      {...(own === undefined ? {} : { own })}
    />
  );
}

function ClimberCard({ recap, me }: CardProps): ReactElement | null {
  const c = recap.climber;
  if (c === undefined) return null;
  const row = {
    key: c.name,
    place: c.to,
    name: c.name,
    note: climberLine(c.from, c.to),
    seasons: null,
    attrs: { 'data-testid': 'recap-climber' },
  };
  return (
    <PlayerRanking rows={[row]} own={me ?? undefined} label="Biggest climber" scroll={false} />
  );
}

function CutCard({ recap, me, compact }: CardProps): ReactElement | null {
  const cut = recap.cut;
  if (cut === undefined) return null;
  return (
    <div className="sbr-stack">
      {cut.outCount > 0 && !compact ? (
        <p className="interlude-lead">{cutOutLine(cut.outCount)}</p>
      ) : null}
      {cut.out.length === 0 ? null : <CutNames cut={cut} me={me} />}
      {cut.saved.length > 0 ? (
        <p data-testid="recap-saved">
          <SeasonIcon season="winter" size="1.1rem" onColor /> {shieldSavedLine(cut.saved)}
        </p>
      ) : null}
    </div>
  );
}

// The names the server sent (up to eight, the viewer's own among them) and, under them, how many
// more are out.
function CutNames({
  cut,
  me,
}: {
  readonly cut: NonNullable<RoundRecap['cut']>;
  readonly me: string | null;
}): ReactElement {
  const more = cut.outCount - cut.out.length;
  return (
    <ul className="interlude-names" data-testid="recap-out">
      {cut.out.map((name) => (
        <li
          key={name}
          className={name === me ? 'is-own' : undefined}
          data-sk-own={name === me ? '' : undefined}
        >
          {name}
        </li>
      ))}
      {more > 0 ? <li className="sbr-muted">{moreLine(more)}</li> : null}
    </ul>
  );
}

function SeasonsCard({ recap }: CardProps): ReactElement {
  const fastest = recap.fastest;
  return (
    <div className="sbr-stack">
      {recap.seasonComplete === undefined ? null : (
        // One line however many completed them, the four season icons once.
        <p data-testid="recap-season-complete">
          <SeasonSet seasons={SEASON_NAMES} /> {seasonCompleteLine(nameList(recap.seasonComplete))}
        </p>
      )}
      {fastest === undefined ? null : (
        <p data-testid="recap-fastest">
          {fastestLine(fastest.name, fastest.averageMs, fastest.taps)}
        </p>
      )}
    </div>
  );
}
