// Every tuning number, colour and team name in one place. The pitch is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends on the screen.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The pitch rectangle and the two goal mouths, in logical pixels. */
export const PITCH = { left: 76, top: 84, right: 1204, bottom: 636 };
export const GOAL = { depth: 30, halfHeight: 82 };
export const GOAL_Y = (PITCH.top + PITCH.bottom) / 2;

/** A real match is 150 seconds of play, shown on the clock as 90 minutes. */
export const MATCH_SECONDS = 150;
export const MATCH_MINUTES = 90;

/** How long the GOAL! banner and the kickoff reset last, in seconds. */
export const GOAL_BANNER_SECONDS = 2.6;
export const KICKOFF_PAUSE_SECONDS = 0.9;

export const PLAYER = {
  radius: 13,
  walkSpeed: 235,
  sprintSpeed: 325,
  acceleration: 1500,
  dribbleOffset: 20,
  tackleRadius: 26,
  tackleCooldown: 0.9,
  staminaMax: 100,
  sprintDrain: 26,
  staminaRegen: 15,
  tiredBelow: 25,
};

export const BALL = {
  radius: 8,
  friction: 0.55,
  stopSpeed: 12,
  passSpeed: 520,
  passLead: 0.35,
  shotSpeed: 780,
  shotRise: 46,
  maxSpeed: 980,
  trapRadius: 24,
  trapSpeed: 300,
};

export const AI = {
  pressRadius: 240,
  supportDistance: 150,
  shootRange: 330,
  shootChance: 0.55,
  passWhenPressed: 0.45,
  keeperRush: 46,
  reaction: 0.12,
};

/** Five a side: goalkeeper, two defenders, two forwards. */
export const FORMATIONS = {
  home: [
    { role: 'keeper', x: 0.06, y: 0.5 },
    { role: 'defender', x: 0.26, y: 0.24 },
    { role: 'defender', x: 0.26, y: 0.76 },
    { role: 'forward', x: 0.48, y: 0.32 },
    { role: 'forward', x: 0.48, y: 0.68 },
  ],
  away: [
    { role: 'keeper', x: 0.94, y: 0.5 },
    { role: 'defender', x: 0.74, y: 0.24 },
    { role: 'defender', x: 0.74, y: 0.76 },
    { role: 'forward', x: 0.52, y: 0.32 },
    { role: 'forward', x: 0.52, y: 0.68 },
  ],
};

export const TEAMS = {
  home: { name: 'Amber Foxes', short: 'FOX', shirt: '#f59e0b', trim: '#7c2d12', skin: '#f2c89b' },
  away: { name: 'Teal Herons', short: 'HER', shirt: '#14b8a6', trim: '#134e4a', skin: '#e8b98a' },
};

export const PALETTE = {
  backdrop: '#0b1220',
  stand: '#16213a',
  grassA: '#2f9e44',
  grassB: '#2b8f3e',
  line: 'rgba(255,255,255,0.85)',
  net: 'rgba(255,255,255,0.55)',
  ball: '#f8fafc',
  ballPanel: '#1e293b',
  panel: 'rgba(10, 16, 32, 0.88)',
  text: '#f1f5f9',
  muted: '#94a3b8',
  gold: '#fbbf24',
  charge: '#fb7185',
  stamina: '#4ade80',
  staminaLow: '#f87171',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result (most goals scored in one match) is kept between visits. */
export const BEST_KEY = 'lantern-league.best-goals';
