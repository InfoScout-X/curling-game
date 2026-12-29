// Button & Broom — match flow: ends, hammer, turns, delivery and sweeping.
import { ENDS, HACK, HOUSE, STONES_PER_END, TEAMS, VIEW, clamp, mulberry, speedForPower } from './config.js';
import { anyMoving, makeStone, physicsSelfTest, previewPath, scoreEnd, settleStones, stepStones, stoneSpeed } from './physics.js';
import { aimAt, chooseShot } from './ai.js';
import { Sound } from './audio.js';
import { drawScene } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const rand = mulberry((Date.now() % 2147483647) || 7);

export const state = {
  mode: 'title', time: 0, end: 1, hammer: 0, turnTeam: 0,
  stones: [], thrown: [0, 0], scores: [[], []], totals: [0, 0],
  delivered: null, aimAngle: 0, power: 0, charging: false, spin: 0.5,
  sweeping: false, brushTrail: [], particles: [], preview: [],
  message: '', subMessage: '', banner: null, counting: null, shotStone: null,
  aiPlan: null, aiTimer: 0, endTimer: 0, help: false, paused: false, frozen: false,
};
const keys = new Set();
const mouse = { x: HOUSE.x, y: HOUSE.y, down: false };
let lastBrush = null;
let sweepSoundAt = 0;

function banner(title, sub, seconds) {
  state.banner = { title, sub, until: state.time + (seconds || 2.6) };
}
function say(message, sub) {
  state.message = message;
  state.subMessage = sub || '';
  if (statusEl) statusEl.textContent = message;
}
function refreshShotStone() {
  const inHouseStones = state.stones.filter((s) => !s.out &&
    Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) <= HOUSE.r12 + 17);
  inHouseStones.sort((a, b) => Math.hypot(a.x - HOUSE.x, a.y - HOUSE.y) -
    Math.hypot(b.x - HOUSE.x, b.y - HOUSE.y));
  state.shotStone = inHouseStones[0] || null;
}
function refreshPreview() {
  if (state.mode === 'aim') {
    state.preview = previewPath(HACK.x, HACK.y, state.aimAngle,
      Math.max(state.power, 0.40), state.spin, speedForPower);
  } else if (state.mode === 'aiAim' && state.aiPlan) {
    state.preview = previewPath(HACK.x, HACK.y, state.aiPlan.angle,
      state.aiPlan.power, state.aiPlan.spin, speedForPower);
  } else state.preview = [];
}

export function newMatch() {
  state.scores = [[], []]; state.totals = [0, 0];
  state.end = 1; state.hammer = 0; state.frozen = false;
  startEnd();
  banner('END 1 — YOU HOLD THE HAMMER', 'Ember throws last. Make it count.', 3);
}
function startEnd() {
  state.stones = []; state.thrown = [0, 0];
  state.brushTrail = []; state.particles = [];
  state.counting = null; state.shotStone = null; state.delivered = null;
  state.turnTeam = 1 - state.hammer;
  beginTurn();
}
function beginTurn() {
  state.power = 0; state.charging = false; state.sweeping = false; lastBrush = null;
  refreshShotStone();
  const team = TEAMS[state.turnTeam];
  const stoneNo = state.thrown[state.turnTeam] + 1;
  const hammerStone = state.turnTeam === state.hammer && stoneNo === STONES_PER_END;
  if (state.turnTeam === 0) {
    state.mode = 'aim';
    state.spin = state.playerSpin ?? 0.5;
    const aim = aimAt(HOUSE.x, HOUSE.y, state.spin, 0);
    state.aimAngle = aim.angle;
    say(hammerStone ? 'Hammer stone — the end is yours to take' :
      `Your stone ${stoneNo} of ${STONES_PER_END} — call the shot`,
    state.shotStone ? (state.shotStone.team === 0 ? 'You sit shot. Guard it or draw another in.' :
      'Frost sits shot. Take it out or out-draw it.') :
      'Draw to the button, or guard the front of the house.');
  } else {
    state.mode = 'aiAim';
    state.aiPlan = chooseShot(state.stones, 1, STONES_PER_END - state.thrown[1],
      state.hammer === 1, rand);
    state.aiPlan.targetX = HOUSE.x; state.aiPlan.targetY = HOUSE.y;
    state.aiTimer = 1.7;
    state.spin = state.aiPlan.spin;
    say(`Frost skip calls: ${state.aiPlan.call}`,
      hammerStone ? 'Their hammer stone — hold your breath.' : 'Watch the line they choose.');
  }
  refreshPreview();
}

