// The match itself: teams, possession, goals, the clock, stamina and the phases a match
// moves through (kickoff, play, goal celebration, full time). No drawing and no browser in
// it: step() advances one fixed step from a control object and returns what happened as bit
// flags, so the caller can react without the world knowing about screens or sound.

import {
  AI,
  BALL,
  FORMATIONS,
  GOAL,
  GOAL_BANNER_SECONDS,
  GOAL_Y,
  KICKOFF_PAUSE_SECONDS,
  MATCH_SECONDS,
  PITCH,
  PLAYER,
  STEP,
  TEAMS,
} from './config.js';
import { aiCarrierDecision, aiDirection, attackGoal, ballDistance } from './ai.js';
import { movePlayer, separatePlayers, stepBall } from './physics.js';

export const EVENT_GOAL = 1;
export const EVENT_SAVE = 2;
export const EVENT_TACKLE = 4;
export const EVENT_FULLTIME = 8;
export const EVENT_KICKOFF = 16;

export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

const NUMBERS = { home: [1, 4, 5, 9, 10], away: [1, 2, 3, 7, 11] };

function makePlayers() {
  const players = [];
  for (const team of ['home', 'away']) {
    const spots = FORMATIONS[team];
    for (let i = 0; i < spots.length; i += 1) {
      const spot = spots[i];
      players.push({
        team,
        role: spot.role,
        number: NUMBERS[team][i],
        x: PITCH.left + spot.x * (PITCH.right - PITCH.left),
        y: PITCH.top + spot.y * (PITCH.bottom - PITCH.top),
        homeX: PITCH.left + spot.x * (PITCH.right - PITCH.left),
        homeY: PITCH.top + spot.y * (PITCH.bottom - PITCH.top),
        vx: 0,
        vy: 0,
        radius: PLAYER.radius,
        stamina: PLAYER.staminaMax,
        tackleTimer: 0,
        decideTimer: 0.2 + i * 0.07,
        decision: { type: 'dribble' },
        facing: team === 'home' ? 0 : Math.PI,
        sprinting: false,
      });
    }
  }
  return players;
}

