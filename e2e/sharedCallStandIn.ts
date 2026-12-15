/**
 * @file   e2e/sharedCallStandIn.ts
 * @module e2e
 * @brief  Tells the stand-in website's view of the shared call what to say (live, ended).
 *
 * Responsibility: the dock's slot (../apps/web/src/shell/DockedChat) holds the stand-in's call
 *                 view in a frame; its `say(type, fields)` sends the message the website's call
 *                 page would send, so a test can make a call live ("Join the call" then shows on
 *                 a result) or end it.
 * Depends on:     @playwright/test
 * Used by:        ./chatEmbed.spec, ./playColumns.spec
 * Spec:           docs/spec/07-integration-architecture.md §6
 */
import { expect, type Page } from '@playwright/test';

export async function callSays(
  page: Page,
  type: string,
  fields: Record<string, unknown>,
): Promise<void> {
  const element = await page.getByTestId('shared-call-frame').elementHandle();
  const view = await element.contentFrame();
  expect(view).toBeTruthy();
  await view?.evaluate(
    ([t, f]) => {
      (window as unknown as { say: (type: unknown, fields: unknown) => void }).say(t, f);
    },
    [type, fields] as const,
  );
}
