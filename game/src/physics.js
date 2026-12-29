// Stone physics: ice drag, late curl, sweeping and stone-on-stone hits.
import { CURL_ACCEL, FRICTION, HOUSE, LINES, SHEET, STONE_R, SWEPT_FRICTION, clamp, dist } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, moving: false, out: false, id: Math.random() };
}
export function stoneSpeed(s) { return Math.hypot(s.vx, s.vy); }
export function anyMoving(stones) { return stones.some((s) => s.moving && !s.out); }

// One physics step. `sweeping` is true while brushes work the delivered stone:
// drag drops so it runs farther, and the curl is held straighter.
export function stepStones(stones, dt, sweeping, delivered, events) {
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let n = 0; n < sub; n++) {
    for (const s of stones) {
      if (s.out || !s.moving) continue;
      const speed = stoneSpeed(s);
      if (speed <= 0) { s.moving = false; continue; }
      const swept = sweeping && s === delivered;
      const drag = FRICTION * (swept ? SWEPT_FRICTION : 1);
      // Curl bites as the stone slows: a turning handle walks it sideways late.
      const late = clamp(1.25 - speed / 330, 0.18, 1);
      const curl = s.spin * CURL_ACCEL * late * (swept ? 0.38 : 1);
      const ux = s.vx / speed, uy = s.vy / speed;
      s.vx += (-uy * curl) * h;
      s.vy += (ux * curl) * h;
      const next = Math.max(0, speed - drag * h);
      if (next === 0) { s.vx = 0; s.vy = 0; s.moving = false; }
      else { const k = next / speed; s.vx *= k; s.vy *= k; }
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * (0.6 + speed / 160);
    }
    collide(stones, events);
  }
}

// Equal granite, near-elastic: the shooter gives up its line, the struck stone takes it.
export function collide(stones, events) {
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy), min = STONE_R * 2;
      if (d === 0 || d >= min) continue;
      const nx = dx / d, ny = dy / d, push = (min - d) / 2;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const along = rvx * nx + rvy * ny;
      if (along >= 0) continue;
      const impulse = -along * 0.96;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = stoneSpeed(a) > 2; b.moving = stoneSpeed(b) > 2;
      b.spin = clamp(b.spin + a.spin * 0.35, -1, 1);
      if (events) events.push({ type: 'clack', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, force: Math.abs(along) });
    }
  }
}

// After everything stops: hogged, wide or through the back means the stone goes.
export function settleStones(stones) {
  const removed = [];
  for (const s of stones) {
    if (s.out) continue;
    const wide = s.y < SHEET.y + STONE_R * 0.4 || s.y > SHEET.y + SHEET.h - STONE_R * 0.4;
    const hogged = s.x < LINES.hogFar;
    const through = s.x > LINES.back + STONE_R;
    if (wide || hogged || through) { s.out = true; s.moving = false; removed.push(s); }
  }
  return removed;
}

export function inHouse(s) { return !s.out && dist(s.x, s.y, HOUSE.x, HOUSE.y) <= HOUSE.r12 + STONE_R; }

// Curling scoring: only the team owning the closest stone counts, one point
// for each of its stones nearer the button than the other team's best.
export function scoreEnd(stones) {
  const live = stones.filter(inHouse)
    .map((s) => ({ s, d: dist(s.x, s.y, HOUSE.x, HOUSE.y) }))
    .sort((p, q) => p.d - q.d);
  if (!live.length) return { team: -1, points: 0, counting: [] };
  const team = live[0].s.team;
  const counting = [];
  for (const item of live) {
    if (item.s.team !== team) break;
    counting.push(item.s);
  }
  return { team, points: counting.length, counting };
}

// Dotted aim preview: the same drag and curl, no other stones in the way.
export function previewPath(x, y, angle, power, spin, speedFor) {
  const pts = [];
  let px = x, py = y;
  let vx = Math.cos(angle) * speedFor(power), vy = Math.sin(angle) * speedFor(power);
  const h = 1 / 60;
  for (let i = 0; i < 60 * 7; i++) {
    const speed = Math.hypot(vx, vy);
    if (speed < 3) break;
    const late = clamp(1.25 - speed / 330, 0.18, 1);
    const curl = spin * CURL_ACCEL * late;
    const ux = vx / speed, uy = vy / speed;
    vx += -uy * curl * h; vy += ux * curl * h;
    const next = Math.max(0, speed - FRICTION * h);
    const k = speed ? next / speed : 0;
    vx *= k; vy *= k;
    px += vx * h; py += vy * h;
    if (i % 7 === 0) pts.push({ x: px, y: py });
    if (px > LINES.back + 30) break;
  }
  pts.push({ x: px, y: py });
  return pts;
}

export function physicsSelfTest() {
  const checks = [];
  const run = (stones, delivered) => {
    for (let t = 0; t < 14 && anyMoving(stones); t += 1 / 60) stepStones(stones, 1 / 60, false, delivered, null);
  };
  // A draw-weight stone from the hack should die near the button.
  const draw = makeStone(0, 176, HOUSE.y);
  draw.vx = Math.sqrt(2 * FRICTION * (HOUSE.x - 176)); draw.moving = true;
  run([draw], draw);
  checks.push(['draw stops at the button', Math.abs(draw.x - HOUSE.x) < 26]);
  // Curl walks a turning stone off its starting line.
  const curled = makeStone(0, 176, HOUSE.y);
  curled.vx = 320; curled.spin = 1; curled.moving = true;
  run([curled], curled);
  checks.push(['handle curls the stone sideways', curled.y > HOUSE.y + 24]);
  // A take-out transfers its line to the struck stone.
  const shooter = makeStone(0, 700, HOUSE.y); shooter.vx = 300; shooter.moving = true;
  const target = makeStone(1, HOUSE.x, HOUSE.y);
  run([shooter, target], shooter);
  checks.push(['take-out moves the struck stone', target.x > HOUSE.x + 60]);
  checks.push(['shooter stays near the house', Math.abs(shooter.x - HOUSE.x) < 90]);
  // Sweeping carries the same weight farther.
  const swept = makeStone(0, 176, HOUSE.y); swept.vx = 300; swept.moving = true;
  for (let t = 0; t < 14 && anyMoving([swept]); t += 1 / 60) stepStones([swept], 1 / 60, true, swept, null);
  const plain = makeStone(0, 176, HOUSE.y); plain.vx = 300; plain.moving = true;
  run([plain], plain);
  checks.push(['sweeping adds carry', swept.x > plain.x + 120]);
  // Scoring counts only stones beating the other team's best.
  const house = [makeStone(0, HOUSE.x + 8, HOUSE.y), makeStone(0, HOUSE.x - 30, HOUSE.y),
    makeStone(1, HOUSE.x + 55, HOUSE.y), makeStone(0, HOUSE.x + 90, HOUSE.y)];
  const scored = scoreEnd(house);
  checks.push(['closest team counts two', scored.team === 0 && scored.points === 2]);
  const blank = scoreEnd([makeStone(0, 500, HOUSE.y)]);
  checks.push(['empty house is a blank end', blank.team === -1 && blank.points === 0]);
  return checks;
}