export function createWorld(random) {
  const players = makePlayers();
  const ball = { x: (PITCH.left + PITCH.right) / 2, y: GOAL_Y, vx: 0, vy: 0, z: 0, vz: 0 };
  const state = {
    players,
    ball,
    owner: null,
    controlled: 3,
    score: { home: 0, away: 0 },
    clock: 0,
    phase: PHASE_KICKOFF,
    phaseTimer: KICKOFF_PAUSE_SECONDS,
    kickoffTeam: 'home',
    goalTeam: null,
    goalText: '',
    crowd: 0.25,
    stats: { home: { shots: 0, passes: 0, tackles: 0, saves: 0 }, away: { shots: 0, passes: 0, tackles: 0, saves: 0 } },
  };

  function resetPositions(kickoffTeam) {
    for (const player of players) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.stamina = PLAYER.staminaMax;
      player.tackleTimer = 0;
      player.decision = { type: 'dribble' };
      player.facing = kickoffTeam === 'home' ? 0 : Math.PI;
    }
    ball.x = (PITCH.left + PITCH.right) / 2;
    ball.y = GOAL_Y;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    const forwards = players.filter((p) => p.team === kickoffTeam && p.role === 'forward');
    const kicker = forwards[0];
    kicker.x = ball.x - (kickoffTeam === 'home' ? 26 : -26);
    kicker.y = ball.y;
    state.owner = kicker;
    state.controlled = players.indexOf(kicker);
  }

  function reset() {
    state.score = { home: 0, away: 0 };
    state.clock = 0;
    state.kickoffTeam = 'home';
    state.goalTeam = null;
    state.goalText = '';
    state.crowd = 0.25;
    state.stats = { home: { shots: 0, passes: 0, tackles: 0, saves: 0 }, away: { shots: 0, passes: 0, tackles: 0, saves: 0 } };
    state.phase = PHASE_KICKOFF;
    state.phaseTimer = KICKOFF_PAUSE_SECONDS;
    resetPositions('home');
  }

  function nearestHomeToBall() {
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < players.length; i += 1) {
      const p = players[i];
      if (p.team !== 'home') continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return best;
  }

  function passBall(from, target, lead) {
    const aim = { x: target.x + (target.vx ?? 0) * (lead ? BALL.passLead : 0), y: target.y + (target.vy ?? 0) * (lead ? BALL.passLead : 0) };
    const d = Math.hypot(aim.x - ball.x, aim.y - ball.y) || 1;
    const speed = BALL.passSpeed;
    ball.vx = ((aim.x - ball.x) / d) * speed;
    ball.vy = ((aim.y - ball.y) / d) * speed;
    ball.z = 0;
    ball.vz = 0;
    state.owner = null;
    state.stats[from.team].passes += 1;
  }

  function shootBall(from, aimY, power) {
    const goal = attackGoal(from.team);
    const dx = goal.x - ball.x;
    const dy = aimY - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = BALL.shotSpeed * (0.55 + power * 0.45);
    ball.vx = (dx / d) * speed;
    ball.vy = (dy / d) * speed;
    ball.vz = BALL.shotRise * power;
    ball.z = 1;
    state.owner = null;
    state.stats[from.team].shots += 1;
  }

  function bestPassTarget(carrier) {
    let best = null;
    let bestScore = -Infinity;
    for (const mate of players) {
      if (mate.team !== carrier.team || mate === carrier) continue;
      const forward = carrier.team === 'home' ? mate.x - carrier.x : carrier.x - mate.x;
      let pressure = 0;
      for (const opp of players) {
        if (opp.team === carrier.team) continue;
        pressure += Math.max(0, 1 - Math.hypot(mate.x - opp.x, mate.y - opp.y) / 220);
      }
      const score = forward - pressure * 90 + (mate.role === 'forward' ? 30 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function humanControl(ctrl, events) {
    const me = players[state.controlled];
    if (ctrl.switchPlayer) {
      state.controlled = nearestHomeToBall();
      return events;
    }
    if (state.owner === me) {
      if (ctrl.shootPower !== null && ctrl.shootPower !== undefined) {
        shootBall(me, ctrl.shootAimY ?? GOAL_Y, ctrl.shootPower);
      } else if (ctrl.passPoint !== null && ctrl.passPoint !== undefined) {
        let target = null;
        let bestDist = Infinity;
        for (const mate of players) {
          if (mate.team !== 'home' || mate === me) continue;
          const d = Math.hypot(mate.x - ctrl.passPoint.x, mate.y - ctrl.passPoint.y);
          if (d < bestDist) {
            bestDist = d;
            target = mate;
          }
        }
        if (target !== null) passBall(me, target, true);
      } else if (ctrl.passNow) {
        const target = bestPassTarget(me);
        if (target !== null) passBall(me, target, true);
      }
    }
    return events;
  }

  function moveOne(player, direction, dt, wantSprint) {
    const tired = player.stamina < PLAYER.tiredBelow;
    const sprinting = wantSprint && player.stamina > 0 && (direction.x !== 0 || direction.y !== 0);
    const speed = (sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed) * (tired ? 0.85 : 1);
    if (sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
    else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
    player.sprinting = sprinting;
    if (direction.x !== 0 || direction.y !== 0) player.facing = Math.atan2(direction.y, direction.x);
    movePlayer(player, direction, speed, dt);
    if (player.tackleTimer > 0) player.tackleTimer -= dt;
  }

  function aiCarrierAct(player, dt) {
    player.decideTimer -= dt;
    if (player.decideTimer > 0) return;
    player.decideTimer = AI.reaction + random() * 0.15;
    player.decision = aiCarrierDecision(player, { players, ball, owner: state.owner }, random);
    if (player.decision.type === 'pass') passBall(player, player.decision.target, true);
    else if (player.decision.type === 'shoot') {
      shootBall(player, player.decision.target.y, player.decision.power);
    }
  }

  function tryTrapAndTackle() {
    let events = 0;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (state.owner === null && ball.z < 14) {
      // A slow ball is trapped by the first player close enough; a fast one can only be
      // stopped by a goalkeeper in front of goal, who parries it instead.
      let trapper = null;
      let trapDist = Infinity;
      for (const p of players) {
        const d = ballDistance(p, ball);
        if (d < BALL.trapRadius && d < trapDist) {
          trapDist = d;
          trapper = p;
        }
      }
      if (trapper !== null) {
        const defending = (trapper.team === 'home' && ball.x < PITCH.left + 150) || (trapper.team === 'away' && ball.x > PITCH.right - 150);
        if (speed > BALL.trapSpeed && trapper.role === 'keeper' && defending) {
          ball.vx = -ball.vx * 0.45 + (random() - 0.5) * 160;
          ball.vy = (random() - 0.5) * 320;
          ball.z = 2;
          ball.vz = 30;
          state.stats[trapper.team].saves += 1;
          events |= EVENT_SAVE;
        } else if (speed <= BALL.trapSpeed) {
          state.owner = trapper;
          if (trapper.team === 'home') state.controlled = players.indexOf(trapper);
        }
      }
    } else if (state.owner !== null) {
      const carrier = state.owner;
      for (const opp of players) {
        if (opp.team === carrier.team || opp.tackleTimer > 0) continue;
        if (Math.hypot(opp.x - carrier.x, opp.y - carrier.y) < PLAYER.tackleRadius) {
          opp.tackleTimer = PLAYER.tackleCooldown;
          state.owner = opp;
          ball.vx = opp.vx * 0.4;
          ball.vy = opp.vy * 0.4;
          state.stats[opp.team].tackles += 1;
          if (opp.team === 'home') state.controlled = players.indexOf(opp);
          events |= EVENT_TACKLE;
          break;
        }
      }
    }
    return events;
  }

  function goalScored(team) {
    state.score[team] += 1;
    state.goalTeam = team;
    state.goalText = team === 'home' ? 'GOAL! Amber Foxes score!' : 'GOAL! Teal Herons score!';
    state.phase = PHASE_GOAL;
    state.phaseTimer = GOAL_BANNER_SECONDS;
    state.crowd = 1;
    state.owner = null;
  }

  /**
   * One fixed step. `ctrl` is the human's input this step (move, sprint, pass/shoot orders,
   * switch), or null when the human side is AI-driven (screenshot staging). Returns event flags.
   */
  function step(dt, ctrl) {
    let events = 0;
    state.crowd = Math.max(0.25, state.crowd - dt * 0.12);

    if (state.phase === PHASE_FULLTIME) return events;
    if (state.phase === PHASE_GOAL) {
      state.phaseTimer -= dt;
      // The ball rests in the net while the crowd cheers.
      ball.vx *= 0.9;
      ball.vy *= 0.9;
      if (state.phaseTimer <= 0) {
        state.kickoffTeam = state.goalTeam === 'home' ? 'away' : 'home';
        resetPositions(state.kickoffTeam);
        state.goalTeam = null;
        state.phase = PHASE_KICKOFF;
        state.phaseTimer = KICKOFF_PAUSE_SECONDS;
        events |= EVENT_KICKOFF;
      }
      return events;
    }
    if (state.phase === PHASE_KICKOFF) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) state.phase = PHASE_PLAY;
      return events;
    }

    state.clock += dt;
    if (state.clock >= MATCH_SECONDS) {
      state.clock = MATCH_SECONDS;
      state.phase = PHASE_FULLTIME;
      state.owner = null;
      return EVENT_FULLTIME;
    }

    const humanDriven = ctrl !== null && ctrl !== undefined;
    if (humanDriven) events |= humanControl(ctrl, events);

    for (let i = 0; i < players.length; i += 1) {
      const player = players[i];
      const isControlled = humanDriven && i === state.controlled;
      if (isControlled) {
        const move = ctrl.move ?? { x: 0, y: 0 };
        moveOne(player, move, dt, !!ctrl.sprint);
        continue;
      }
      const direction = aiDirection(player, { players, ball, owner: state.owner }, random);
      const wantSprint = state.owner !== null && state.owner !== player && Math.hypot(ball.x - player.x, ball.y - player.y) < AI.pressRadius;
      moveOne(player, direction, dt, wantSprint);
      if (state.owner === player) aiCarrierAct(player, dt);
    }
    separatePlayers(players);

    if (state.owner !== null) {
      const carrier = state.owner;
      const fx = Math.cos(carrier.facing);
      const fy = Math.sin(carrier.facing);
      ball.x = carrier.x + fx * PLAYER.dribbleOffset;
      ball.y = carrier.y + fy * PLAYER.dribbleOffset;
      ball.vx = carrier.vx;
      ball.vy = carrier.vy;
      ball.z = 0;
      ball.vz = 0;
    } else {
      const scored = stepBall(ball, dt);
      if (scored !== null) {
        goalScored(scored);
        events |= EVENT_GOAL;
        return events;
      }
    }
    events |= tryTrapAndTackle();
    return events;
  }

  reset();
  return { state, reset, step };
}
