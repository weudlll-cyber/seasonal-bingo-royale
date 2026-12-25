/**
 * @file   apps/server/src/realtime/liveStepsRelease.test.ts
 * @module server/realtime
 * @brief  What the live steps keep per match goes when the match is released, once the queue is quiet.
 *
 * Responsibility: `release` keeps the match's counts while an event waits for its step or another
 *                 event came meanwhile, and drops them (sent, roomSent, queue) once the queue is
 *                 quiet. The maps are read through a cast: they are the thing under test.
 * Depends on:     vitest, ./liveSteps
 * Spec:           docs/spec/06-realtime-architecture.md §8
 */
import { describe, expect, it } from 'vitest';

import { LiveSteps } from './liveSteps.js';

interface Inside {
  waiting: Map<string, unknown[]>;
  sent: Map<string, number>;
  roomSent: Map<string, unknown>;
  queues: Map<string, Promise<void>>;
}

function steps(): { steps: LiveSteps; inside: Inside } {
  const steps = new LiveSteps({} as never);
  const inside = steps as unknown as Inside;
  inside.sent.set('m1', 5);
  inside.roomSent.set('m1', {});
  inside.queues.set('m1', Promise.resolve());
  return { steps, inside };
}

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const held = (i: Inside): boolean => i.sent.has('m1') || i.roomSent.has('m1') || i.queues.has('m1');

describe('LiveSteps.release', () => {
  it('drops the counts and the queue once the queue is quiet', async () => {
    const { steps: live, inside } = steps();
    live.release('m1');
    expect(held(inside)).toBe(true);
    await tick();
    expect(held(inside)).toBe(false);
  });

  it('keeps them while an event waits for its step', async () => {
    const { steps: live, inside } = steps();
    inside.waiting.set('m1', []);
    live.release('m1');
    await tick();
    expect(inside.sent.get('m1')).toBe(5);
    expect(inside.queues.has('m1')).toBe(true);
  });

  it('keeps them when another event came meanwhile', async () => {
    const { steps: live, inside } = steps();
    live.release('m1');
    inside.queues.set('m1', Promise.resolve());
    await tick();
    expect(inside.sent.get('m1')).toBe(5);
    expect(inside.queues.has('m1')).toBe(true);
  });
});
