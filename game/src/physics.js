// Emberfield Cup — ball and player physics. One job: move things, collide
// them, and report what happened (goal, save, tackle). No AI, no drawing.

import { MATCH, PITCH } from './config.js';

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

// A fresh ball at centre spot, still.
export function freshBall() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
    vx: 0, vy: 0,
    z: 0, // visual "height" of a shot: rises, then falls back to the grass
    vz: 0,
    owner: null, // the player currently dribbling it, or null when loose
    lastTouch: null,
  };
}

// Ball rolls, slows, bounces off the touchlines and goal backs; a ball that
// crosses a goal line inside the mouth is a goal. Returns 'home' | 'away' |
// null. Arcade rule: the ball never leaves play except through a goal mouth.
export function stepBall(ball, dt) {
  if (ball.owner) return null;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.pow(MATCH.ballFriction, dt * 60);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < 6) { ball.vx = 0; ball.vy = 0; }

  // Shot height: rises while vz is up, gravity pulls it back down.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }

  const cy = (PITCH.top + PITCH.bottom) / 2;
  const inMouth = Math.abs(ball.y - cy) < PITCH.goalHalfWidth;
  const r = MATCH.ballRadius;

  // Goal lines: inside the mouth the ball flies on into the net.
  if (ball.x - r < PITCH.left) {
    if (inMouth && ball.x < PITCH.left - PITCH.goalDepth) return 'away';
    if (!inMouth || ball.x < PITCH.left - PITCH.goalDepth) {
      ball.x = PITCH.left + r;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
  }
  if (ball.x + r > PITCH.right) {
    if (inMouth && ball.x > PITCH.right + PITCH.goalDepth) return 'home';
    if (!inMouth || ball.x > PITCH.right + PITCH.goalDepth) {
      ball.x = PITCH.right - r;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
  }
  if (ball.y - r < PITCH.top) { ball.y = PITCH.top + r; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y + r > PITCH.bottom) { ball.y = PITCH.bottom - r; ball.vy = -Math.abs(ball.vy) * 0.55; }
  return null;
}

// Move a player, keep them on the pitch (goalkeepers may step into the box
// mouth but never leave the pitch), and drain/regenerate sprint stamina.
// speedMul lets the match slow a player who is dribbling the ball.
export function stepPlayer(player, mx, my, dt, sprinting, speedMul = 1) {
  const wantSprint = sprinting && player.stamina > 1 && (mx !== 0 || my !== 0);
  if (wantSprint) player.stamina = Math.max(0, player.stamina - MATCH.staminaDrainPerSecond * dt);
  else player.stamina = Math.min(MATCH.staminaMax, player.stamina + MATCH.staminaRegenPerSecond * dt);
  const speed = MATCH.baseSpeed * (wantSprint ? MATCH.sprintMultiplier : 1) * player.freshness * speedMul;
  player.x = clamp(player.x + mx * speed * dt, PITCH.left + 8, PITCH.right - 8);
  player.y = clamp(player.y + my * speed * dt, PITCH.top + 8, PITCH.bottom - 8);
  if (mx !== 0 || my !== 0) player.facing = Math.atan2(my, mx);
}

// A kick: the ball leaves the foot toward (tx, ty) at the given speed, with
// a little lift on hard shots so it visibly rises off the grass.
export function kickBall(ball, fromX, fromY, tx, ty, speed, lift) {
  const dx = tx - fromX;
  const dy = ty - fromY;
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = lift || 0;
  ball.z = 0;
}

// A fast ball (a shot) is blocked by the first player it runs into: it
// deflects off them at half speed with a random nudge, so a goalkeeper
// standing on their line can save, and a defender can block. Returns the
// blocking player, or null. Slow balls are trapped instead (see
// claimLooseBall in match.js), never blocked.
export function blockShot(ball, players) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 400) return null;
  for (const p of players) {
    const reach = MATCH.playerRadius + MATCH.ballRadius + 6;
    if (distance(p.x, p.y, ball.x, ball.y) > reach) continue;
    // Deflect: reverse the ball's direction away from the player, damped.
    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = dx / len;
    const ny = dy / len;
    const dot = ball.vx * nx + ball.vy * ny;
    ball.vx = (ball.vx - 2 * dot * nx) * 0.45 + (Math.random() * 120 - 60);
    ball.vy = (ball.vy - 2 * dot * ny) * 0.45 + (Math.random() * 120 - 60);
    ball.x = p.x + nx * (reach + 2);
    ball.y = p.y + ny * (reach + 2);
    return p;
  }
  return null;
}

// The nearest player of a team to a point (used for auto-switching control
// and for finding a pass target).
export function nearestPlayer(players, x, y, exclude) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p === exclude) continue;
    const d = distance(p.x, p.y, x, y);
    if (d < bestDist) { bestDist = d; best = p; }
  }
  return best;
}
