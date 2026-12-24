/**
 * @file   packages/application/src/match/engine.ts
 * @module application/match
 * @brief  The live match engine: create, join, bots, start, draw control, marks, abort.
 *
 * Responsibility: match use cases on top of the domain lifecycle: create from the published default
 *                 ruleset of the game type and mode (./create); join while the lobby is open (dev
 *                 bots as non-tapping players); start after a countdown; scheduled actions via
 *                 ./flow; host draws in host mode (not before the timed interval, D13, nor in an
 *                 async match's quiet hours, 01 §5); start the next round when it waits (D14);
 *                 switch draw mode or interval anytime (D8, never below D12); taps via ./taps
 *                 (speed bonus from draw to arrival, waiting taps in one batch, 01 §6); `recover`
 *                 after a crash. All commands run through ./runner.
 * Depends on:     @sbr/domain, ./asyncCadence, ./ports, ./runner, ./flow, ./timing, ./taps,
 *                 ./startRules (set time, start when full), ./create
 * Used by:        apps/server (HTTP routes, WebSocket gateway, scheduler), ../index, ./fakes
 * Spec:           docs/spec/01-game-design.md §3–§8, §11; docs/spec/05-api-design.md §2.3; docs/spec/06-realtime-architecture.md §4–§6
 */
import type { Command } from '@sbr/domain';

import { quietUntil } from './asyncCadence.js';
import {
  canDraw,
  draw,
  firstTimedDraw,
  nextDrawAt,
  resumeMatch,
  runAction,
  startNextRound,
} from './flow.js';
import { stopMatch, type FlowDeps } from './flowCore.js';
import { modeAllowed, prizesFor, toNewMatch, type CreateMatchInput } from './create.js';
import type {
  Clock,
  DrawMode,
  LoadedMatch,
  MaintenanceReader,
  MatchEventBus,
  MatchRecord,
  MatchStore,
  ScheduledAction,
  Scheduler,
} from './ports.js';
import { MatchRunner } from './runner.js';
import { TapQueue, type TapBatchTiming } from './taps.js';
import {
  minPlayersOf,
  planAutoStart,
  planLobbyClose,
  scheduleStart,
  startHeld,
  startIfFull,
  startTimeValid,
} from './startRules.js';
import { withinDrawRange } from './timing.js';

export class MatchError extends Error {
  constructor(
    readonly code: string,
    // Shown with the code, e.g. the operator's maintenance reason.
    readonly reason: string | null = null,
  ) {
    super(code);
  }
}

// What the screens learn from the match's clock: maintenance holds its automatic start
// (D22); the quiet hours an asynchronous match is in end at this time (01 §5).
export interface ClockFacts {
  readonly startHeld: boolean;
  readonly quietUntil: number | null;
}

interface EngineDeps {
  readonly store: MatchStore;
  readonly scheduler: Scheduler;
  readonly bus: MatchEventBus;
  readonly clock: Clock;
  readonly maintenance: MaintenanceReader;
  readonly randomSeed: () => Uint8Array;
  readonly randomCode: () => string;
  // A new match's id (audit-3 G9: no global randomness in the application layer).
  readonly randomId: () => string;
  // Learns how each batch of taps went (the server's metrics, 12 §5).
  readonly onTapBatch?: (batch: TapBatchTiming) => void;
}

export class MatchEngine {
  readonly runner: MatchRunner;
  private readonly flow: FlowDeps;
  private readonly taps: TapQueue;

  constructor(private readonly deps: EngineDeps) {
    this.runner = new MatchRunner(deps.store, deps.bus, deps.clock);
    this.flow = {
      runner: this.runner,
      store: deps.store,
      scheduler: deps.scheduler,
      clock: deps.clock,
      maintenance: deps.maintenance,
    };
    this.taps = new TapQueue(this.runner, deps.clock, deps.onTapBatch);
  }

