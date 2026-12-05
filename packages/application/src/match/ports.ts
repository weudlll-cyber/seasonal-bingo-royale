/**
 * @file   packages/application/src/match/ports.ts
 * @module application/match
 * @brief  Ports of the live match engine: store, scheduler, event bus, clock, maintenance (02 §3, §5).
 *
 * Responsibility: the shapes the engine needs from the outside world. The server adapts
 *                 them to PostgreSQL (event log, projections, scheduled_actions) and to the
 *                 WebSocket gateway; tests can use in-memory fakes. No I/O here.
 * Depends on:     @sbr/contracts, @sbr/domain (types)
 * Used by:        ./engine, apps/server/src/match/*, ../index, ./create, ./fakes, ./flow,
 *                 ./runner, ./startRules
 * Spec:           docs/spec/02-software-architecture.md §3, §5.2–§5.4
 */
import type { QuietHours, Ruleset } from '@sbr/contracts';
import type { DomainEvent, GameType, MarkingMode, MatchState, MissedNumbers } from '@sbr/domain';

export type DrawMode = 'auto' | 'host';
export type MatchStatus = 'lobby' | 'running' | 'finished' | 'aborted';

// The pause between royale rounds (D14): wait the given time, or until the host starts
// the next round.
export type RoundPause = { readonly kind: 'wait'; readonly ms: number } | { readonly kind: 'host' };

// What the starter chose at creation (05 §2.3, 11 §3.2); draw mode and interval change
// during play (D8).
export interface MatchSettings {
  readonly markingMode: MarkingMode;
  readonly missedNumbers: MissedNumbers;
  readonly drawMode: DrawMode;
  readonly drawIntervalMs: number;
  readonly roundPause: RoundPause;
  readonly startRule: StartRule;
  // Asynchronous matches (01 §5): no timed draws inside the quiet hours of the match's
  // IANA time zone; null without quiet hours (always for realtime).
  readonly quietHours: QuietHours | null;
  readonly timeZone: string;
}

// How a match starts (01 §7.6, D16): the host presses Start; a set time, announced, at
// which the match starts itself only with `auto` on (the host may always start it); or
// when every place is taken. Each with the same countdown before the first round.
export type StartRule =
  | { readonly kind: 'host' }
  | { readonly kind: 'at'; readonly at: number; readonly auto: boolean }
  | { readonly kind: 'whenFull' };

export interface MatchRecord {
  readonly id: string;
  readonly code: string;
  readonly title: string;
  readonly gameType: GameType;
  readonly rulesetName: string;
  readonly ruleset: Ruleset;
  readonly status: MatchStatus;
  readonly maxPlayers: number;
  readonly prizes: readonly string[];
  readonly countsForLeaderboard: boolean;
  // Listed on the Seasonal Entertainment website while the sign-up is open (D50).
  readonly showOnWebsite: boolean;
  // A test round (K139): started while the website shows the game as "Coming soon". Set at
  // creation, never changed; it counts nowhere and only testers, hosts and admins see it.
  readonly testRound: boolean;
  readonly settings: MatchSettings;
  readonly createdBy: string | null;
  readonly startsAt: number | null;
  // When an asynchronous lobby closes (D31, D33): the announced start time, else the
  // ruleset's window after creation; null for realtime matches (./startRules lobbyClosesAt).
  readonly lobbyClosesAt: number | null;
}

export interface NewMatchRecord extends Omit<MatchRecord, 'status' | 'startsAt'> {
  readonly seed: Uint8Array;
}

export interface StoredEvent {
  readonly seq: number;
  readonly event: DomainEvent;
  readonly occurredAt: number;
}

// A match rebuilt from its snapshot and event tail, plus the time of every draw of the
// current round (the speed bonus and the missed-number delay run from it).
export interface LoadedMatch {
  readonly record: MatchRecord;
  readonly state: MatchState;
  readonly seq: number;
  readonly drawTimes: readonly number[];
}

// How a batch's marks came about, for the marks projection (04 §3.3): tapped or marked by
// the game, and each tap's speed bonus by markKey (none: 0).
export interface MarkContext {
  readonly source: 'manual' | 'auto';
  readonly speedBonuses?: ReadonlyMap<string, number>;
}

// The key of one marked cell in MarkContext.speedBonuses.
export const markKey = (accountId: string, cardIndex: number, cellIndex: number): string =>
  `${accountId}:${String(cardIndex)}:${String(cellIndex)}`;

export interface AppendInput {
  readonly matchId: string;
  readonly expectedSeq: number;
  readonly events: readonly DomainEvent[];
  readonly stateAfter: MatchState;
  readonly at: number;
  readonly actorAccountId: string | null;
  readonly mark: MarkContext | null;
}

export interface MatchStore {
  insert(record: NewMatchRecord): Promise<void>;
  load(matchId: string): Promise<LoadedMatch | null>;
  // Appends in one transaction with the projections; throws when another writer won.
  append(input: AppendInput): Promise<readonly StoredEvent[]>;
  setStatus(
    matchId: string,
    status: MatchStatus,
    extra?: { readonly startsAt?: number },
  ): Promise<void>;
  setDrawControl(matchId: string, drawMode: DrawMode, drawIntervalMs: number): Promise<void>;
  // The host switches the automatic start on or off (D16).
  setStartRule(matchId: string, rule: StartRule): Promise<void>;
  // The host shows the open sign-up on the website or not (D50).
  setShowOnWebsite(matchId: string, show: boolean): Promise<void>;
}

export type ActionKind =
  | 'start_match'
  | 'start_round'
  | 'draw'
  | 'close_speed_window'
  | 'auto_mark'
  // At the announced start time: start if enough players (D16); also a start held by
  // maintenance, checked again until maintenance is off (D22).
  | 'auto_start'
  // An asynchronous lobby's window is over: start or cancel (D31).
  | 'lobby_close';

export interface ScheduledAction {
  readonly matchId: string;
  readonly kind: ActionKind;
  readonly dueAt: number;
  readonly drawIndex?: number;
  // Asynchronous timed draws: when the draw was planned, carried to its window close, so
  // the draws missed during downtime are caught up (06 §6, ./asyncCadence).
  readonly plannedAt?: number;
}

export interface Scheduler {
  schedule(action: ScheduledAction): Promise<void>;
  // Drops the pending actions of a kind (all kinds when omitted), e.g. draws in host mode.
  cancel(matchId: string, kind?: ActionKind): Promise<void>;
}

export interface MatchEventBus {
  publish(matchId: string, events: readonly StoredEvent[]): void;
  // The match record changed outside the event log: status, start time, draw control.
  changed(record: MatchRecord): void;
}

// The time (epoch ms) as one match sees it. Production ignores the id; the development
// time travel moves single matches ahead (apps/server/src/dev/devClock).
export interface Clock {
  now(matchId?: string): number;
}

// `sbr maintenance on`: null while maintenance is off; the operator's reason, if any (D22).
export type MaintenanceReader = () => { readonly reason: string | null } | null;
