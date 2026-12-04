/**
 * @file   e2e/previewStandIn.mjs
 * @module e2e
 * @brief  The kit's website stand-in for the local preview, with a switch for "Coming soon" (K139).
 *
 * Responsibility: what `sk-preview --testers-only` does, started from the kit's `startWebsiteStandIn`
 *                 (port 4490, the game on 3902, members 1001 admin, 1002 tester who may host, 1003
 *                 member), plus a loopback control on port 4491: `GET /soon/on`, `GET /soon/off`,
 *                 `GET /soon` (the state). The kit's command fixes the flag when it starts; this
 *                 one flips it while it runs, so the preview shows both states and the preview e2e
 *                 can start a round with the game public. The game learns the flag at the next
 *                 sign-in (the stand-in sends it with the sign-in answer): sign in again after a flip.
 *                 Started with `pnpm preview:test-rounds`; the placeholder secret and the ports come
 *                 from ./previewConfig.mjs (the same the game on 3902 has).
 *                 Development only; no part of CI or of a production build.
 * Depends on:     @seasonal/kit/testing, ./previewConfig.mjs
 * Spec:           CONTRIBUTING.md "Test rounds in the website preview"; docs/concepts/kit-adoption.md §19
 */
import http from 'node:http';

import { startWebsiteStandIn } from '@seasonal/kit/testing';

import { CONTROL_PORT, GAME_PORT, PROXY_SECRET, SITE_PORT } from './previewConfig.mjs';

const SLUG = 'bingo';

// The members as the kit's preview makes them: ids count up from 1001, three steps for the header.
const icon = (n) => `/media/step-icons/${String(n).padStart(32, '0')}.webp`;
const steps = [
  { ladder: 'holder', name: 'Diamond holder', icon: icon(1) },
  { ladder: 'farmer', name: 'Golden farmer', icon: icon(2) },
  { ladder: 'investor', name: 'Early investor', icon: icon(3) },
];
const people = [
  { name: 'Preview Admin', role: 'admin', canHost: false, canTest: false },
  { name: 'Preview Tester', role: 'member', canHost: true, canTest: true },
  { name: 'Preview Member', role: 'member', canHost: false, canTest: false },
];
const members = people.map((m, i) => ({ id: 1001 + i, ...m, steps }));

const site = await startWebsiteStandIn({
  games: {
    [SLUG]: {
      app: `http://127.0.0.1:${String(GAME_PORT)}`,
      secretHeader: 'X-Sbr-Proxy-Secret',
      secret: PROXY_SECRET,
    },
  },
  members,
  port: SITE_PORT,
  sharedCall: 7,
  testersOnly: [SLUG],
  framed: SLUG,
});
site.signInAs(members[0].id);
let soon = true;

// Loopback only: flips the flag, answers the state.
const control = http.createServer((request, response) => {
  const path = (request.url ?? '').split('?')[0];
  if (path === '/soon/on' || path === '/soon/off') {
    soon = path === '/soon/on';
    site.setTestersOnly(SLUG, soon);
  }
  response.setHeader('content-type', 'text/plain');
  response.end(`coming soon: ${soon ? 'on' : 'off'}\n`);
});
control.listen(CONTROL_PORT, '127.0.0.1');

const login = `${site.origin}/login?next=${encodeURIComponent(`/games/${SLUG}/auth/website`)}`;
console.log(`Open: ${site.origin}/preview/`);
for (const m of members) console.log(`  ${m.name}: ${login}&as=${String(m.id)}`);
console.log(
  'Coming soon on. Flip it: http://127.0.0.1:4491/soon/off and /soon/on, then sign in again.',
);
