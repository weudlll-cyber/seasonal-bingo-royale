/**
 * @file   apps/server/src/admin/comment.ts
 * @module server/admin
 * @brief  The optional comment of an admin change: the request field and what the version stores.
 *
 * Responsibility: one zod field for the comment every admin settings route accepts (trimmed, at
 *                 most 200 characters, optional) and `commentOrNull`, which turns a left-out or
 *                 empty comment into the null the settings history stores.
 * Depends on:     zod
 * Used by:        ../http/routes/adminFlatSettings, ../http/routes/adminPresets,
 *                 ../http/routes/adminSettings
 * Spec:           docs/concepts/admin-area.md §4
 */
import { z } from 'zod';

export const commentField = z.string().trim().max(200).optional();

export function commentOrNull(comment: string | undefined): string | null {
  return comment === undefined || comment === '' ? null : comment;
}
