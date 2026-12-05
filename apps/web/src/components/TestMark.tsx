/**
 * @file   apps/web/src/components/TestMark.tsx
 * @module web/components
 * @brief  The kit's "TEST" badge beside a test round's title (K139).
 *
 * Responsibility: shows the kit's `TestBadge` where a match is listed or shown, when the match is
 *                 a test round; nothing for any other match. The server says which matches are
 *                 test rounds (`testRound` of the match summary); nothing is decided here.
 * Depends on:     react, @seasonal/kit/react (TestBadge)
 * Used by:        ../game/Lobby, ../game/MatchCancelled, ../game/MatchHead, ../game/MatchScreen,
 *                 ../game/MyMatches, ../game/WaitingRoom, ../host/HostConsole, ../host/YourMatches,
 *                 ../admin/AdminOverview
 * Spec:           kit docs/HANDBOOK.md "Test rounds"; docs/concepts/kit-adoption.md §19
 */
import { TestBadge } from '@seasonal/kit/react';
import type { ReactElement } from 'react';

export function TestMark({ round }: { readonly round: boolean | undefined }): ReactElement | null {
  return round === true ? <TestBadge /> : null;
}
