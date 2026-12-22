/**
 * @file   e2e/reviewPictures.ts
 * @module e2e
 * @brief  Bingo's review pictures for a kit build, in one command (`pnpm review-pictures`).
 *
 * Responsibility: in a checkout (the kit takes a fresh clone of the working branch): puts the given
 *                 kit build in place of the installed one (./reviewKit), starts Bingo in website mode
 *                 behind the kit's stand-in of the website on the given port, on a database of its own
 *                 made empty and dropped afterwards (kit K125; never `.env`, never the development
 *                 database), with fake members of the sweep's fixed data (./acceptance/hardestData),
 *                 makes the matches the asked screens need (./reviewFixtures, no more) and writes
 *                 `<screen>_<window>.png` into the folder, each screen in each window of the owner's
 *                 three (./reviewScreens), with the stand-in's docked chat strip as Bingo runs
 *                 embedded. Prints the kit version and the picture list. The kit's modules are
 *                 imported only after the kit build is in place, so one build is in use throughout.
 * Depends on:     node:fs, node:path, @playwright/test, ./reviewKit, ./reviewScreens,
 *                 ./reviewScenes, ./reviewFixtures, ./websiteStack, ./acceptance/hardestData
 * Used by:        package.json (`review-pictures`)
 * Spec:           docs/HOW-TO-CHECK.md "Review pictures for the kit"
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

import { chromium, type Browser, type Page } from '@playwright/test';

import { useKitBuild } from './reviewKit.js';
import {
  MEMBER_IDS,
  parseReviewArgs,
  WINDOWS,
  type ReviewArgs,
  type ReviewScreen,
  type WindowKey,
} from './reviewScreens.js';
import type { Review } from './reviewFixtures.js';
import type { WebsiteStack } from './websiteStack.js';

// The same draws every run (64 hex characters; development only, not a secret).
const SEED = '5b'.repeat(32);
// Numbers the watcher's "1" disc may take to show.
const MOST_DRAWS_FOR_DISC = 40;
const SETTLE_MS = 5_000;

type Modules = {
  sweep: typeof import('./acceptance/websiteSweep.js');
  fixtures: typeof import('./reviewFixtures.js');
  scenes: typeof import('./reviewScenes.js');
};

interface Shot {
  readonly stack: WebsiteStack;
  readonly screen: ReviewScreen;
  readonly code: string;
  readonly window: WindowKey;
  readonly out: string;
}

// One screen in one window: a new context signed in as the screen's member, the picture of the page
// once it has come to rest.
async function shoot(browser: Browser, m: Modules, shot: Shot): Promise<string> {
  const { stack, screen, code, window, out } = shot;
  const size = WINDOWS[window];
  const context = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: size.scale,
    isMobile: size.phone,
    hasTouch: size.phone,
    bypassCSP: true,
    colorScheme: 'light',
  });
  try {
    const page = await context.newPage();
    await m.sweep.signInMember(page, stack, MEMBER_IDS[screen.who]);
    await m.scenes.beforeOpen(page, screen.scene);
    await page.goto(`${stack.origin}${m.sweep.BASE}/#/${screen.route.replace('<code>', code)}`);
    await sleep(SETTLE_MS);
    await m.scenes.afterOpen(page, screen.scene);
    await sleep(600);
    const file = path.join(out, `${screen.name}_${window}.png`);
    await page.screenshot({ path: file });
    return file;
  } finally {
    await context.close();
  }
}

// The "1" disc follows the draws: the watcher's page is held open while numbers are drawn.
async function drawForDisc(m: Modules, r: Review, screen: ReviewScreen, code: string) {
  const page = r.pages.watcher;
  await page.goto(`${r.stack.origin}${m.sweep.BASE}/#/${screen.route.replace('<code>', code)}`);
  await sleep(SETTLE_MS);
  const shown = await m.fixtures.drawUntilPage(r, {
    code,
    page,
    seen: m.scenes.togoShown,
    most: MOST_DRAWS_FOR_DISC,
  });
  if (!shown) console.warn(`no "1" disc within ${String(MOST_DRAWS_FOR_DISC)} numbers`);
}

async function takePictures(
  browser: Browser,
  m: Modules,
  r: Review,
  args: ReviewArgs,
): Promise<string[]> {
  const files: string[] = [];
  for (const screen of args.screens) {
    const windows = args.windows.filter((w) => screen.only === undefined || screen.only === w);
    if (windows.length === 0) continue;
    const code = screen.fixture === null ? '' : await m.fixtures.codeOf(r, screen.fixture);
    if (screen.scene === 'togo') await drawForDisc(m, r, screen, code);
    for (const window of windows) {
      files.push(await shoot(browser, m, { stack: r.stack, screen, code, window, out: args.out }));
    }
  }
  return files;
}

// A signed-in page for the API calls and for the screens that draw on.
async function memberPage(browser: Browser, m: Modules, stack: WebsiteStack, id: number) {
  const context = await browser.newContext({ bypassCSP: true, colorScheme: 'light' });
  const page: Page = await context.newPage();
  await m.sweep.signInMember(page, stack, id);
  return page;
}

async function run(args: ReviewArgs): Promise<string[]> {
  const hardest = await import('./acceptance/hardestData.js');
  const m: Modules = {
    sweep: await import('./acceptance/websiteSweep.js'),
    fixtures: await import('./reviewFixtures.js'),
    scenes: await import('./reviewScenes.js'),
  };
  const { startWebsiteStack } = await import('./websiteStack.js');
  const stack = await startWebsiteStack({
    port: args.port,
    database: `sbr_e2e_review_${String(args.port)}`,
    seed: SEED,
  });
  for (const [id, name] of hardest.MEMBERS) {
    stack.addMember({ id, name, role: 'member', canHost: true, steps: hardest.STEPS });
  }
  const browser = await chromium.launch();
  let review: Review | null = null;
  try {
    const pages = {
      host: await memberPage(browser, m, stack, MEMBER_IDS.host),
      player: await memberPage(browser, m, stack, MEMBER_IDS.player),
      watcher: await memberPage(browser, m, stack, MEMBER_IDS.watcher),
    };
    review = { stack, pages, codes: {}, others: [] };
    return await takePictures(browser, m, review, args);
  } finally {
    // Whatever went wrong, the matches are aborted and the database and the servers are gone.
    if (review !== null) await m.fixtures.abortAll(review).catch(() => undefined);
    await browser.close();
    await stack.removeAccounts().catch(() => undefined);
    await stack.close();
  }
}

try {
  const args = parseReviewArgs(process.argv.slice(2), process.env['INIT_CWD'] ?? process.cwd());
  if (args.kit !== null) console.log(`kit ${useKitBuild(args.kit)} from ${args.kit}`);
  mkdirSync(args.out, { recursive: true });
  for (const file of await run(args)) console.log(file);
  process.exit(0);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
