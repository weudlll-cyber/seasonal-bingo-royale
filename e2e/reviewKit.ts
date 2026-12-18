/**
 * @file   e2e/reviewKit.ts
 * @module e2e
 * @brief  Puts a local kit build in place of the installed one, for the review pictures only.
 *
 * Responsibility: `useKitBuild(source)` replaces the installed `@seasonal/kit` of this checkout by
 *                 a build given as a folder (the package, with its package.json and `dist`) or as an
 *                 `npm pack` tarball. It changes `node_modules` only: no package.json, no lockfile,
 *                 nothing that git sees. The old files are removed before the new ones are written,
 *                 because pnpm hardlinks them to its store (writing into them would change every
 *                 checkout that shares the store). Meant for a fresh clone.
 * Depends on:     node:child_process, node:fs, node:os, node:path, ./devStack
 * Used by:        ./reviewPictures
 * Spec:           docs/HOW-TO-CHECK.md "Review pictures for the kit"
 */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { REPO_ROOT } from './devStack.js';

// Every package of the workspace that names the kit links it to one folder of pnpm's virtual store.
const LINKED_FROM = ['', 'apps/web', 'apps/server', 'load'];

function installedKits(): string[] {
  const found = new Set<string>();
  for (const dir of LINKED_FROM) {
    const link = path.join(REPO_ROOT, dir, 'node_modules/@seasonal/kit');
    if (existsSync(link)) found.add(realpathSync(link));
  }
  if (found.size === 0) throw new Error('no installed @seasonal/kit here: run pnpm install first');
  return [...found];
}

// The folder of the package: the given folder, or the tarball unpacked (it holds `package/`).
function packageFolder(source: string): { folder: string; temp: string | null } {
  if (!existsSync(source)) throw new Error(`no kit build at ${source}`);
  if (!/\.(tgz|tar\.gz)$/.test(source)) return { folder: source, temp: null };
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
      rmSync(target, { recursive: true, force: true });
      cpSync(folder, target, {
        recursive: true,
        filter: (from) => !/^(node_modules|\.git)([\\/]|$)/.test(path.relative(folder, from)),
      });
    }
    return version;
  } finally {
    if (temp !== null) rmSync(temp, { recursive: true, force: true });
  }
}
