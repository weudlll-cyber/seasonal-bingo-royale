// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/useStartedAt.test.tsx
 * @module web/game
 * @brief  A draw's pending animations start at its arrival, but only those on the document timeline.
 *
 * Responsibility: an animation on a scroll timeline has no absolute start time; setting one throws
 *                 in Chromium and took the whole page down (backToWebsite.spec.ts, 2026-12-24).
 * Depends on:     vitest, @testing-library/react, ./useStartedAt
 */
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useStartedAt } from './useStartedAt.js';

interface FakeAnimation {
  pending: boolean;
  startTime: number | null;
  timeline: unknown;
}

// A page element whose getAnimations answers with the given animations (jsdom has none).
function elementWith(animations: FakeAnimation[]): Element {
  const el = document.createElement('div');
  Object.assign(el, { getAnimations: () => animations });
  return el;
}

describe('useStartedAt', () => {
  it('starts a pending animation of the document timeline and leaves a scroll-driven one alone', () => {
    Object.defineProperty(document, 'timeline', { value: { id: 'document' }, configurable: true });
    const onDocument = { pending: true, startTime: null, timeline: document.timeline };
    const onScroll = { pending: true, startTime: null, timeline: { id: 'scroll' } };
    const running = { pending: false, startTime: 5, timeline: document.timeline };
    const el = elementWith([onDocument, onScroll, running]);
    renderHook(() => {
      useStartedAt({ current: el }, 'draw-1', 1234);
    });
    expect(onDocument.startTime).toBe(1234);
    expect(onScroll.startTime).toBeNull();
    expect(running.startTime).toBe(5);
  });
});
