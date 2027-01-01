/**
 * @file   apps/web/src/bench/recordings.test.ts
 * @module web/bench
 * @brief  The checked-in recordings are valid data, and each screen the bench mounts has one (K319).
 *
 * Responsibility: reads every `recordings/<name>.json` with the kit's `parseRecording` (no secret, no real name, no long
 * token: the kit refuses them by path), that the file's name is the screen it names, and that the set of recordings is the
 * set of mounts (./mounts): a screen without a recording is not in the baseline; a recording without a mount cannot be
 * drawn.
 * Depends on:     vitest, node:fs, @seasonal/kit/testing, ./mounts
 * Spec:           kit HANDBOOK "The screen bench"; docs/HOW-TO-CHECK.md "The baseline"
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseRecording } from '@seasonal/kit/testing';
import { describe, expect, it } from 'vitest';

import { MOUNTS } from './mounts.js';

const FOLDER = join(fileURLToPath(new URL('.', import.meta.url)), 'recordings');
const FILES = readdirSync(FOLDER).filter((f) => f.endsWith('.json'));

describe('the checked-in recordings', () => {
  it.each(FILES)('%s is valid and names its own screen', (file) => {
    const recording = parseRecording(JSON.parse(readFileSync(join(FOLDER, file), 'utf-8')));
    expect(`${recording.screen}.json`).toBe(file);
  });

  it('are the screens the bench mounts', () => {
    expect(FILES.map((f) => f.replace(/\.json$/, '')).sort()).toEqual(Object.keys(MOUNTS).sort());
  });
});
