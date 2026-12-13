/**
 * @file   e2e/acceptance/comparePlay.mjs
 * @module e2e/acceptance
 * @brief  Compares a played match's findings with the run before it (owner decision of
 *         2026-12-13: a repair must not create a new fault).
 *
 * Responsibility: reads two `findings.json` of sk-play and prints the current run's counts by kind
 *                 and the places NEW, GONE and STAYED, each with role, window, phase and match
 *                 time. A place is role, window, phase, kind and element; player names and a row's
 *                 passing state are no part of it, as every match draws its own. A phase the
 *                 current run never reached is named, so its places do not read as repaired.
 * Depends on:     node:fs
 * Used by:        the hand after a run (docs/HOW-TO-CHECK.md "The played match")
 * Spec:           docs/concepts/played-match.md
 */
import { readFileSync } from 'node:fs';

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));

// "[standing-Demo_Ann] li.rank-row.is-moved" and another name's row are one place.
const element = (part) => {
  const found = /\[([^\]]+)\] ([a-z0-9-]+)((?:\.[\w-]+)*)/.exec(part);
  if (found === null) return part.replace(/\d+/g, 'N');
  const classes = found[3].replace(/\.is-[\w-]+/g, '');
  return `[${found[1].replace(/^standing-.*/, 'standing')}] ${found[2]}${classes}`;
};

const placeOf = (f) => {
  const what =
    f.kind === 'match'
      ? f.what
      : f.what
          .split(' over [')
          .map((p, i) => element(i === 0 ? p : `[${p}`))
          .join(' over ');
  return [f.role, f.window, f.phase, f.kind, what].join(' | ');
};

// Each place once, with the first match time it was seen at.
const places = (findings) => {
  const out = new Map();
  for (const f of findings) {
    const key = placeOf(f);
    const at = out.get(key);
    if (at === undefined || f.at < at) out.set(key, f.at);
  }
  return out;
};

const count = (list, of) => {
  const out = {};
  for (const item of list) out[of(item)] = (out[of(item)] ?? 0) + 1;
  return out;
};

const clock = (ms) =>
  `${String(Math.floor(ms / 60_000))}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

const [beforePath, afterPath] = process.argv.slice(2);
if (afterPath === undefined)
  throw new Error('usage: comparePlay.mjs <previous.json> <current.json>');
const before = read(beforePath);
const after = read(afterPath);
const was = places(before);
const is = places(after);
const reached = new Set(after.map((f) => f.phase));
const unreached = [...new Set(before.map((f) => f.phase))].filter((phase) => !reached.has(phase));

const lines = [
  `current: ${String(after.length)} findings ${JSON.stringify(count(after, (f) => f.kind))}`,
];
if (unreached.length > 0)
  lines.push(`without a finding now (look whether reached): ${unreached.join(', ')}`);
for (const [title, list] of [
  ['NEW', [...is].filter(([key]) => !was.has(key))],
  ['GONE', [...was].filter(([key]) => !is.has(key))],
  ['STAYED', [...is].filter(([key]) => was.has(key))],
]) {
  lines.push(`\n${title}: ${String(list.length)} places`);
  for (const [key, at] of list.sort()) lines.push(`  ${clock(at)} | ${key}`);
}
process.stdout.write(`${lines.join('\n')}\n`);
