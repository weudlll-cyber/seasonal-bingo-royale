/**
 * @file   apps/web/src/game/drumSim.test.ts
 * @module web/game
 * @brief  The drum simulation: balls stay inside, a turning drum tumbles them, a still one rests.
 *
 * Responsibility: runs ./drumSim frame by frame (60 a second) and checks what the owner asked of
 *                 the machine (2026-12-07): the balls are carried up by the turning drum and fall
 *                 back, never leave the drum, settle when it stands, keep the real speed through
 *                 long frames, and every screen computes the same machine.
 * Depends on:     vitest, ./drumSim
 * Spec:           docs/spec/01-game-design.md §13
 */
import { describe, expect, it } from 'vitest';

import {
  CALM_OMEGA,
  createDrum,
  DRUM,
  DRUM_BALLS,
  FAST_OMEGA,
  stepDrum,
  type DrumState,
} from './drumSim.js';

const FRAME = 1 / 60;

function run(drum: DrumState, seconds: number, omega: number, each?: () => void): void {
  for (let t = 0; t < seconds; t += FRAME) {
    stepDrum(drum, FRAME, omega);
    each?.();
  }
}

function farthest(drum: DrumState): number {
  return Math.max(...drum.balls.map((b) => Math.hypot(b.x - DRUM.cx, b.y - DRUM.cy)));
}

describe('the drum simulation', () => {
  it('starts with the balls at rest inside the drum, no two overlapping', () => {
    const drum = createDrum();
    expect(drum.balls).toHaveLength(DRUM_BALLS);
    expect(farthest(drum)).toBeLessThanOrEqual(DRUM.radius - DRUM.ball + 0.01);
    for (const [i, a] of drum.balls.entries()) {
      for (const b of drum.balls.slice(i + 1)) {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(DRUM.ball * 2 - 0.01);
      }
    }
  });

  it('keeps every ball inside the drum while it spins fast', () => {
    const drum = createDrum();
    let worst = 0;
    run(drum, 10, FAST_OMEGA, () => {
      worst = Math.max(worst, farthest(drum));
    });
    expect(worst).toBeLessThanOrEqual(DRUM.radius - DRUM.ball + 0.5);
  });

  it('carries balls up into the upper half and lets them fall back (tumbling)', () => {
    const drum = createDrum();
    let lifted = 0;
    let fell = 0;
    run(drum, 6, FAST_OMEGA, () => {
      for (const b of drum.balls) {
        if (b.y < DRUM.cy - DRUM.radius / 3) lifted += 1;
        if (b.vy > 120) fell += 1;
      }
    });
    expect(lifted).toBeGreaterThan(50);
    expect(fell).toBeGreaterThan(50);
  });
});

describe('the drum simulation: speed', () => {
  it('moves the balls at the calm speed too, less than before a draw', () => {
    const calm = createDrum();
    const fast = createDrum();
    let calmTravel = 0;
    let fastTravel = 0;
    run(calm, 5, CALM_OMEGA, () => {
      calmTravel += calm.balls.reduce((sum, b) => sum + Math.hypot(b.vx, b.vy) * FRAME, 0);
    });
    run(fast, 5, FAST_OMEGA, () => {
      fastTravel += fast.balls.reduce((sum, b) => sum + Math.hypot(b.vx, b.vy) * FRAME, 0);
    });
    expect(calmTravel).toBeGreaterThan(0);
    expect(fastTravel).toBeGreaterThan(calmTravel * 2);
  });

  it('winds the drum up towards the speed asked for, not at once', () => {
    const drum = createDrum();
    stepDrum(drum, FRAME, FAST_OMEGA);
    expect(drum.omega).toBeLessThan(FAST_OMEGA / 2);
    run(drum, 2, FAST_OMEGA);
    expect(drum.omega).toBeGreaterThan(FAST_OMEGA * 0.95);
  });

  it('lets the balls settle when the drum stands', () => {
    const drum = createDrum();
    drum.omega = 0;
    run(drum, 6, 0);
    const speed = Math.max(...drum.balls.map((b) => Math.hypot(b.vx, b.vy)));
    expect(speed).toBeLessThan(5);
  });

  it('keeps turning at the real speed through long frames (a busy page)', () => {
    // The drum at its calm speed; 150 ms frames turn it as far as 10 ms frames over the same time.
    const busy = createDrum();
    const smooth = createDrum();
    for (let i = 0; i < 4; i += 1) stepDrum(busy, 0.15, CALM_OMEGA);
    for (let i = 0; i < 60; i += 1) stepDrum(smooth, 0.01, CALM_OMEGA);
    expect(busy.angle).toBeCloseTo(smooth.angle, 2);
  });

  it('drops the time of a stalled frame past a quarter second', () => {
    const drum = createDrum();
    stepDrum(drum, 5, CALM_OMEGA);
    expect(drum.angle).toBeCloseTo(CALM_OMEGA * 0.25, 3);
  });

  it('computes the same machine on every screen', () => {
    const a = createDrum();
    const b = createDrum();
    run(a, 3, FAST_OMEGA);
    run(b, 3, FAST_OMEGA);
    expect(a.balls).toEqual(b.balls);
  });
});
