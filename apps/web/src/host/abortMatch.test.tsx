// @vitest-environment jsdom
/**
 * @file   apps/web/src/host/abortMatch.test.tsx
 * @module web/host
 * @brief  A refused abort shows the refusal as a plain sentence, not silence.
 *
 * Responsibility: when the server refuses the abort (here: 403 FORBIDDEN), the form shows the
 *                 sentence for that code (../game/labels problemText) and does not call onDone.
 * Depends on:     @testing-library/react, ./AbortMatch, ../test/matchFixture
 * Spec:           docs/spec/05-api-design.md §2.3
 */
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { show } from '../test/matchFixture.js';
import { AbortMatch } from './AbortMatch.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('AbortMatch', () => {
  it('shows the refusal in a sentence and stays quiet to its caller', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url.endsWith('/session')
            ? new Response(JSON.stringify({ accountId: null }))
            : new Response(JSON.stringify({ code: 'FORBIDDEN' }), { status: 403 }),
        ),
      ),
    );
    const onDone = vi.fn();
    await show(<AbortMatch code="ABC123" onDone={onDone} />);
    fireEvent.change(screen.getByTestId('abort-reason'), { target: { value: 'Too late' } });
    fireEvent.submit(screen.getByTestId('abort-reason').closest('form') as HTMLFormElement);
    expect(await screen.findByText('Only the host can do that.')).toBeTruthy();
    expect(onDone).not.toHaveBeenCalled();
  });
});
