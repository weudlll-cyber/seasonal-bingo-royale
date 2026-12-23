/**
 * @file   e2e/buildCommit.mjs
 * @module e2e
 * @brief  Reads a running server's build badge and checks it is this working tree's commit.
 *
 * Responsibility: `node e2e/buildCommit.mjs <client address>` reads the `sk-build` tag the kit's
 *                 buildStamp writes into the page and exits 1 when it is not Bingo's current head:
 *                 nothing else is measured (owner decision of 2026-12-14). The kit's sk-play and
 *                 sk-compare check it themselves; this is for a measurement by hand. Development only.
 * Depends on:     node:child_process, node:url, ./ownPorts.mjs
 * Used by:        docs/HOW-TO-CHECK.md "The preview (the production frame)"
 */
import { execFileSync } from 'node:child_process';
import { URL } from 'node:url';

import { SITE_ORIGIN } from './ownPorts.mjs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

const base = process.argv[2] ?? `${SITE_ORIGIN}/games/bingo/`;
const page = await (await fetch(new URL(base))).text();
const tag = /<meta name="sk-build" content="([^"]*)"/.exec(page);
const badge = tag === null ? {} : JSON.parse(tag[1].replaceAll('&quot;', '"'));
const head = git('rev-parse', 'HEAD');
const unsaved = git('status', '--porcelain') === '' ? '' : ' with uncommitted changes';
console.log(
  `server: ${String(badge.game)} ${String(badge.commit)}; working tree: bingo ${head.slice(0, 12)}${unsaved}`,
);
if (badge.game !== 'bingo' || !head.startsWith(String(badge.commit))) process.exit(1);
