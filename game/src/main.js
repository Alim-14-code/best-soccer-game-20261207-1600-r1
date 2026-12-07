// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is there.
// The match moves between four screens: title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_SAVE, EVENT_TACKLE, PHASE_FULLTIME } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS_CLICK, ACTION_PAUSE, ACTION_SWITCH, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** A Space press shorter than this passes; a longer hold shoots on release. */
const PASS_TAP_SECONDS = 0.3;
/** Full charge after holding Space this long. */
const CHARGE_SECONDS = 1.0;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

window.addEventListener('error', (event) => {
  window.__gameError = String(event.message ?? event.error ?? 'unknown error');
});

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { charge: 0 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let spaceWasDown = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sound.unlock();
    announce('Kick off. Amber Foxes against Teal Herons.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    sound.whistle(3);
    if (world.state.score.home > best) {
      best = world.state.score.home;
      saveBest(best);
    }
    const s = world.state.score;
    announce(`Full time. Amber Foxes ${s.home}, Teal Herons ${s.away}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL) {
      sound.cheer();
      sound.whistle(1);
      announce(`${world.state.goalText} ${world.state.score.home} - ${world.state.score.away}.`);
    }
    if (events & EVENT_SAVE) sound.bounce();
    if (events & EVENT_TACKLE) sound.tackle();
    if (events & EVENT_FULLTIME) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_PASS_CLICK) sound.unlock();
    return actions;
  }

  function step(actions) {
    const wasDown = spaceWasDown;
    const isDown = input.isSpaceDown();
    spaceWasDown = isDown;
    input.advanceCharge(STEP);

    let shootPower = null;
    let shootAimY = null;
    let passPoint = null;
    let passNow = false;
    if (screen === SCREEN_PLAY) {
      if (wasDown && !isDown) {
        const held = input.releaseCharge();
        const me = world.state.players[world.state.controlled];
        if (world.state.owner === me) {
          if (held >= PASS_TAP_SECONDS) {
            shootPower = Math.min(1, held / CHARGE_SECONDS);
            const mouse = renderer.toPitch(input.mouse().x, input.mouse().y);
            shootAimY = Math.min(442, Math.max(278, mouse.y));
            sound.kick(shootPower);
          } else {
            passNow = true;
            sound.kick(0.25);
          }
        }
      }
      if (actions & ACTION_PASS_CLICK) {
        const click = input.takeClick();
        if (click !== null) passPoint = renderer.toPitch(click.x, click.y);
      }
    } else {
      input.takeClick();
      if (!isDown) input.releaseCharge();
    }

    const ctrl = {
      move: input.move(),
      sprint: input.isSprinting(),
      shootPower,
      shootAimY,
      passPoint,
      passNow,
      switchPlayer: !!(actions & ACTION_SWITCH),
    };
    const events = world.step(STEP, ctrl);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
        if (world.state.phase === PHASE_FULLTIME && screen === SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }
    const charge = screen === SCREEN_PLAY && input.isSpaceDown() ? Math.min(1, input.chargeTime() / CHARGE_SECONDS) : 0;
    renderer.draw(world.state, screen, best, { charge });
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lantern League. Press Enter, Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
