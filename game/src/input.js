// Keyboard and pointer input. Held keys give a move direction; one-shot presses (start,
// pause, switch player) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. Space is a charge button: a quick tap
// passes, holding it charges a shot that fires on release. A mouse click passes toward the
// clicked spot, and the mouse's height over the pitch aims a charged shot.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SWITCH = 4;
export const ACTION_PASS_CLICK = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SWITCH = new Set(['Tab', 'KeyQ']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let sprint = false;
  let spaceDown = false;
  let spaceHeld = 0;
  let actions = 0;
  let mouse = { x: 640, y: 360, inside: false };
  let clickPoint = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SPRINT.has(event.code)) sprint = true;
    else if (event.code === 'Space') {
      if (!event.repeat) {
        spaceDown = true;
        spaceHeld = 0;
      }
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (SWITCH.has(event.code)) {
      if (!event.repeat) actions |= ACTION_SWITCH;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SPRINT.has(event.code)) sprint = false;
    else if (event.code === 'Space') spaceDown = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    sprint = false;
    spaceDown = false;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top, inside: true };
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    clickPoint = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    actions |= ACTION_PASS_CLICK;
  });

  return {
    /** Normalised move direction from the held keys, as {x, y}. */
    move() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    isSprinting() {
      return sprint;
    },
    isSpaceDown() {
      return spaceDown;
    },
    /** Seconds Space has been held in this press; the loop advances it. */
    chargeTime() {
      return spaceHeld;
    },
    advanceCharge(dt) {
      if (spaceDown) spaceHeld += dt;
    },
    releaseCharge() {
      const held = spaceHeld;
      spaceHeld = 0;
      return held;
    },
    /** The mouse position in screen pixels (the renderer maps it onto the pitch). */
    mouse() {
      return mouse;
    },
    /** The last click point in screen pixels, taken once. */
    takeClick() {
      const point = clickPoint;
      clickPoint = null;
      return point;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