export function deliver(team, angle, power, spin) {
  const stone = makeStone(team, HACK.x, HACK.y);
  const speed = speedForPower(clamp(power, 0.03, 1));
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin; stone.moving = true;
  state.stones.push(stone);
  state.delivered = stone;
  state.thrown[team]++;
  state.mode = 'sliding';
  state.charging = false; state.sweeping = false; lastBrush = null;
  state.preview = [];
  Sound.ensure(); Sound.release();
  const weight = power < 0.32 ? 'Guard weight' : power < 0.52 ? 'Draw weight' :
    power < 0.76 ? 'Hit weight' : 'Peel weight';
  if (team === 0) say(`${weight} away — sweep to bend it!`,
    'Hold mouse or SPACE to brush: farther and straighter.');
  else say(`Frost delivers — ${weight.toLowerCase()}`, 'Their sweepers are judging the line.');
}

function finishSlide() {
  const removed = settleStones(state.stones);
  state.sweeping = false;
  refreshShotStone();
  if (removed.length) {
    say(removed.some((s) => s === state.delivered) ? 'That one is gone — hogged, wide or through' :
      'A stone leaves play', 'Stones must cross the far hog line and stay on the sheet.');
  }
  if (state.thrown[0] >= STONES_PER_END && state.thrown[1] >= STONES_PER_END) {
    scoreCurrentEnd();
    return;
  }
  state.turnTeam = 1 - state.turnTeam;
  beginTurn();
}
function scoreCurrentEnd() {
  const result = scoreEnd(state.stones);
  state.counting = result.counting;
  state.scores[0].push(result.team === 0 ? result.points : 0);
  state.scores[1].push(result.team === 1 ? result.points : 0);
  state.totals = [state.scores[0].reduce((a, b) => a + b, 0),
    state.scores[1].reduce((a, b) => a + b, 0)];
  state.mode = 'endScore';
  state.endTimer = 3.4;
  if (result.team === -1) {
    banner('BLANK END', 'No stone in the house — hammer stays put', 3.2);
    say('Blank end', 'The hammer does not change hands.');
    Sound.chime(false);
  } else {
    banner(`${TEAMS[result.team].name} SCORES ${result.points}`,
      result.points === 1 ? 'One counting stone' : `${result.points} counting stones`, 3.2);
    say(`End ${state.end}: ${TEAMS[result.team].name} scores ${result.points}`,
      `Match score — Ember ${state.totals[0]}, Frost ${state.totals[1]}.`);
    Sound.chime(result.team === 0);
  }
  state.nextHammer = result.team === -1 ? state.hammer : 1 - result.team;
}
function advanceAfterEnd() {
  if (state.end >= ENDS) {
    state.mode = 'matchOver';
    say(state.totals[0] > state.totals[1] ? 'Ember wins the match' :
      state.totals[0] < state.totals[1] ? 'Frost wins the match' : 'The match is tied',
    `Final — Ember ${state.totals[0]}, Frost ${state.totals[1]}.`);
    return;
  }
  state.end++;
  state.hammer = state.nextHammer;
  startEnd();
  banner(`END ${state.end} OF ${ENDS}`,
    state.hammer === 0 ? 'Hammer: Ember (you throw last)' : 'Hammer: Frost (they throw last)', 2.8);
}

