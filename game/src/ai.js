// The brains for every player the human is not driving: formation holding, pressing the ball
// carrier, supporting runs, the goalkeeper's line, and the decisions a carrier makes — dribble,
// pass to an open teammate, or shoot when close. The same functions drive both teams, so the
// screenshot autopilot just hands both sides to the AI.

import { AI, BALL, GOAL, GOAL_Y, PITCH, PLAYER } from './config.js';

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function toward(from, to) {
  const d = Math.hypot(to.x - from.x, to.y - from.y);
  if (d < 0.01) return { x: 0, y: 0 };
  return { x: (to.x - from.x) / d, y: (to.y - from.y) / d };
}

/** Where a player stands when play is settled: its formation anchor, nudged toward the ball. */
export function formationSpot(player, ball) {
  const pull = 0.22;
  const x = player.homeX + (ball.x - player.homeX) * pull * (player.role === 'keeper' ? 0.15 : 1);
  const y = player.homeY + (ball.y - player.homeY) * pull * 0.55;
  return { x, y };
}

/** The goal a team attacks: home shoots right, away shoots left. */
export function attackGoal(team) {
  return team === 'home' ? { x: PITCH.right, y: GOAL_Y } : { x: PITCH.left, y: GOAL_Y };
}

/** The goal a team defends. */
export function defendGoal(team) {
  return team === 'home' ? { x: PITCH.left, y: GOAL_Y } : { x: PITCH.right, y: GOAL_Y };
}

function nearestTeammateToBall(players, team, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'keeper') continue;
    const d = dist(p, ball);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

function openTeammate(players, carrier, opponents) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate.team !== carrier.team || mate === carrier) continue;
    const forward = carrier.team === 'home' ? mate.x - carrier.x : carrier.x - mate.x;
    let pressure = 0;
    for (const opp of opponents) pressure += Math.max(0, 1 - dist(mate, opp) / 220);
    const score = forward * 0.9 - pressure * 120 + (mate.role === 'forward' ? 40 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * The move direction for one AI player this step. `decide` carries the carrier's choices
 * (pass target or shoot) back to the world; it is only filled for the ball carrier.
 */
export function aiDirection(player, world, random) {
  const { players, ball, owner } = world;
  const opponents = players.filter((p) => p.team !== player.team);
  const goal = attackGoal(player.team);
  const ownGoal = defendGoal(player.team);

  if (player.role === 'keeper') {
    const ballDist = dist(player, ball);
    const onLine = { x: ownGoal.x + (player.team === 'home' ? 26 : -26), y: GOAL_Y + (ball.y - GOAL_Y) * 0.42 };
    if (owner === null && ballDist < 150 && Math.abs(ball.x - ownGoal.x) < 260) return toward(player, ball);
    if (owner !== null && owner.team !== player.team && ballDist < 130) return toward(player, ball);
    return toward(player, onLine);
  }

  // The ball is loose: the nearest outfield player on each side chases it, the rest hold shape.
  if (owner === null) {
    const chaser = nearestTeammateToBall(players, player.team, ball);
    if (chaser === player) return toward(player, ball);
    const spot = formationSpot(player, ball);
    if (dist(player, spot) < 12) return { x: 0, y: 0 };
    return toward(player, spot);
  }

  // Our team has the ball.
  if (owner.team === player.team) {
    if (owner === player) {
      // Carry it up the pitch, veering away from the nearest presser.
      let dir = toward(player, goal);
      let nearest = null;
      let nearestDist = Infinity;
      for (const opp of opponents) {
        const d = dist(player, opp);
        if (d < nearestDist) {
          nearestDist = d;
          nearest = opp;
        }
      }
      if (nearest !== null && nearestDist < 90) {
        const away = { x: player.x - nearest.x, y: player.y - nearest.y };
        const len = Math.hypot(away.x, away.y) || 1;
        dir = { x: dir.x * 0.6 + (away.x / len) * 0.7, y: dir.y * 0.6 + (away.y / len) * 0.7 };
        const dl = Math.hypot(dir.x, dir.y) || 1;
        dir = { x: dir.x / dl, y: dir.y / dl };
      }
      return dir;
    }
    // Support: push up into space ahead of the carrier, or drop back if the carrier is pressed.
    const ahead = player.team === 'home' ? 1 : -1;
    const spot = {
      x: Math.min(PITCH.right - 60, Math.max(PITCH.left + 60, player.homeX + ahead * AI.supportDistance * 0.6 + (owner.x - player.homeX) * 0.25)),
      y: player.homeY + (ball.y - player.homeY) * 0.35,
    };
    if (dist(player, spot) < 14) return { x: 0, y: 0 };
    return toward(player, spot);
  }

  // They have the ball: the nearest two press, the rest fall back between ball and own goal.
  const pressers = [...players]
    .filter((p) => p.team === player.team && p.role !== 'keeper')
    .sort((a, b) => dist(a, ball) - dist(b, ball))
    .slice(0, 2);
  if (pressers.includes(player)) {
    const target = { x: owner.x + owner.vx * 0.12, y: owner.y + owner.vy * 0.12 };
    return toward(player, target);
  }
  const between = {
    x: ownGoal.x + (ball.x - ownGoal.x) * 0.45,
    y: player.homeY + (ball.y - player.homeY) * 0.4,
  };
  if (dist(player, between) < 14) return { x: 0, y: 0 };
  return toward(player, between);
}

/**
 * What the AI carrier does with the ball this step: 'dribble', or a pass/shoot order with its
 * target. Called on a reaction timer by the world, not every step, so carriers commit.
 */
export function aiCarrierDecision(carrier, world, random) {
  const { players, ball } = world;
  const goal = attackGoal(carrier.team);
  const goalDist = dist(carrier, goal);
  const opponents = players.filter((p) => p.team !== carrier.team);
  let pressure = 0;
  for (const opp of opponents) pressure += Math.max(0, 1 - dist(carrier, opp) / 200);

  if (goalDist < AI.shootRange && random() < AI.shootChance + pressure * 0.25) {
    const aimY = GOAL_Y + (random() - 0.5) * GOAL.halfHeight * 1.4;
    return { type: 'shoot', target: { x: goal.x, y: aimY }, power: 0.65 + random() * 0.35 };
  }
  if (pressure > AI.passWhenPressed) {
    const mate = openTeammate(players, carrier, opponents);
    if (mate !== null) return { type: 'pass', target: mate };
  }
  if (goalDist < AI.shootRange * 0.6 && random() < 0.2) {
    const aimY = GOAL_Y + (random() - 0.5) * GOAL.halfHeight * 1.4;
    return { type: 'shoot', target: { x: goal.x, y: aimY }, power: 0.6 + random() * 0.3 };
  }
  return { type: 'dribble' };
}

/** Distance from a player to the ball, shared by the world's trap and tackle checks. */
export function ballDistance(player, ball) {
  return Math.hypot(player.x - ball.x, player.y - (ball.y - ball.z * 0.4));
}

export { BALL, PLAYER };
