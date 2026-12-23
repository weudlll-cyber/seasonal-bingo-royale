/**
 * @file   e2e/reviewKit.ts
 * @module e2e
 * @brief  Puts a local kit build in place of the installed one, for the review pictures only.
 *
 * Responsibility: `useKitBuild(source)` replaces the installed `@seasonal/kit` of this checkout by
 *                 a build given as a folder (the package, with its package.json and `dist`) or as an
 *                 `npm pack` tarball. It changes `node_modules` only: no package.json, no lockfile,
 *                 nothing that git sees. The new files are written beside the old ones and the old
 *                 folder is then removed, never written into: pnpm hardlinks its files to a store
 *                 that every checkout shares. Meant for a fresh clone.
 * Depends on:     node:child_process, node:fs, node:os, node:path, ./devStack
 * Used by:        ./reviewPictures
 * Spec:           docs/HOW-TO-CHECK.md "Review pictures and compare"
 */
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { REPO_ROOT } from './devStack.js';

// Every package of the workspace that names the kit links it to one folder of pnpm's virtual store.
const LINKED_FROM = ['', 'apps/web', 'apps/server', 'load'];

// Where a link of node_modules points, also when what it points to is gone (a run that stopped
// half way leaves that).
function linkTarget(link: string): string | null {
  try {
    lstatSync(link);
  } catch {
    return null;
  }
  try {
    return realpathSync(link);
  } catch {
    return path.resolve(path.dirname(link), readlinkSync(link));
  }
}

function installedKits(): string[] {
  const found = new Set<string>();
  for (const dir of LINKED_FROM) {
    const target = linkTarget(path.join(REPO_ROOT, dir, 'node_modules/@seasonal/kit'));
    if (target !== null) found.add(target);
  }
  if (found.size === 0) throw new Error('no installed @seasonal/kit here: run pnpm install first');
  return [...found];
}

// The folder of the package: the given folder, or the tarball unpacked (it holds `package/`).
function packageFolder(source: string): { folder: string; temp: string | null } {
  if (!existsSync(source)) throw new Error(`no kit build at ${source}`);
  // A folder may be a link (another checkout's node_modules): its files are what is copied.
  if (!/\.(tgz|tar\.gz)$/.test(source)) return { folder: realpathSync(source), temp: null };
  const temp = mkdtempSync(path.join(tmpdir(), 'sbr-review-kit-'));
  const unpacked = spawnSync('tar', ['-xzf', source, '-C', temp], { encoding: 'utf8' });
  if (unpacked.status !== 0) throw new Error(`the kit tarball did not unpack: ${unpacked.stderr}`);
  return { folder: path.join(temp, 'package'), temp };
}

// Returns the version of the kit now in place.
export function useKitBuild(source: string): string {
  const { folder, temp } = packageFolder(source);
  try {
    const manifest = path.join(folder, 'package.json');
    if (!existsSync(manifest)) throw new Error(`${folder} has no package.json`);
    const { name, version } = JSON.parse(readFileSync(manifest, 'utf8')) as {
      name: string;
      version: string;
    };
    if (name !== '@seasonal/kit') throw new Error(`${folder} is "${name}", not @seasonal/kit`);
    for (const target of installedKits()) {
      // The new files first, beside the old ones, then the swap: a copy that fails leaves the old kit.
      const fresh = `${target}.review-new`;
      rmSync(fresh, { recursive: true, force: true });
      cpSync(folder, fresh, {
        recursive: true,
        filter: (from) => !/^(node_modules|\.git)([\\/]|$)/.test(path.relative(folder, from)),
      });
      rmSync(target, { recursive: true, force: true });
      renameSync(fresh, target);
    }
    return version;
  } finally {
    if (temp !== null) rmSync(temp, { recursive: true, force: true });
  }
}
