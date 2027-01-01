/**
 * @file   e2e/playMode.ts
 * @module e2e
 * @brief  The two ways the played match reaches the game: standalone, and inside the website.
 *
 * Responsibility: `SBR_PLAY_MODE` (`standalone`, the default, or `website`; the nightly workflow runs both) names the
 *                 mode and `startPlayMode()` gives what ./play.spec needs of it: the address the kit measures, how a
 *                 role signs in, how the demo match is started and how the mode ends. Standalone is the test
 *                 server and the player client of the browser tests (./testServers) with the development quick
 *                 sign-in and the "Test a match" page. Website is the game in website mode under `/games/bingo/`
 *                 behind the kit's stand-in of the website (./websiteStack) on the player client's port, its
 *                 production client (which has no "Test a match" page, so the demo match is asked of the
 *                 development route) and three members whom the website's login signs in: the host, `dev-player-1`
 *                 (the demo match seats that name, so the website's account is the seated player) and a watcher.
 * Depends on:     @playwright/test, ./acceptance/websiteSweep, ./devStack, ./realGame, ./websiteStack
 * Used by:        ./play.spec, ./play.config
 * Spec:           docs/concepts/played-match.md "The two modes"
 */
import { expect, type Page } from '@playwright/test';

import { BASE, signInMember, webPost } from './acceptance/websiteSweep.js';
import { CLIENT_URL, startServices } from './devStack.js';
import { signIn, type Who } from './realGame.js';
import { startWebsiteStack } from './websiteStack.js';

type PlayModeName = 'standalone' | 'website';
// The accounts of the played match: the host, a player the demo match seats, a watcher it does not.
export type PlayWho = Extract<Who, 'host' | 'player-1' | 'player-3'>;

export interface PlayMode {
  readonly name: PlayModeName;
  // Where the kit measures: the client's address, the game's base path included.
  readonly baseURL: string;
  readonly signIn: (page: Page, who: PlayWho) => Promise<void>;
  // The host's page starts the demo match and answers its code.
  readonly startDemo: (host: Page) => Promise<string>;
  readonly close: () => Promise<void>;
}

function modeAsked(): PlayModeName {
  const asked = process.env['SBR_PLAY_MODE'] || 'standalone';
  if (asked !== 'standalone' && asked !== 'website') {
    throw new Error(`SBR_PLAY_MODE is "${asked}": standalone or website`);
  }
  return asked;
}

export const PLAY_MODE = modeAsked();

// Standalone: the quick sign-in, and the demo button of "Test a match".
function standalone(): PlayMode {
  return {
    name: 'standalone',
    baseURL: CLIENT_URL,
    signIn,
    startDemo: async (host) => {
      await host.goto('#/quicktest');
      await host.getByTestId('choose-demo').click();
      await host.waitForURL(/#\/match\//);
      return host.url().split('/').at(-1) ?? '';
    },
    close: () => Promise.resolve(),
  };
}

// The members by the quick sign-in's names: the host may host, `dev-player-1` is seated by the demo match, the
// watcher (`player-3` of the standalone mode) is not.
const MEMBERS: Readonly<Record<PlayWho, { id: number; name: string }>> = {
  host: { id: 9301, name: 'Demo_Host' },
  'player-1': { id: 9302, name: 'dev-player-1' },
  'player-3': { id: 9303, name: 'Demo_Watcher' },
};

// Website: the stand-in on the client's port, so the kit's one port rule holds; the database is the run's own.
async function website(): Promise<PlayMode> {
  startServices();
  const stack = await startWebsiteStack({ port: Number(new URL(CLIENT_URL).port) });
  for (const member of Object.values(MEMBERS)) {
    stack.addMember({ ...member, role: 'member', canHost: member === MEMBERS.host });
  }
  return {
    name: 'website',
    baseURL: `${stack.origin}${BASE}/`,
    signIn: (page, who) => signInMember(page, stack, MEMBERS[who].id),
    startDemo: async (host) => {
      const made = await webPost(host, stack, '/dev/demo-match', {});
      expect(made.status(), 'the demo match was started').toBe(201);
      return ((await made.json()) as { code: string }).code;
    },
    close: () => stack.close(),
  };
}

export const startPlayMode = (): Promise<PlayMode> =>
  PLAY_MODE === 'website' ? website() : Promise.resolve(standalone());
