/**
 * @file   apps/web/src/bench/restingCard.ts
 * @module web/bench
 * @brief  The recap card a bench screen rests on: the recording names it, no timer turns it (K319).
 *
 * Responsibility: `RestingCard` is the context the bench's mount gives (./mounts): the index of the recap card the
 *                 recording shows (`state.recapCard`, written by `useShownState` in ../game/Interlude). Where it holds a
 *                 number the interlude shows that card and starts no timer; where it holds `null`, which is the live
 *                 page's case, the cards turn by themselves as they always did.
 * Depends on:     react
 * Used by:        ../game/Interlude, ./mounts (and ./shown names the same `recapCard`)
 * Spec:           docs/concepts/played-match.md "The screens it records"; kit HANDBOOK "The screen bench"
 */
import { createContext } from 'react';

export const RestingCard = createContext<number | null>(null);
