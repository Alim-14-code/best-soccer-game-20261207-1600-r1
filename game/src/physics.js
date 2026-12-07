// Ball and player physics only: no teams, no score, no drawing. The ball is a free body
// with friction and a little height when shot; a player is a disc that accelerates toward its
// target velocity. Walls bounce the ball except inside a goal mouth, where it crosses the line.

import { BALL, GOAL, GOAL_Y, PITCH, PLAYER } from './config.js';

export function clampSpeed(body, max) {
  const speed = Math.hypot(body.vx, body.vy);
  if (speed > max) {
    body.vx = (body.vx / speed) * max;
    body.vy = (body.vy / speed) * max;
  }
}

export function movePlayer(player, direction, speed, dt) {
  const tx = direction.x * speed;
  const ty = direction.y * speed;
  // Ease toward the target velocity: a sprinter takes a beat longer to turn.
  const ease = Math.min(1, (PLAYER.acceleration / Math.max(1, speed)) * dt * 10);
  player.vx += (tx - player.vx) * ease;
  player.vy += (ty - player.vy) * ease;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  const r = player.radius;
  player.x = Math.min(PITCH.right - r, Math.max(PITCH.left + r, player.x));
  player.y = Math.min(PITCH.bottom - r, Math.max(PITCH.top + r, player.y));
}

function inMouth(y) {
  return y > GOAL_Y - GOAL.halfHeight && y < GOAL_Y + GOAL.halfHeight;
}

/**
 * Advance the ball one step. Returns 'home' when it crosses the away goal line (a home goal),
 * 'away' when it crosses the home goal line, or null. The ball never leaves the pitch except
 * through a mouth: the side walls and the goal backs bounce it.
 */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 260 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const drag = Math.max(0, 1 - BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
    ball.vx = 0;
    ball.vy = 0;
  }
  clampSpeed(ball, BALL.maxSpeed);
  const r = BALL.radius;
  if (ball.y < PITCH.top + r) {
    ball.y = PITCH.top + r;
    ball.vy = Math.abs(ball.vy) * 0.72;
  } else if (ball.y > PITCH.bottom - r) {
    ball.y = PITCH.bottom - r;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }
  if (ball.x < PITCH.left - GOAL.depth) {
    if (inMouth(ball.y)) return 'away';
    ball.x = PITCH.left - GOAL.depth;
    ball.vx = Math.abs(ball.vx) * 0.72;
  } else if (ball.x < PITCH.left + r && !inMouth(ball.y)) {
    ball.x = PITCH.left + r;
    ball.vx = Math.abs(ball.vx) * 0.72;
  }
  if (ball.x > PITCH.right + GOAL.depth) {
    if (inMouth(ball.y)) return 'home';
    ball.x = PITCH.right + GOAL.depth;
    ball.vx = -Math.abs(ball.vx) * 0.72;
  } else if (ball.x > PITCH.right - r && !inMouth(ball.y)) {
    ball.x = PITCH.right - r;
    ball.vx = -Math.abs(ball.vx) * 0.72;
  }
  return null;
}

/** Push two overlapping players apart so the pack never stacks on one spot. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = a.radius + b.radius - 2;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
