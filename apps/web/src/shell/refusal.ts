/**
 * @file   apps/web/src/shell/refusal.ts
 * @module web/shell
 * @brief  A failed call in the game's own words, as the kit's action blocks take it.
 *
 * Responsibility: `refusedAs(words, call)` settles to the call's answer, or, where it failed, to the
 *                 refused ack (`{ ok: false, error }`) that the kit's `useAction` (and so its
 *                 `ActionButton` and `ConfirmButton`) shows as the one sentence under the button.
 *                 Without it the block shows the server's reason or "the server answered 403", not
 *                 the player's words of `problemText` and `accountError`.
 * Depends on:     (nothing)
 * Used by:        ../admin/AdminTestRounds
 * Spec:           kit docs/HANDBOOK.md "Action: `useAction`, `ActionButton`"
 */
export function refusedAs(
  words: (error: unknown) => string,
  call: Promise<unknown>,
): Promise<unknown> {
  return call.catch((error: unknown) => ({ ok: false, error: words(error) }));
}
