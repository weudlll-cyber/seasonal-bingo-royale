/**
 * @file   packages/contracts/src/config/settingsDocument.ts
 * @module contracts/config
 * @brief  A stored settings document over its defaults.
 *
 * Responsibility: the one rule the League, Screens and Technical settings share: the stored
 *                 document is laid over the defaults (a value it leaves out is the default), and
 *                 the defaults stand when the result does not pass the schema.
 * Depends on:     zod
 * Used by:        ./league, ./screens, ./technical
 * Spec:           docs/concepts/admin-area.md §4
 */
import type { z } from 'zod';

export function documentOver<T extends object>(
  schema: z.ZodType<T>,
  defaults: T,
  document: Readonly<Record<string, unknown>>,
): T {
  const parsed = schema.safeParse({ ...defaults, ...document });
  return parsed.success ? parsed.data : defaults;
}
