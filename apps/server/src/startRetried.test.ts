/**
 * @file   apps/server/src/startRetried.test.ts
 * @module server
 * @brief  A container that could not start (a registry that did not answer) is tried again.
 *
 * Responsibility: ../test/startRetried returns the first start that works, gives up after its
 *                 tries with the last error, and waits between them.
 * Depends on:     vitest, ../test/startRetried
 * Spec:           docs/spec/08-devops-architecture.md §1.1
 */
import { describe, expect, it, vi } from 'vitest';

import { startRetried } from '../test/startRetried.js';

describe('starting a test container', () => {
  it('tries again after a failed start and returns the one that works', async () => {
    const start = vi.fn().mockRejectedValueOnce(new Error('i/o timeout')).mockResolvedValue('up');
    await expect(startRetried(start, 0)).resolves.toBe('up');
    expect(start).toHaveBeenCalledTimes(2);
  });

  it('gives up after three tries with the last error', async () => {
    const start = vi.fn().mockRejectedValue(new Error('i/o timeout'));
    await expect(startRetried(start, 0)).rejects.toThrow('i/o timeout');
    expect(start).toHaveBeenCalledTimes(3);
  });
});
