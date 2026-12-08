/**
 * @file   apps/web/src/game/drumSim.ts
 * @module web/game
 * @brief  The draw machine's drum as a small 2D simulation: balls that the turning drum tumbles.
 *
 * Responsibility: pure functions over a mutable drum state, no DOM, no clock and no randomness
 *                 (the start is the same on every screen). The balls fall under gravity, bounce
 *                 off each other, the hub and the drum wall; the wall drags them along by friction
 *                 and the three spokes, which turn with the drum, act as paddles that lift them, so
 *                 the balls are carried up and tumble back down. The turning speed eases towards
 *                 the speed asked for, so a speed-up shows as the drum winding up. Units are the
 *                 drawing's (./BallMachine: the drum's centre at (90, 84), its inside radius 74).
 *                 One `stepDrum` is a frame of real time: chunks of at most 1/30 s, each in a
 *                 few fixed sub-steps for a stable stack, so a long frame loses no turn.
 * Depends on:     nothing
 * Used by:        ./useDrumMotion, ./BallMachine (the start positions)
 * Spec:           docs/spec/01-game-design.md §13
 */

export interface DrumBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface DrumState {
  // The spokes' angle (radians) and the drum's turning speed (radians per second).
  angle: number;
  omega: number;
  readonly balls: DrumBall[];
}

// The drawing's drum: centre, inside radius of the rim, hub radius, ball radius, spoke half-width.
export const DRUM = { cx: 90, cy: 84, radius: 74, hub: 11, ball: 10.5, spoke: 2 } as const;
// The number of balls: as many as the drum holds with room to tumble (owner floor: 15).
export const DRUM_BALLS = 18;
// Calm: one turn in about 9 s. Before a draw: one turn in about 1.6 s.
export const CALM_OMEGA = (2 * Math.PI) / 9;
export const FAST_OMEGA = (2 * Math.PI) / 1.6;

const GRAVITY = 700;
const RESTITUTION = 0.5;
const WALL_FRICTION = 0.25;
const DAMPING = 0.15;
const SPIN_EASE = 2.5;
const SUB_STEPS = 4;
// One chunk of a frame's time is simulated at most this long (a stable stack); a longer frame
// runs several chunks, so the drum keeps the real time and never seems to stop while the page
// is busy (2026-12-07: frames of 100 to 180 ms after each draw on a player's screen lost most of
// their turn). Past `MAX_CATCH_UP` the time is dropped (a stalled tab must not run seconds).
const MAX_FRAME = 1 / 30;
const MAX_CATCH_UP = 0.25;

// The balls at rest in rows from the drum's floor up, centred, as many as fit in each row.
export function startBalls(count: number = DRUM_BALLS): DrumBall[] {
  const balls: DrumBall[] = [];
  const reach = DRUM.radius - DRUM.ball;
  const pitch = DRUM.ball * 2 + 0.5;
  for (let row = 0; balls.length < count; row += 1) {
    const y = DRUM.cy + reach - row * pitch;
    const half = Math.sqrt(Math.max(0, reach * reach - (y - DRUM.cy) ** 2));
    const fit = Math.max(1, Math.floor((half * 2) / pitch) + 1);
    const start = DRUM.cx - ((fit - 1) * pitch) / 2;
    for (let i = 0; i < fit && balls.length < count; i += 1) {
      balls.push({ x: start + i * pitch, y, vx: 0, vy: 0 });
    }
  }
  return balls;
}

export function createDrum(count: number = DRUM_BALLS): DrumState {
  return { angle: 0, omega: CALM_OMEGA, balls: startBalls(count) };
}

// One frame of `seconds` (up to `MAX_CATCH_UP`), in chunks of at most `MAX_FRAME`; the drum
// eases towards `targetOmega`.
export function stepDrum(drum: DrumState, seconds: number, targetOmega: number): void {
  let left = Math.min(Math.max(seconds, 0), MAX_CATCH_UP);
  while (left > 0) {
    const chunk = Math.min(left, MAX_FRAME);
    stepChunk(drum, chunk, targetOmega);
    left -= chunk;
  }
}

function stepChunk(drum: DrumState, seconds: number, targetOmega: number): void {
  const h = seconds / SUB_STEPS;
  for (let s = 0; s < SUB_STEPS; s += 1) {
    drum.omega += (targetOmega - drum.omega) * Math.min(1, h * SPIN_EASE);
    drum.angle = (drum.angle + drum.omega * h) % (2 * Math.PI);
    for (const ball of drum.balls) moveBall(ball, h);
    hitEachOther(drum.balls);
    // The drum's parts last, so no push between balls leaves one outside the rim.
    for (const ball of drum.balls) {
      hitSpokes(drum, ball);
      hitHub(ball);
      hitWall(drum, ball);
    }
  }
}

