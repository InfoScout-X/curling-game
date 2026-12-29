// Screenshot poses (?shot=1..4): real game states, frozen for the camera.
import { HOUSE } from './config.js';
import { makeStone } from './physics.js';

function placed(team, x, y, angle) {
  const s = makeStone(team, x, y);
  s.angle = angle || 0;
  return s;
}
function trail(st, x1, y1, x2, y2, bend) {
  const steps = 64;
  let px = x1, py = y1;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * bend + Math.sin(t * 22) * 2.6;
    st.brushTrail.push({ x1: px, y1: py, x2: x, y2: y, life: 9, max: 10 });
    px = x; py = y;
  }
}
function base(st, end, hammer, scores, thrown) {
  st.end = end; st.hammer = hammer; st.scores = scores;
  st.totals = [scores[0].reduce((a, b) => a + b, 0), scores[1].reduce((a, b) => a + b, 0)];
  st.thrown = thrown; st.stones = []; st.brushTrail = []; st.particles = [];
  st.counting = null; st.shotStone = null; st.frozen = true; st.banner = null;
}

export function applyShot(st, n) {
  if (n === 1) {
    // Cover: hammer stone sliding under the brushes, house already crowded.
    base(st, 3, 0, [[2, 0], [0, 1]], [4, 4]);
    st.mode = 'sliding'; st.turnTeam = 0; st.power = 0.42; st.spin = 0.75; st.sweeping = true;
    st.stones = [
      placed(1, HOUSE.x + 20, HOUSE.y - 14, 0.7),
      placed(0, HOUSE.x - 38, HOUSE.y + 30, -0.4),
      placed(1, HOUSE.x - 64, HOUSE.y - 58, 1.9),
      placed(0, 856, 448, 0.3),
      placed(1, 838, 292, -1.2),
      placed(0, 972, 462, 2.4),
      placed(1, 1088, 452, 0.9),
    ];
    const delivered = placed(0, 742, 388, 0.5);
    delivered.vx = 215; delivered.vy = -16; delivered.spin = 0.75; delivered.moving = true;
    st.stones.push(delivered); st.delivered = delivered;
    st.shotStone = st.stones[0];
    trail(st, 420, 404, 728, 384, 26);
    st.message = 'Hammer stone sliding — SWEEP!';
    st.subMessage = 'Brushing cuts the drag and holds the curl straighter.';
  } else if (n === 2) {
    // Aiming the draw around a guard, dotted curl line showing the walk.
    base(st, 2, 1, [[1], [0]], [2, 2]);
    st.mode = 'aim'; st.turnTeam = 0; st.power = 0.37; st.spin = -0.75; st.sweeping = false;
    st.aimAngle = Math.atan2(72, HOUSE.x - 176);
    st.stones = [
      placed(1, HOUSE.x + 12, HOUSE.y + 8, 0.4),
      placed(0, HOUSE.x - 52, HOUSE.y - 40, -0.8),
      placed(1, 850, 330, 1.4),
      placed(0, 902, 452, 2.1),
    ];
    st.shotStone = st.stones[0];
    trail(st, 470, 330, 820, 344, -18);
    st.message = 'Your call: draw around the guard';
    st.subMessage = 'Handle set to curl up — the dotted line walks late.';
  } else if (n === 3) {
    // The take-out connects: shot stone rolling away, shooter staying.
    base(st, 4, 0, [[2, 0, 1], [0, 2, 0]], [4, 4]);
    st.mode = 'sliding'; st.turnTeam = 0; st.power = 0.66; st.spin = 0.5; st.sweeping = true;
    const shooter = placed(0, 982, 326, 0.2);
    shooter.vx = 34; shooter.vy = 12; shooter.spin = 0.5; shooter.moving = true;
    const struck = placed(1, 1090, 410, 1.1);
    struck.vx = 215; struck.vy = 88; struck.moving = true;
    st.stones = [
      placed(0, HOUSE.x - 44, HOUSE.y + 44, -0.5),
      placed(1, 864, 300, 0.8),
      placed(0, 910, 470, 2.2),
      placed(1, 1146, 300, -0.9),
      shooter, struck,
    ];
    st.delivered = shooter;
    st.shotStone = st.stones[0];
    trail(st, 430, 372, 966, 322, 20);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      st.particles.push({
        x: 1040 + Math.cos(a) * (10 + (i % 5) * 7), y: 368 + Math.sin(a) * (8 + (i % 4) * 6),
        vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, r: 2.4, life: 0.8, max: 0.8,
        color: i % 2 ? '#ffffff' : '#bfe3ef',
      });
    }
    st.message = 'Take-out! Shot stone rolling out';
    st.subMessage = 'Hit weight, shooter staying for the count.';
  } else {
    // End scored: counting stones ringed in gold, scoreboard updated.
    base(st, 4, 0, [[2, 0, 1, 2], [0, 2, 0, 0]], [4, 4]);
    st.mode = 'endScore'; st.turnTeam = 0; st.power = 0; st.spin = 0.75; st.sweeping = false;
    const a = placed(0, HOUSE.x + 10, HOUSE.y - 8, 0.6);
    const b = placed(0, HOUSE.x - 34, HOUSE.y + 26, -0.3);
    st.stones = [
      a, b,
      placed(1, HOUSE.x + 62, HOUSE.y + 30, 1.3),
      placed(1, HOUSE.x - 78, HOUSE.y - 52, -1.0),
      placed(0, 866, 440, 0.4),
      placed(1, 1118, 452, 2.0),
    ];
    st.counting = [a, b]; st.shotStone = a;
    trail(st, 450, 398, 960, 372, 22);
    st.banner = { title: 'EMBER SCORES 2', sub: 'Two counting stones beat the Frost best', until: 1e9 };
    st.message = 'End 4 scored — Ember counts two';
    st.subMessage = 'Gold rings mark the stones that count.';
  }
  st.help = false; st.paused = false;
}
