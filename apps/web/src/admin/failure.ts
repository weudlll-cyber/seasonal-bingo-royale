/**
 * @file   apps/web/src/admin/failure.ts
 * @module web/admin
 * @brief  The plain sentence for a call that failed, for every admin screen (audit 05-02).
 *
 * Responsibility: `failure(error)` is the server's refusal in the player's words (`problemText`
 *                 of its code), or the general sentence for anything else (a network fault).
 * Depends on:     ../game/labels (problemText), ../shell/http (ApiError)
 * Used by:        ./AdminAccounts, ./AdminHistory, ./AdminLeague, ./AdminOverview, ./AdminPresets,
 *                 ./AdminScreens, ./AdminSwitches, ./AdminTechnical, ./AdminTestRounds,
 *                 ./LeagueCorrections, ./StepUp
 * Spec:           docs/concepts/admin-area.md
 */
import { problemText } from '../game/labels.js';
import { ApiError } from '../shell/http.js';

export function failure(error: unknown): string {
  return error instanceof ApiError ? problemText(error.code) : problemText('');
}
