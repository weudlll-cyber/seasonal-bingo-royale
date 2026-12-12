/**
 * @file   apps/server/devStub.mjs
 * @module server
 * @brief  Stands in for the development modules in the production server bundle.
 *
 * Responsibility: export every name the server imports from src/dev/* (the fast rulesets, the
 *                 demo league and match, the dev clock), the Test a match, dev sign-in and
 *                 time-travel routes, each throwing when called. The app calls them only with SBR_DEV=1,
 *                 which a production install never sets; a name missing here fails the build,
 *                 not the server.
 * Depends on:     nothing
 * Used by:        ./build.mjs (dev-stub plugin)
 * Spec:           docs/spec/09-deployment-architecture.md §1
 */
const missing = () => {
  throw new Error('development code is not part of the production bundle; run without SBR_DEV');
};

export const registerQuickTest = missing;
export const registerDevSignIn = missing;
export const fastRuleset = missing;
export const registerTimeTravel = missing;
export const DevClock = missing;
export const registerDemoLeague = missing;
export const registerDemoMatch = missing;