  async create(input: CreateMatchInput, createdBy: string | null): Promise<MatchRecord> {
    const prizes = prizesFor(input);
    if (prizes === null) throw new MatchError('INVALID_PRIZES');
    if (!modeAllowed(input)) throw new MatchError('ASYNC_ROYALE_ONLY');
    if (!startTimeValid(input.startRule, this.deps.clock.now())) {
      throw new MatchError('START_TIME_INVALID');
    }
    const created = toNewMatch(input, prizes, {
      id: this.deps.randomId(),
      code: this.deps.randomCode(),
      seed: this.deps.randomSeed(),
      createdBy,
      now: this.deps.clock.now(),
    });
    await this.deps.store.insert(created.record);
    await this.runner.apply(created.record.id, [created.openLobby]);
    // A set start time with the automatic start on, an async lobby's window (D16, D31).
    const opened = await this.runner.current(created.record.id);
    await planAutoStart(this.flow, opened);
    await planLobbyClose(this.flow, opened);
    return { ...created.record, status: 'lobby', startsAt: null };
  }

  // The console's "Start automatically at the start time", until the match starts (D16).
  setAutoStart(matchId: string, auto: boolean): Promise<MatchRecord> {
    return this.runner.serial(matchId, async () => {
      const m = await this.runner.current(matchId);
      const rule = m.record.settings.startRule;
      if (m.record.status !== 'lobby' || m.record.startsAt !== null) {
        throw new MatchError('MATCH_NOT_IN_LOBBY');
      }
      if (rule.kind !== 'at') throw new MatchError('NO_START_TIME');
      const settings = { ...m.record.settings, startRule: { ...rule, auto } };
      await this.deps.store.setStartRule(matchId, settings.startRule);
      this.runner.update(matchId, (x) => ({ ...x, record: { ...x.record, settings } }));
      await planAutoStart(this.flow, await this.runner.current(matchId));
      return { ...m.record, settings };
    });
  }

  // The host's "Show on the Seasonal Entertainment website" while the sign-up is open (D50).
  setShowOnWebsite(matchId: string, show: boolean): Promise<MatchRecord> {
    return this.runner.serial(matchId, async () => {
      const m = await this.runner.current(matchId);
      // The sign-up closes with the start countdown.
      if (m.record.status !== 'lobby' || m.record.startsAt !== null) {
        throw new MatchError('MATCH_NOT_IN_LOBBY');
      }
      // A test round is never listed on the website, whatever is asked (K139).
      if (m.record.testRound) return m.record;
      await this.deps.store.setShowOnWebsite(matchId, show);
      const record = { ...m.record, showOnWebsite: show };
      this.runner.update(matchId, (x) => ({ ...x, record }));
      return record;
    });
  }

  join(matchId: string, playerId: string, human: boolean, startsWhenFull = true): Promise<void> {
    return this.runner.serial(matchId, async () => {
      const m = await this.runner.current(matchId);
      if (m.record.status !== 'lobby' || m.state.phase !== 'lobby') {
        throw new MatchError('MATCH_NOT_IN_LOBBY');
      }
      if (m.state.players[playerId] !== undefined) return;
      if (m.state.playerOrder.length >= m.record.maxPlayers) throw new MatchError('MATCH_FULL');
      const joinedAt = this.deps.clock.now(matchId);
      const command: Command = human
        ? { type: 'joinMatch', accountId: playerId, joinedAt, human: true }
        : { type: 'joinMatch', accountId: playerId, joinedAt };
      await this.runner.apply(matchId, [command], { actorAccountId: human ? playerId : null });
      if (startsWhenFull) await startIfFull(this.flow, await this.runner.current(matchId));
    });
  }

  // Development only: fills the lobby up to `upTo` players with bots that mark on the draw. It only
  // fills: a full lobby does not start the match, not even under the start rule "when full"; the
  // host starts it (owner decision of 2026-12-06).
  async fillWithBots(matchId: string, upTo: number): Promise<void> {
    const m = await this.runner.current(matchId);
    const target = Math.min(upTo, m.record.maxPlayers);
    let n = m.state.playerOrder.filter((id) => id.startsWith('bot-')).length;
    for (let count = m.state.playerOrder.length; count < target; count += 1) {
      n += 1;
      await this.join(matchId, `bot-${String(n).padStart(2, '0')}`, false, false);
    }
  }

