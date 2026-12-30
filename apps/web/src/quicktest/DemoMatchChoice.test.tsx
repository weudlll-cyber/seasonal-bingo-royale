// @vitest-environment jsdom
/**
 * @file   apps/web/src/quicktest/DemoMatchChoice.test.tsx
 * @module web/quicktest
 * @brief  One press starts the demo match and opens it; a refusal is said.
 *
 * Depends on:     @testing-library/react, vitest, ./DemoMatchChoice
 * Spec:           docs/concepts/played-match.md
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DemoMatchChoice } from './DemoMatchChoice.js';

const api = vi.hoisted(() => vi.fn());
vi.mock('../shell/http.js', () => ({ api, SLOW_CALL_MS: 60_000 }));

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('the demo match button', () => {
  it('starts the match and opens it', async () => {
    api.mockResolvedValue({ code: 'DEMO01' });
    render(<DemoMatchChoice />);
    fireEvent.click(screen.getByTestId('choose-demo'));
    await waitFor(() => {
      expect(window.location.hash).toBe('#/match/DEMO01');
    });
    expect(api).toHaveBeenCalledWith('/dev/demo-match', {
      method: 'POST',
      timeoutMs: 60_000,
    });
  });

  it('says so when the server refuses, and can be pressed again', async () => {
    api.mockRejectedValue(new Error('403'));
    render(<DemoMatchChoice />);
    fireEvent.click(screen.getByTestId('choose-demo'));
    expect((await screen.findByRole('alert')).textContent).toContain('Sign in as a host');
    expect(screen.getByTestId('choose-demo').hasAttribute('disabled')).toBe(false);
  });
});
