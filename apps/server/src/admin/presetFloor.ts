/**
 * @file   apps/server/src/admin/presetFloor.ts
 * @module server/admin
 * @brief  Stored presets with a timed-draw speed below the shortest interval are raised once.
 *
 * Responsibility: D12 (2026-12-08) raised the shortest timed-draw interval (5.5 s with the 3 s
 *                 window). A live preset stored before it can still hold 4 s or 5 s: its
 *                 ruleset's interval or one of the Organizer's three speeds. `raisedPreset` lifts
 *                 each such value to the preset's shortest interval and leaves the rest as it
 *                 is; `raiseOldPresetSpeeds` writes every raised preset as a new settings version
 *                 by the system (no account), so the admin History lists it. It runs at every
 *                 start, after the SQL migrations (so after `sbr update`), and changes nothing
 *                 once no preset is below the floor. Not a SQL file: the History is the audit
 *                 log, whose hash chain only the server writes (./audit). Saving a preset below
 *                 the floor stays refused (./presets `problem`).
 * Depends on:     zod, @sbr/contracts, ./presets, ./settings
 * Used by:        ../http/app
 * Spec:           docs/spec/01-game-design.md §5 (D12); docs/concepts/admin-area.md §6
 */
import { RulesetSchema, speedRange } from '@sbr/contracts';
import { z } from 'zod';

import { PRESET_PREFIX } from './presets.js';
import type { SettingsDocument, SettingsStore } from './settings.js';

// Only what the raise reads; the rest of the document is carried over untouched.
const Stored = z.object({
  ruleset: RulesetSchema,
  organizer: z.record(z.string(), z.unknown()).optional(),
});

const seconds = (ms: number): string => String(ms / 1000);

// The preset with every timed-draw speed below its shortest interval raised to it, and that
// interval; null when nothing is below it (an asynchronous preset, or one already raised).
export function raisedPreset(
  document: SettingsDocument,
): { readonly next: SettingsDocument; readonly floorMs: number } | null {
  const p = Stored.safeParse(document);
  if (!p.success || p.data.ruleset.mode !== 'realtime') return null;
  const floorMs = speedRange(p.data.ruleset).min;
  const below = (ms: unknown): boolean => typeof ms === 'number' && ms < floorMs;
  const lift = (ms: unknown): unknown => (below(ms) ? floorMs : ms);
  const ruleset = document['ruleset'] as Record<string, unknown>;
  const draws = ruleset['draws'] as Record<string, unknown>;
  const organizer = document['organizer'] as Record<string, unknown> | undefined;
  const speeds = (organizer?.['speedsMs'] ?? {}) as Record<string, unknown>;
  if (![draws['intervalMsRealtime'], ...Object.values(speeds)].some(below)) return null;
  const nextDraws = { ...draws, intervalMsRealtime: lift(draws['intervalMsRealtime']) };
  const next: Record<string, unknown> = { ...document, ruleset: { ...ruleset, draws: nextDraws } };
  if (organizer !== undefined) {
    const nextSpeeds = Object.fromEntries(Object.entries(speeds).map(([k, ms]) => [k, lift(ms)]));
    next['organizer'] = { ...organizer, speedsMs: nextSpeeds };
  }
  return { next, floorMs };
}

// Every stored preset below the floor, raised as a system change (see the header); the ids of
// the raised presets.
export async function raiseOldPresetSpeeds(settings: SettingsStore): Promise<string[]> {
  const raised: string[] = [];
  for (const [documentId, document] of settings.documents(PRESET_PREFIX)) {
    const r = raisedPreset(document);
    if (r === null) continue;
    await settings.change({
      documentId,
      next: r.next,
      actorAccountId: null,
      comment: `Timed draws raised to the shortest interval, ${seconds(r.floorMs)} s (D12)`,
      requestId: null,
    });
    raised.push(documentId);
  }
  return raised;
}
