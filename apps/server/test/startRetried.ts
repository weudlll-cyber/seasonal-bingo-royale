/**
 * @file   apps/server/test/startRetried.ts
 * @module server/test
 * @brief  Starts a test container, again if it could not start.
 *
 * Responsibility: an image pull can fail on the runner's network (CI of 2026-12-17: the mirror did
 *                 not answer), which says nothing about the code under test. Three tries with a
 *                 pause; the last error is thrown.
 * Used by:        ./postgresHealth.integration.test, ../src/startRetried.test
 * Spec:           docs/spec/08-devops-architecture.md §1.1
 */
const TRIES = 3;

export async function startRetried<T>(start: () => Promise<T>, pauseMs = 10_000): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await start();
    } catch (error) {
      if (attempt >= TRIES) throw error;
      await new Promise((done) => setTimeout(done, pauseMs));
    }
  }
}
