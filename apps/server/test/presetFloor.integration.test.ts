/**
 * @file   apps/server/test/presetFloor.integration.test.ts
 * @module server/test
 * @brief  After an update, stored presets below the shortest draw interval are raised once.
 *
 * Responsibility: a preset stored with a 5 s interval and a 4 s quick speed (a build before D12
 *                 of 2026-12-08) gets one new version at 5.5 s, written by the system; the History
 *                 lists it as the system's change; a second start changes nothing.
 * Depends on:     vitest, ../src/admin/presetFloor, ../src/admin/settings, ./harness, ./session
 * Spec:           docs/spec/01-game-design.md §5 (D12); docs/concepts/admin-area.md §6
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { raiseOldPresetSpeeds } from '../src/admin/presetFloor.js';
import { SettingsStore } from '../src/admin/settings.js';
import { startHarness, stopHarness, SUITE_TIMEOUT_MS, type Harness } from './harness.js';
import { signIn, type Client } from './session.js';

let h: Harness;
let admin: Client;

beforeAll(async () => {
  h = await startHarness();
  admin = await signIn(h.built.fastify, 'admin');
}, SUITE_TIMEOUT_MS);

afterAll(async () => {
  await stopHarness(h);
}, SUITE_TIMEOUT_MS);

const ID = 'preset:royale-realtime';

// The preset as a build before D12 left it: a new version written straight into the store.
async function storeOldSpeeds(): Promise<void> {
  await h.pool.query(
    `WITH cur AS (
       SELECT d.current_version AS v, sv.document AS doc FROM sbr.settings_documents d
         JOIN sbr.settings_versions sv ON sv.document_id = d.id AND sv.version = d.current_version
        WHERE d.id = $1),
     ins AS (
       INSERT INTO sbr.settings_versions (document_id, version, document)
       SELECT $1, v + 1,
              jsonb_set(jsonb_set(doc, '{ruleset,draws,intervalMsRealtime}', '5000'),
                        '{organizer,speedsMs}', '{"relaxed":8000,"normal":5000,"quick":4000}')
         FROM cur RETURNING version)
     UPDATE sbr.settings_documents SET current_version = (SELECT version FROM ins) WHERE id = $1`,
    [ID],
  );
}

const current = async () =>
  (
    await h.pool.query<{ version: number; speeds: unknown; interval: number }>(
      `SELECT d.current_version AS version, sv.document->'organizer'->'speedsMs' AS speeds,
              (sv.document->'ruleset'->'draws'->>'intervalMsRealtime')::int AS interval
         FROM sbr.settings_documents d
         JOIN sbr.settings_versions sv ON sv.document_id = d.id AND sv.version = d.current_version
        WHERE d.id = $1`,
      [ID],
    )
  ).rows[0];

// What the server does at its next start: load the store, raise.
async function start(): Promise<string[]> {
  const settings = new SettingsStore(h.pool);
  await settings.load();
  return raiseOldPresetSpeeds(settings);
}

describe('stored presets below the shortest interval are raised (D12, 2026-12-08)', () => {
  it('raises once, as the system, and a second start changes nothing', async () => {
    await storeOldSpeeds();
    const before = await current();
    expect(await start()).toEqual([ID]);
    const after = await current();
    expect(after).toEqual({
      version: (before?.version ?? 0) + 1,
      speeds: { relaxed: 8_000, normal: 5_500, quick: 5_500 },
      interval: 5_500,
    });
    const version = await h.pool.query<{ created_by: string | null; comment: string }>(
      'SELECT created_by, comment FROM sbr.settings_versions WHERE document_id = $1 AND version = $2',
      [ID, after?.version],
    );
    expect(version.rows[0]).toEqual({
      created_by: null,
      comment: 'Timed draws raised to the shortest interval, 5.5 s (D12)',
    });
    const audit = await h.pool.query<{ actor_account_id: string | null }>(
      'SELECT actor_account_id FROM sbr.audit_log WHERE target_id = $1',
      [`${ID}@${String(after?.version)}`],
    );
    expect(audit.rows).toEqual([{ actor_account_id: null }]);
    const listed = (await admin.get('/api/v1/admin/history')).json<{
      entries: { target: string; actor: string | null; bySystem: boolean }[];
    }>().entries;
    expect(listed.find((e) => e.target === `${ID}@${String(after?.version)}`)).toMatchObject({
      actor: null,
      bySystem: true,
    });
    expect(await start()).toEqual([]);
    expect(await current()).toEqual(after);
  });
});
