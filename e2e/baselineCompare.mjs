/**
 * @file   e2e/baselineCompare.mjs
 * @module e2e
 * @brief  Sets a run of the baseline against an earlier one: `node e2e/baselineCompare.mjs <old> <new> <out>`.
 *
 * Responsibility: `<old>` and `<new>` are folders of the baseline's pictures (an artifact of the Browsers workflow, run
 *                 with `what: baseline`, downloaded with `gh run download <id> -n baseline-16px -D <folder>`; the 32 px
 *                 artifact the same way). The kit's `compareTakes` sets `<new>` against `<old>` picture by picture and
 *                 writes `verdict.md` and the changed pictures (old and new side by side) into `<out>`; this prints each
 *                 changed or not comparable picture and exits 1 if there is one. Development only.
 * Depends on:     @seasonal/kit/testing (compareTakes)
 * Spec:           docs/HOW-TO-CHECK.md "The baseline"
 */
import { compareTakes } from '@seasonal/kit/testing';

const [before, now, out] = process.argv.slice(2);
if (before === undefined || now === undefined || out === undefined) {
  console.error('usage: node e2e/baselineCompare.mjs <old folder> <new folder> <out folder>');
  process.exit(2);
}
const verdict = compareTakes(
  [
    { label: 'old', dir: before },
    { label: 'new', dir: now },
  ],
  out,
);
const differing = verdict.results.filter((r) => r.kind !== 'unchanged');
for (const r of differing) {
  console.log(
    `${r.kind}: ${r.screen} @ ${r.size} ${r.scheme}${r.pixels === undefined ? '' : ` (${String(r.pixels)} px, ${r.area ?? ''})`}${r.reason === undefined ? '' : `: ${r.reason}`}`,
  );
}
console.log(
  `${String(verdict.results.length)} pictures, ${String(differing.length)} changed or not comparable; details in ${out}/verdict.md`,
);
process.exit(differing.length === 0 ? 0 : 1);
