/**
 * @file   apps/web/src/test/scrollingBoxes.ts
 * @module web
 * @brief  Makes every box of a jsdom test scroll, so the kit's tab stop (`useScrollTabStop`) takes it.
 *
 * Responsibility: the kit's hook looks at a box's size and its computed `overflow-y` and has no
 *                 ResizeObserver in jsdom. `boxesScroll()` gives the test those three: a
 *                 ResizeObserver that never calls back, content twice as high as the box, and
 *                 `overflow-y: auto`; `boxesRest()` takes them away again.
 * Depends on:     vitest
 * Used by:        ../components/scrollRegions.test
 * Spec:           docs/concepts/arena-look.md "The scroll rule of 2026-12-10"; WCAG 2.1.1
 */
import { vi } from 'vitest';

class NoObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

export function boxesScroll(): void {
  vi.stubGlobal('ResizeObserver', NoObserver);
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, value: 200 });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 100 });
  const real = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = real(element, pseudo);
    return new Proxy(style, {
      get: (target, key) => {
        if (key === 'overflowY') return 'auto';
        const value: unknown = Reflect.get(target, key, target);
        return typeof value === 'function' ? (value as () => unknown).bind(target) : value;
      },
    });
  });
}

export function boxesRest(): void {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight');
  Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
}
