/**
 * @file   e2e/buildCommit.mjs
 * @module e2e
 * @brief  The working tree's commit as the build badge says it, and the check of a server's badge.
 *
 * Responsibility: `headCommit()` is HEAD's short hash, with "-dirty" for uncommitted changes; the
 *                 preview and the played match hand it to the client's build (build.json). Run as
 *                 `node e2e/buildCommit.mjs <client address>`, it reads that server's badge and
 *                 exits 1 when it is not Bingo's current head: nothing else is measured (owner
 *                 decision of 2026-12-14); with `--head` it only prints the commit. Development only.
 * Depends on:     node:child_process, node:url
 * Used by:        ./previewStart.mjs, ./playPorts.ts; docs/HOW-TO-CHECK.md "The build badge"
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL, URL } from 'node:url';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

export function headCommit() {
  const changed = git('status', '--porcelain') !== '';
  return git('rev-parse', '--short', 'HEAD') + (changed ? '-dirty' : '');
}

const run = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;
if (run && process.argv[2] === '--head') {
  process.stdout.write(headCommit());
} else if (run) {
  const base = process.argv[2] ?? 'http://127.0.0.1:4491/games/bingo/';
  const answer = await fetch(new URL('build.json', base));
  const badge = answer.ok ? await answer.json() : {};
  const head = headCommit();
  console.log(`server: ${String(badge.game)} ${String(badge.commit)}; working tree: bingo ${head}`);
  if (badge.game !== 'bingo' || badge.commit !== head) process.exit(1);
}