  // `maintenanceExempt`: the operator's load check starts its own match also while
  // maintenance is on (12 §5); nobody else does.
  start(matchId: string, countdownMs: number, maintenanceExempt = false): Promise<number> {
    return this.runner.serial(matchId, async () => {
      const m = await this.runner.current(matchId);
      if (m.record.status !== 'lobby') throw new MatchError('MATCH_NOT_IN_LOBBY');
      // The countdown already runs (audit M4): a second Start would schedule a second start.
      if (m.record.startsAt !== null) throw new MatchError('MATCH_STARTING');
      // D22: not while maintenance is on; the host sees the operator's reason.
      const maintenance = this.deps.maintenance();
      if (maintenance !== null && !maintenanceExempt) {
        throw new MatchError('MAINTENANCE', maintenance.reason);
      }
      if (m.state.playerOrder.length < minPlayersOf(m)) throw new MatchError('NOT_ENOUGH_PLAYERS');
      const startsAt = this.deps.clock.now(matchId) + countdownMs;
      await scheduleStart(this.flow, matchId, startsAt);
      return startsAt;
    });
  }

  // Called by the scheduler for every due action.
  handle(action: ScheduledAction): Promise<void> {
    return this.runner.serial(action.matchId, () => runAction(this.flow, action));
  }

  // Maintenance holds this match's automatic start right now (D22), for the screens.
  startHeld(m: LoadedMatch): boolean {
    return startHeld(m, this.deps.clock.now(m.record.id), this.deps.maintenance() !== null);
  }

  clockFacts(m: LoadedMatch): ClockFacts {
    return {
      startHeld: this.startHeld(m),
      quietUntil: quietUntil(m.record, this.deps.clock.now(m.record.id)),
    };
  }

  // At start-up: continues a match that stopped between a round end and its next step.
  recover(matchId: string): Promise<void> {
    return this.runner.serial(matchId, () => resumeMatch(this.flow, matchId));
  }

  drawNext(matchId: string): Promise<void> {
    return this.runner.serial(matchId, async () => {
      const m = await this.runner.current(matchId);
      if (m.record.settings.drawMode !== 'host') throw new MatchError('DRAW_MODE_AUTO');
      if (!canDraw(m)) throw new MatchError('DRAW_NOT_ALLOWED');
      const now = this.deps.clock.now(matchId);
      // D13: not before the next number would have come under timed draws.
      const unlocksAt = nextDrawAt(m);
      if (unlocksAt !== null && now < unlocksAt) throw new MatchError('DRAW_TOO_EARLY');
      // No draws inside an asynchronous match's quiet hours (01 §5).
      if (quietUntil(m.record, now) !== null) throw new MatchError('QUIET_HOURS');
      await draw(this.flow, matchId);
    });
  }

  // The host starts the next royale round when the match waits for it (D14), or ends a
  // timed pause early (D21).
  startNextRound(matchId: string): Promise<void> {
    return this.runner.serial(matchId, async () => {
      if (!(await startNextRound(this.flow, matchId))) throw new MatchError('NOT_WAITING_FOR_HOST');
    });
  }

  // Switch timed (`auto`) and host draws or change the seconds at any time (D8). Timed
  // draws resume one interval after the change (06 §4.2).
  setDrawControl(matchId: string, drawMode: DrawMode, intervalMs?: number): Promise<MatchRecord> {
    return this.runner.serial(matchId, async () => {
      const m = await this.runner.current(matchId);
      const windowMs = m.record.ruleset.marking.speedWindowMs;
      const drawIntervalMs = withinDrawRange(
        intervalMs ?? m.record.settings.drawIntervalMs,
        windowMs,
        m.record.settings.missedNumbers,
        m.record.ruleset.mode,
      );
      await this.deps.store.setDrawControl(matchId, drawMode, drawIntervalMs);
      const settings = { ...m.record.settings, drawMode, drawIntervalMs };
      this.runner.update(matchId, (x) => ({ ...x, record: { ...x.record, settings } }));
      await this.deps.scheduler.cancel(matchId, 'draw');
      if (drawMode === 'auto' && canDraw(m)) {
        const now = this.deps.clock.now(matchId);
        await this.deps.scheduler.schedule(firstTimedDraw({ ...m.record, settings }, now));
      }
      return { ...m.record, settings };
    });
  }

  // A tap: accepted when the domain marks the cell; the speed bonus runs from its draw to the
  // tap's arrival; taps waiting in the match's queue go in one batch (./taps).
  mark(matchId: string, playerId: string, cardIndex: number, cellIndex: number): Promise<boolean> {
    return this.taps.mark(matchId, playerId, cardIndex, cellIndex);
  }

  // Ends the match without a result: by its host, or by the system (D17).
  abort(matchId: string, reason: string, by: 'host' | 'system'): Promise<void> {
    return this.runner.serial(matchId, () => stopMatch(this.flow, matchId, reason, by));
  }
}