function moveBall(ball: DrumBall, h: number): void {
  ball.vy += GRAVITY * h;
  ball.vx *= 1 - DAMPING * h;
  ball.vy *= 1 - DAMPING * h;
  ball.x += ball.vx * h;
  ball.y += ball.vy * h;
}

interface Vec {
  readonly x: number;
  readonly y: number;
}

// Bounces a ball off a surface with outward normal `n` whose own velocity is `s`.
function bounce(ball: DrumBall, n: Vec, s: Vec): void {
  const rel = (ball.vx - s.x) * n.x + (ball.vy - s.y) * n.y;
  if (rel >= 0) return;
  ball.vx -= (1 + RESTITUTION) * rel * n.x;
  ball.vy -= (1 + RESTITUTION) * rel * n.y;
}

// The rim: keeps the ball inside, bounces it and drags it along with the turning drum.
function hitWall(drum: DrumState, ball: DrumBall): void {
  const dx = ball.x - DRUM.cx;
  const dy = ball.y - DRUM.cy;
  const d = Math.hypot(dx, dy);
  const reach = DRUM.radius - DRUM.ball;
  if (d <= reach || d === 0) return;
  const nx = -dx / d;
  const ny = -dy / d;
  ball.x = DRUM.cx - nx * reach;
  ball.y = DRUM.cy - ny * reach;
  // The wall's own velocity where the ball touches it (the drum turns about its centre).
  const wx = -drum.omega * (ball.y - DRUM.cy);
  const wy = drum.omega * (ball.x - DRUM.cx);
  bounce(ball, { x: nx, y: ny }, { x: wx, y: wy });
  // Friction pulls the ball's sliding along the wall towards the wall's speed.
  const tx = -ny;
  const ty = nx;
  const slide = (ball.vx - wx) * tx + (ball.vy - wy) * ty;
  ball.vx -= WALL_FRICTION * slide * tx;
  ball.vy -= WALL_FRICTION * slide * ty;
}

function hitHub(ball: DrumBall): void {
  const dx = ball.x - DRUM.cx;
  const dy = ball.y - DRUM.cy;
  const d = Math.hypot(dx, dy);
  const reach = DRUM.hub + DRUM.ball;
  if (d >= reach || d === 0) return;
  ball.x = DRUM.cx + (dx / d) * reach;
  ball.y = DRUM.cy + (dy / d) * reach;
  bounce(ball, { x: dx / d, y: dy / d }, { x: 0, y: 0 });
}

// The three spokes turn with the drum and push the balls like paddles.
function hitSpokes(drum: DrumState, ball: DrumBall): void {
  for (let k = 0; k < 3; k += 1) {
    const a = drum.angle + (k * 2 * Math.PI) / 3;
    // Up in the drawing at angle 0, as the spokes are drawn (./BallMachine).
    const ux = Math.sin(a);
    const uy = -Math.cos(a);
    const along = Math.min(
      DRUM.radius,
      Math.max(DRUM.hub, (ball.x - DRUM.cx) * ux + (ball.y - DRUM.cy) * uy),
    );
    const qx = DRUM.cx + ux * along;
    const qy = DRUM.cy + uy * along;
    const dx = ball.x - qx;
    const dy = ball.y - qy;
    const d = Math.hypot(dx, dy);
    const reach = DRUM.ball + DRUM.spoke;
    if (d >= reach || d === 0) continue;
    ball.x = qx + (dx / d) * reach;
    ball.y = qy + (dy / d) * reach;
    const wall = { x: -drum.omega * (qy - DRUM.cy), y: drum.omega * (qx - DRUM.cx) };
    bounce(ball, { x: dx / d, y: dy / d }, wall);
  }
}

// Each pair of touching balls is pushed apart and bounces (equal masses).
function hitEachOther(balls: DrumBall[]): void {
  const touch = DRUM.ball * 2;
  for (let i = 0; i < balls.length; i += 1) {
    const a = balls[i] as DrumBall;
    for (let j = i + 1; j < balls.length; j += 1) {
      const b = balls[j] as DrumBall;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= touch * touch || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const push = (touch - d) / 2;
      a.x -= nx * push;
      a.y -= ny * push;
      b.x += nx * push;
      b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel >= 0) continue;
      const j2 = ((1 + RESTITUTION) * rel) / 2;
      a.vx += j2 * nx;
      a.vy += j2 * ny;
      b.vx -= j2 * nx;
      b.vy -= j2 * ny;
    }
  }
}