function preset(kind) {
  if (state.mode !== 'aim') return;
  let shot;
  if (kind === 'guard') shot = aimAt(HOUSE.x - 208, HOUSE.y, state.spin, 0);
  else if (kind === 'draw') shot = aimAt(HOUSE.x, HOUSE.y, state.spin, 0.005);
  else {
    const target = state.shotStone && state.shotStone.team === 1 ? state.shotStone : null;
    shot = aimAt(target ? target.x : HOUSE.x, target ? target.y : HOUSE.y, state.spin, 0.21);
  }
  state.aimAngle = shot.angle;
  state.presetPower = shot.power;
  say(`${kind[0].toUpperCase() + kind.slice(1)} called — hold to the ${kind} mark, then release`,
    'The dotted line shows where this handle walks.');
  Sound.ensure(); Sound.click();
  refreshPreview();
}

function update(dt) {
  state.time += dt;
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.frozen || state.paused || state.help) return;
  for (const seg of state.brushTrail) seg.life -= dt;
  state.brushTrail = state.brushTrail.filter((seg) => seg.life > 0);

  if (state.mode === 'aim') {
    if (state.charging) state.power = clamp(state.power + dt / 1.45, 0, 1);
    refreshPreview();
  } else if (state.mode === 'aiAim') {
    state.aiTimer -= dt;
    state.power = clamp(state.aiPlan.power * (1 - Math.max(0, state.aiTimer) / 1.7), 0, 1);
    refreshPreview();
    if (state.aiTimer <= 0) {
      const plan = state.aiPlan;
      state.power = plan.power;
      deliver(1, plan.angle, plan.power, plan.spin);
    }
  } else if (state.mode === 'sliding') {
    const stone = state.delivered;
    const playerStone = stone && stone.team === 0;
    // Frost sweeps in bursts when the stone is past halfway and slowing.
    const aiSweep = stone && stone.team === 1 && stone.x > 560 &&
      Math.sin(state.time * 2.4) > -0.25;
    state.sweeping = !!(stone && stone.moving && (playerStone ? (mouse.down || keys.has(' ')) : aiSweep));
    const events = [];
    stepStones(state.stones, dt, state.sweeping, stone, events);
    for (const e of events) {
      Sound.clack(e.force);
      for (let i = 0; i < 14; i++) {
        const a = rand() * Math.PI * 2;
        state.particles.push({
          x: e.x, y: e.y, vx: Math.cos(a) * (30 + rand() * 70), vy: Math.sin(a) * (30 + rand() * 70),
          r: 1.6 + rand() * 2, life: 0.55, max: 0.55, color: i % 2 ? '#ffffff' : '#bfe3ef',
        });
      }
    }
    if (state.sweeping && stone && stone.moving) {
      const speed = stoneSpeed(stone);
      const ux = stone.vx / speed, uy = stone.vy / speed;
      const wiggle = Math.sin(state.time * 26) * 4;
      const brush = { x: stone.x + ux * 30 - uy * wiggle, y: stone.y + uy * 30 + ux * wiggle };
      if (lastBrush) {
        state.brushTrail.push({ x1: lastBrush.x, y1: lastBrush.y, x2: brush.x, y2: brush.y, life: 11, max: 11 });
        if (state.brushTrail.length > 420) state.brushTrail.splice(0, state.brushTrail.length - 420);
      }
      lastBrush = brush;
      if (state.time > sweepSoundAt) { Sound.sweep(); sweepSoundAt = state.time + 0.22; }
      if (rand() < 0.7) {
        state.particles.push({
          x: brush.x + (rand() - 0.5) * 26, y: brush.y + (rand() - 0.5) * 14,
          vx: -ux * 26, vy: -uy * 26, r: 1.8, life: 0.5, max: 0.5, color: '#ffffff',
        });
      }
    } else lastBrush = null;
    refreshShotStone();
    if (!anyMoving(state.stones)) finishSlide();
  } else if (state.mode === 'endScore') {
    state.endTimer -= dt;
    if (state.endTimer <= 0) advanceAfterEnd();
  }
}

