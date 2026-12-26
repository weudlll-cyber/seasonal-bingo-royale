/**
 * @file   apps/server/src/http/routes/matchInput.ts
 * @module server/http
 * @brief  Request bodies of the match routes and the HTTP answer to an engine error.
 *
 * Responsibility: the zod schema of POST /matches (05 §2.3, 11 §3.2: title, game type,
 *                 mode with quiet hours and time zone, prizes, draw mode and interval, missed
 *                 numbers, leaderboard switch, max players, pause between royale rounds, and
 *                 in development the fast test profile; the bounds from @sbr/contracts LIMITS,
 *                 which the session answer sends to the forms), its mapping to the engine's
 *                 CreateMatchInput (the preset's rules: ./startPresets), and the status code for each MatchError (404 unknown
 *                 match, 409 wrong phase or quiet hours, 503 maintenance, 422 the rest).
 * Depends on:     fastify, zod, @sbr/application, @sbr/contracts, ../../dev/fastRulesets
 * Used by:        ./matches, ./matchHost, ./admin
 * Spec:           docs/spec/05-api-design.md §2.3, §5; docs/spec/11-admin-panel.md §3.2
 */
import { isTimeZone, MatchError, MatchNotFound, type CreateMatchInput } from '@sbr/application';
import {
  ASYNC_DRAW_INTERVAL_MS,
  LIMITS,
  MAX_PRIZES,
  PrizeKeySchema,
  QuietHoursSchema,
  SPEEDS,
} from '@sbr/contracts';
import type { FastifyReply } from 'fastify';
import { z } from 'zod';

import { fastRuleset } from '../../dev/fastRulesets.js';

// Up to a day (async); the engine keeps it in the mode's range (01 §5, D12).
export const drawIntervalMsField = z
  .number()
  .int()
  .min(1)
  .max(ASYNC_DRAW_INTERVAL_MS.max)
  .optional();
// The reason of an abort, by the host or by an admin.
export const abortBody = z.object({ reason: z.string().trim().min(3).max(200) });

export const createBody = z.object({
  title: z.string().trim().min(1).max(LIMITS.titleMaxLength),
  gameType: z.enum(['royale', 'classicSeasons', 'classic']),
  // Asynchronous matches (01 §11; royale only, the engine refuses others): quiet hours
  // (null: none; left out: the ruleset's) in the starter's IANA time zone.
  mode: z.enum(['realtime', 'async']).optional(),
  quietHours: QuietHoursSchema.nullable().optional(),
  timeZone: z.string().max(64).refine(isTimeZone).optional(),
  // Each key and the list are capped (@sbr/contracts PrizeKeySchema, MAX_PRIZES).
  prizes: z.array(PrizeKeySchema).max(MAX_PRIZES).optional(),
  drawMode: z.enum(['auto', 'host']),
  drawIntervalMs: drawIntervalMsField,
  missedNumbers: z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('autoMarkAfter'),
      delayMs: z.number().int().min(LIMITS.missedDelayMs.min).max(LIMITS.missedDelayMs.max),
    }),
    z.object({ kind: z.literal('noAutoMark') }),
  ]),
  countsForLeaderboard: z.boolean().optional(),
  // Website mode only (the route ignores it otherwise, D50).
  showOnWebsite: z.boolean().optional(),
  // Website mode only: the host's "Test round" choice at the start (K139); true only from a host
  // or an admin, never changed afterwards.
  testRound: z.boolean().optional(),
  maxPlayers: z.number().int().min(LIMITS.players.min).max(LIMITS.players.max),
  // The pause between royale rounds (D14); the engine keeps a wait at its minimum.
  roundPause: z
    .discriminatedUnion('kind', [
      z.object({
        kind: z.literal('wait'),
        ms: z.number().int().min(0).max(LIMITS.roundPauseMs.max),
      }),
      z.object({ kind: z.literal('host') }),
    ])
    .optional(),
  // How the match starts (01 §7.6): the host's Start (default), a set time, when full.
  startRule: z
    .discriminatedUnion('kind', [
      z.object({ kind: z.literal('host') }),
      // A set time is announced; `auto` starts the match itself then (D16, default off).
      z.object({ kind: z.literal('at'), at: z.number().int(), auto: z.boolean().default(false) }),
      z.object({ kind: z.literal('whenFull') }),
    ])
    .optional(),
  // Development only (the route refuses it otherwise): the fast test profile (../../dev).
  testProfile: z.literal('fast').optional(),
  // The Organizer's page (admin-area §3): a published preset and its speed in words; the
  // preset then decides the rules and the interval (./startPresets).
  preset: z
    .string()
    .regex(/^[a-zA-Z0-9-]{1,80}$/)
    .optional(),
  speed: z.enum(SPEEDS).optional(),
  // Development only (the route refuses it otherwise): the request comes from a development
  // tool (Test a match, the tests), which may create a match without a preset.
  devTools: z.literal(true).optional(),
});

export function toCreateInput(body: z.infer<typeof createBody>): CreateMatchInput {
  const { testProfile, preset: _preset, speed: _speed, devTools: _devTools, ...input } = body;
  const fast = testProfile === 'fast' ? fastRuleset(body.gameType) : null;
  return fast === null ? input : { ...input, ruleset: fast };
}

const CONFLICT = new Set([
  'MATCH_NOT_IN_LOBBY',
  'MATCH_STARTING',
  'MATCH_FULL',
  'DRAW_MODE_AUTO',
  'DRAW_NOT_ALLOWED',
  'DRAW_TOO_EARLY',
  'NOT_WAITING_FOR_HOST',
  'NO_START_TIME',
  'QUIET_HOURS',
]);
// START_TIME_INVALID (a set time too soon or more than a week ahead) answers 422.

export function sendEngineError(reply: FastifyReply, error: unknown): FastifyReply {
  if (error instanceof z.ZodError) return reply.status(400).send({ code: 'VALIDATION_FAILED' });
  if (error instanceof MatchNotFound) return reply.status(404).send({ code: 'NOT_FOUND' });
  if (error instanceof MatchError) {
    // `sbr maintenance on`: try again later; the operator's reason is shown (D22).
    if (error.code === 'MAINTENANCE') {
      return reply.status(503).send({ code: error.code, reason: error.reason });
    }
    return reply.status(CONFLICT.has(error.code) ? 409 : 422).send({ code: error.code });
  }
  throw error;
}
