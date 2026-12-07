// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world with both teams driven by the AI, so the frame is what a real
// match looks like and the same seed always gives the same frame. The goal scene stages a
// shot from the edge of the box and follows it into the net; the end scene fast-forwards the
// clock to the final whistle.

import { GOAL_Y, MATCH_SECONDS, PITCH, STEP } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 34;
const GOAL_LIMIT_SECONDS = 30;
const END_FASTFORWARD = MATCH_SECONDS - 3;

/** Step the world with no human input: both sides play themselves. */
function playAi(world, seconds) {
  for (let index = 0; index < seconds / STEP; index += 1) {
    const events = world.step(STEP, null);
    if (world.state.phase === PHASE_FULLTIME) break;
    void events;
  }
}

/** Line a shot up from just outside the box and let it fly until the net ripples. */
function stageGoal(world) {
  world.reset();
  const state = world.state;
  // Skip the kickoff pause, then place the home forward on the ball at the edge of the box.
  state.phase = PHASE_PLAY;
  const shooter = state.players.find((p) => p.team === 'home' && p.role === 'forward' && p.number === 10);
  const keeper = state.players.find((p) => p.team === 'away' && p.role === 'keeper');
  keeper.y = GOAL_Y + 46;
  shooter.x = PITCH.right - 330;
  shooter.y = GOAL_Y - 40;
  shooter.facing = 0;
  state.ball.x = shooter.x + 20;
  state.ball.y = shooter.y;
  state.owner = shooter;
  state.controlled = state.players.indexOf(shooter);
  // A driven low shot at the far corner, then follow the ball until the banner shows.
  let shot = false;
  for (let index = 0; index < GOAL_LIMIT_SECONDS / STEP; index += 1) {
    if (!shot) {
      world.step(STEP, { move: { x: 0, y: 0 }, sprint: false, shootPower: 0.9, shootAimY: GOAL_Y - 58, passPoint: null, passNow: false, switchPlayer: false });
      shot = true;
      continue;
    }
    world.step(STEP, null);
    if (state.phase === PHASE_GOAL) break;
  }
  return { screen: SCREEN_PLAY, best: state.score.home };
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    playAi(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: world.state.score.home };
  }
  if (name === 'goal') return stageGoal(world);
  if (name === 'end') {
    playAi(world, 20);
    world.state.clock = END_FASTFORWARD;
    // Keep playing until the whistle: goal celebrations and kickoffs stall the clock,
    // so a fixed number of steps might stop short of full time.
    for (let index = 0; index < 40 / STEP; index += 1) {
      world.step(STEP, null);
      if (world.state.phase === PHASE_FULLTIME) break;
    }
    return { screen: SCREEN_OVER, best: world.state.score.home };
  }
  playAi(world, START_SECONDS);
  return { screen: SCREEN_TITLE, best: 0 };
}
