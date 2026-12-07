// Drawing only: the match state and the current screen in, pixels out. The 1280x720 pitch
// is scaled to fit the window and centred, the margin filled with the backdrop colour. The
// stands hold a crowd of dots that bounce harder after a goal; the pitch is striped with its
// lines, boxes and centre circle; players are shirt-coloured discs with numbers, the one the
// human drives ringed in gold; the ball casts a shadow that stays on the grass while the ball
// itself rises on a shot.

import { FIELD, FONT, GOAL, GOAL_Y, MATCH_MINUTES, MATCH_SECONDS, PALETTE, PITCH, TEAMS } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_KICKOFF, PHASE_PLAY } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 72 };

/** Deterministic crowd dots: a hash of the index places each one, so the stands never jump. */
function crowdDot(index) {
  let h = (index * 2654435761) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  const u = (h >>> 0) / 4294967296;
  let h2 = ((index + 7919) * 2246822519) >>> 0;
  h2 ^= h2 >>> 13;
  const v = (h2 >>> 0) / 4294967296;
  return { u, v };
}

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const bestLabel = cachedLabel('Best result: ');
  const finalLabel = cachedLabel('');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawStands(crowd) {
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const bounce = crowd * crowd;
    for (let index = 0; index < 420; index += 1) {
      const dot = crowdDot(index);
      const side = index % 4;
      let x;
      let y;
      if (side === 0) {
        x = 8 + dot.u * (FIELD.width - 16);
        y = 10 + dot.v * 52;
      } else if (side === 1) {
        x = 8 + dot.u * (FIELD.width - 16);
        y = FIELD.height - 62 + dot.v * 52;
      } else if (side === 2) {
        x = 6 + dot.u * 44;
        y = 70 + dot.v * (FIELD.height - 140);
      } else {
        x = FIELD.width - 50 + dot.u * 44;
        y = 70 + dot.v * (FIELD.height - 140);
      }
      const lift = bounce * Math.abs(Math.sin(index * 1.7 + performance.now() / 90)) * 7;
      context.fillStyle = `hsl(${Math.floor(dot.u * 360)}, 60%, ${55 + Math.floor(dot.v * 20)}%)`;
      context.fillRect(x, y - lift, 5, 5);
    }
  }

  function drawPitch() {
    const stripes = 10;
    const stripeWidth = (PITCH.right - PITCH.left) / stripes;
    for (let i = 0; i < stripes; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(PITCH.left + i * stripeWidth, PITCH.top, stripeWidth + 1, PITCH.bottom - PITCH.top);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    context.beginPath();
    context.moveTo((PITCH.left + PITCH.right) / 2, PITCH.top);
    context.lineTo((PITCH.left + PITCH.right) / 2, PITCH.bottom);
    context.stroke();
    context.beginPath();
    context.arc((PITCH.left + PITCH.right) / 2, GOAL_Y, 74, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc((PITCH.left + PITCH.right) / 2, GOAL_Y, 5, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [1, -1]) {
      const edge = side === 1 ? PITCH.left : PITCH.right;
      const boxW = 150;
      const boxH = 300;
      const sixW = 62;
      const sixH = 170;
      context.strokeRect(side === 1 ? edge : edge - boxW, GOAL_Y - boxH / 2, boxW, boxH);
      context.strokeRect(side === 1 ? edge : edge - sixW, GOAL_Y - sixH / 2, sixW, sixH);
      context.beginPath();
      context.arc(side === 1 ? edge + 108 : edge - 108, GOAL_Y, 4, 0, Math.PI * 2);
      context.fill();
    }
    // Corner arcs.
    for (const cx of [PITCH.left, PITCH.right]) {
      for (const cy of [PITCH.top, PITCH.bottom]) {
        context.beginPath();
        context.arc(cx, cy, 16, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  function drawGoals() {
    for (const side of [1, -1]) {
      const edge = side === 1 ? PITCH.left : PITCH.right;
      const x0 = side === 1 ? edge - GOAL.depth : edge;
      context.fillStyle = 'rgba(255,255,255,0.08)';
      context.fillRect(x0, GOAL_Y - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
      context.strokeStyle = PALETTE.net;
      context.lineWidth = 2;
      for (let i = 0; i <= 4; i += 1) {
        const gx = x0 + (GOAL.depth / 4) * i;
        context.beginPath();
        context.moveTo(gx, GOAL_Y - GOAL.halfHeight);
        context.lineTo(gx, GOAL_Y + GOAL.halfHeight);
        context.stroke();
      }
      for (let i = 0; i <= 8; i += 1) {
        const gy = GOAL_Y - GOAL.halfHeight + ((GOAL.halfHeight * 2) / 8) * i;
        context.beginPath();
        context.moveTo(x0, gy);
        context.lineTo(x0 + GOAL.depth, gy);
        context.stroke();
      }
      context.strokeStyle = PALETTE.line;
      context.lineWidth = 4;
      context.strokeRect(x0, GOAL_Y - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    }
  }

  function drawPlayers(state, screen) {
    const controlled = state.players[state.controlled];
    for (let i = 0; i < state.players.length; i += 1) {
      const player = state.players[i];
      const team = TEAMS[player.team];
      const isControlled = screen !== SCREEN_TITLE && player === controlled;
      // Shadow.
      context.fillStyle = 'rgba(0,0,0,0.25)';
      context.beginPath();
      context.ellipse(player.x + 2, player.y + 4, player.radius, player.radius * 0.55, 0, 0, Math.PI * 2);
      context.fill();
      if (isControlled) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        context.beginPath();
        context.arc(player.x, player.y, player.radius + 7, 0, Math.PI * 2);
        context.stroke();
        context.beginPath();
        context.moveTo(player.x, player.y - player.radius - 12);
        context.lineTo(player.x - 6, player.y - player.radius - 22);
        context.lineTo(player.x + 6, player.y - player.radius - 22);
        context.closePath();
        context.fillStyle = PALETTE.gold;
        context.fill();
      }
      context.fillStyle = team.shirt;
      context.beginPath();
      context.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = team.trim;
      context.lineWidth = 2;
      context.stroke();
      // Facing tick: where the player is looking.
      context.strokeStyle = 'rgba(255,255,255,0.9)';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(player.x, player.y);
      context.lineTo(player.x + Math.cos(player.facing) * (player.radius + 5), player.y + Math.sin(player.facing) * (player.radius + 5));
      context.stroke();
      context.textBaseline = 'middle';
      text(String(player.number), player.x, player.y + 1, 13, '#ffffff', 'center');
      if (isControlled && player.stamina < 99.5) {
        const frac = player.stamina / 100;
        context.strokeStyle = 'rgba(0,0,0,0.35)';
        context.lineWidth = 4;
        context.beginPath();
        context.arc(player.x, player.y, player.radius + 12, 0, Math.PI * 2);
        context.stroke();
        context.strokeStyle = frac < 0.25 ? PALETTE.staminaLow : PALETTE.stamina;
        context.beginPath();
        context.arc(player.x, player.y, player.radius + 12, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        context.stroke();
      }
    }
  }

  function drawBall(ball) {
    const lift = ball.z * 1.6;
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(ball.x, ball.y + 3, 9 - Math.min(4, ball.z * 0.05), 5 - Math.min(2, ball.z * 0.03), 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(ball.x, ball.y - lift, 8, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ballPanel;
    context.beginPath();
    context.arc(ball.x - 2, ball.y - lift - 1, 2.6, 0, Math.PI * 2);
    context.arc(ball.x + 3, ball.y - lift + 2, 2, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(0,0,0,0.45)';
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(ball.x, ball.y - lift, 8, 0, Math.PI * 2);
    context.stroke();
  }

  function clockText(clock) {
    const minutes = (clock / MATCH_SECONDS) * MATCH_MINUTES;
    const mm = Math.floor(minutes);
    const ss = Math.floor((minutes - mm) * 60);
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  function drawScoreboard(state) {
    const w = 420;
    const h = 96;
    const x = (FIELD.width - w) / 2;
    const y = 6;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, w, h, 10);
    context.fill();
    context.textBaseline = 'middle';
    text(TEAMS.home.short, x + 26, y + 32, 26, TEAMS.home.shirt, 'left');
    text(String(state.score.home), x + 108, y + 32, 30, PALETTE.text, 'center');
    text('-', x + w / 2, y + 32, 26, PALETTE.muted, 'center');
    text(String(state.score.away), x + w - 108, y + 32, 30, PALETTE.text, 'center');
    text(TEAMS.away.short, x + w - 26, y + 32, 26, TEAMS.away.shirt, 'right');
    const half = state.phase === PHASE_FULLTIME ? 'FULL TIME' : state.clock < MATCH_SECONDS / 2 ? '1st HALF' : '2nd HALF';
    text(`${clockText(state.clock)}  ·  ${half}`, x + w / 2, y + 72, 20, PALETTE.text, 'center');
  }

  function drawCharge(charge) {
    if (charge <= 0) return;
    const w = 220;
    const h = 14;
    const x = (FIELD.width - w) / 2;
    const y = FIELD.height - 40;
    context.fillStyle = 'rgba(0,0,0,0.5)';
    context.beginPath();
    context.roundRect(x - 4, y - 4, w + 8, h + 8, 6);
    context.fill();
    context.fillStyle = PALETTE.charge;
    context.beginPath();
    context.roundRect(x, y, w * Math.min(1, charge), h, 6);
    context.fill();
    context.textBaseline = 'middle';
    text('SHOT POWER', x + w / 2, y - 16, 14, PALETTE.text, 'center');
  }

  function drawGoalBanner(state) {
    const pulse = 1 + Math.sin(performance.now() / 130) * 0.04;
    context.save();
    context.translate(FIELD.width / 2, 250);
    context.scale(pulse, pulse);
    context.textBaseline = 'middle';
    text(state.goalText, 0, 0, 64, PALETTE.gold, 'center');
    const score = `${TEAMS.home.short} ${state.score.home} - ${state.score.away} ${TEAMS.away.short}`;
    text(score, 0, 58, 30, PALETTE.text, 'center');
    context.restore();
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.roundRect(x, y, PANEL.width, height, 14);
    context.fill();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 76, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.gold, 'center');
  }

  function drawKickoffHint(state) {
    if (state.phase !== PHASE_KICKOFF) return;
    context.textBaseline = 'middle';
    text(state.kickoffTeam === 'home' ? 'Amber Foxes kick off' : 'Teal Herons kick off', FIELD.width / 2, FIELD.height - 64, 22, PALETTE.text, 'center');
  }

  /** Paint one frame: stands, pitch, players, ball, then the HUD or a panel for the screen. */
  function draw(state, screen, best, extras) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStands(state.crowd);
    drawPitch();
    drawGoals();
    drawPlayers(state, screen);
    drawBall(state.ball);
    if (screen === SCREEN_TITLE) {
      const lines = [
        `${TEAMS.home.name} vs ${TEAMS.away.name} — five a side under the lanterns.`,
        'Move with WASD or arrow keys. Hold Shift to sprint (drains stamina).',
        'Click to pass toward the mouse. Tap Space to pass, hold it to shoot.',
        'Tab switches player. P pauses. First to the final whistle wins.',
        '',
        best > 0 ? bestLabel(`${best} goal${best === 1 ? '' : 's'} in your best match`) : 'A 90-minute match in about two and a half minutes.',
      ];
      drawPanel('Lantern League', lines, 'Press Enter, Space or click to kick off');
      return;
    }
    drawScoreboard(state);
    if (extras !== undefined) drawCharge(extras.charge ?? 0);
    if (state.phase === PHASE_GOAL) drawGoalBanner(state);
    drawKickoffHint(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The lanterns stay lit. The ball waits.'], 'Press P or click to resume');
    } else if (screen === SCREEN_OVER) {
      const s = state.stats.home;
      const drawn = state.score.home === state.score.away;
      const winner = drawn ? null : state.score.home > state.score.away ? TEAMS.home.name : TEAMS.away.name;
      const lines = [
        `${TEAMS.home.name} ${state.score.home} - ${state.score.away} ${TEAMS.away.name}`,
        drawn ? 'Nobody takes it — a draw.' : `${winner} take the match.`,
        `Your Foxes: ${s.shots} shots, ${s.passes} passes, ${s.tackles} tackles.`,
        '',
        best > 0 ? bestLabel(`${best} goal${best === 1 ? '' : 's'} in your best match`) : '',
      ];
      drawPanel('Full Time', lines, 'Press Enter, Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Map a screen-pixel point onto the pitch (for the mouse pass target). */
    toPitch(screenX, screenY) {
      return { x: (screenX - view.x) / view.scale, y: (screenY - view.y) / view.scale };
    },
  };
}