function viewTransform() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  return { scale, ox: (window.innerWidth - VIEW.w * scale) / 2, oy: (window.innerHeight - VIEW.h * scale) / 2 };
}
function toGame(event) {
  const t = viewTransform();
  return { x: (event.clientX - t.ox) / t.scale, y: (event.clientY - t.oy) / t.scale };
}
function draw() {
  const t = viewTransform();
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0d1622'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(t.scale, 0, 0, t.scale, t.ox, t.oy);
  drawScene(ctx, state);
}

canvas.addEventListener('pointermove', (event) => {
  const p = toGame(event); mouse.x = p.x; mouse.y = p.y;
  if (state.mode === 'aim' && p.x > HACK.x + 50) {
    state.aimAngle = clamp(Math.atan2(p.y - HACK.y, p.x - HACK.x), -0.24, 0.24);
    refreshPreview();
  }
});
canvas.addEventListener('pointerdown', (event) => {
  Sound.ensure();
  if (Sound.ctx && Sound.ctx.state === 'suspended') Sound.ctx.resume();
  const p = toGame(event); mouse.x = p.x; mouse.y = p.y; mouse.down = true;
  if (state.mode === 'title') { newMatch(); return; }
  if (state.mode === 'matchOver') { newMatch(); return; }
  if (state.mode === 'aim' && !state.paused && !state.help) {
    state.charging = true; state.power = 0;
  }
});
window.addEventListener('pointerup', () => {
  const wasDown = mouse.down;
  mouse.down = false;
  if (wasDown && state.mode === 'aim' && state.charging) {
    deliver(0, state.aimAngle, Math.max(state.power, 0.04), state.spin);
  }
  state.charging = false;
});
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  keys.add(key === ' ' ? ' ' : key);
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  Sound.ensure();
  if (state.mode === 'title' && (key === 'enter' || key === ' ')) { newMatch(); return; }
  if (key === 'h') state.help = !state.help;
  else if (key === 'p') state.paused = !state.paused;
  else if (key === 'n') { Sound.muted = !Sound.muted; say(Sound.muted ? 'Sound off' : 'Sound on'); }
  else if (key === 'r') newMatch();
  else if (state.mode === 'aim') {
    if (key === 'q') { state.spin = clamp(state.spin - 0.25, -1, 1); state.playerSpin = state.spin; }
    else if (key === 'e') { state.spin = clamp(state.spin + 0.25, -1, 1); state.playerSpin = state.spin; }
    else if (key === 'arrowleft' || key === 'a') state.aimAngle = clamp(state.aimAngle - 0.0035, -0.24, 0.24);
    else if (key === 'arrowright' || key === 'd') state.aimAngle = clamp(state.aimAngle + 0.0035, -0.24, 0.24);
    else if (key === '1') preset('guard');
    else if (key === '2') preset('draw');
    else if (key === '3') preset('hit');
    else if (key === ' ' && !state.charging) { state.charging = true; state.power = 0; }
    refreshPreview();
  }
});
window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key === ' ' ? ' ' : key);
  if (key === ' ' && state.mode === 'aim' && state.charging) {
    deliver(0, state.aimAngle, Math.max(state.power, 0.04), state.spin);
    state.charging = false;
  }
});

// Screenshot poses and the opening state.
const params = new URLSearchParams(window.location.search);
const shot = Number(params.get('shot') || (typeof window !== 'undefined' ? window.__SHOT : 0));
if (shot >= 1 && shot <= 4) {
  applyShot(state, shot);
  refreshPreview();
  window.__shotReady = true;
} else {
  // A dressed sheet behind the title card.
  applyShot(state, 1);
  state.mode = 'title'; state.frozen = false; state.sweeping = false;
  state.end = 1; state.hammer = 0; state.scores = [[], []]; state.totals = [0, 0]; state.thrown = [0, 0];
  state.message = 'Welcome to the Lantern Rink';
  state.subMessage = 'Four ends against Frost. Closest to the button scores.';
}
window.__curling = { state, newMatch, deliver, physicsSelfTest };
console.info('Button & Broom self-test', physicsSelfTest());

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.033);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
