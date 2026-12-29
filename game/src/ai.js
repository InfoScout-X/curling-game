// The Frost skip: reads the house, then calls a draw, a guard or a take-out.
import { HACK, HOUSE, drawPower, clamp, dist } from './config.js';
import { inHouse } from './physics.js';

// Aim a delivery so drag and curl leave the stone near (tx, ty): start the
// line wide of the target, opposite the way the handle will walk it.
export function aimAt(tx, ty, spin, extraWeight) {
  const run = dist(HACK.x, HACK.y, tx, ty);
  const curlWalk = spin * (extraWeight > 0.1 ? 56 : 94) * Math.min(1, run / 856); // measured late-curl walk
  const angle = Math.atan2((ty - curlWalk) - HACK.y, tx - HACK.x);
  return { angle, power: clamp(drawPower(run) + (extraWeight || 0), 0.05, 1), spin };
}

export function chooseShot(stones, team, stonesLeft, hammer, rand) {
  const mine = stones.filter((s) => !s.out && s.team === team && inHouse(s));
  const theirs = stones.filter((s) => !s.out && s.team !== team && inHouse(s))
    .sort((a, b) => dist(a.x, a.y, HOUSE.x, HOUSE.y) - dist(b.x, b.y, HOUSE.x, HOUSE.y));
  const guards = stones.filter((s) => !s.out && s.team !== team && s.x > 760 && s.x < HOUSE.x - 120);
  const spin = rand() < 0.5 ? -0.75 : 0.75;
  const jitter = (amount) => (rand() + rand() - 1) * amount;
  let call, shot;
  if (theirs.length && (!mine.length || dist(theirs[0].x, theirs[0].y, HOUSE.x, HOUSE.y) <
      Math.min(...mine.map((s) => dist(s.x, s.y, HOUSE.x, HOUSE.y))))) {
    // Losing the house: hit the shot stone and try to stay for the roll.
    call = stonesLeft === 1 && hammer ? 'Hammer take-out' : 'Take-out';
    shot = aimAt(theirs[0].x, theirs[0].y, spin, 0.20);
  } else if (mine.length && stonesLeft > 1 && rand() < 0.55) {
    // Sitting shot: tuck a guard in front of it.
    call = 'Guard the shot stone';
    shot = aimAt(HOUSE.x - 205, HOUSE.y + jitter(46), spin, 0);
  } else if (guards.length && rand() < 0.4) {
    call = 'Draw around the guard';
    shot = aimAt(HOUSE.x - 24, HOUSE.y + (guards[0].y > HOUSE.y ? -58 : 58), spin, 0.01);
  } else {
    call = hammer && stonesLeft === 1 ? 'Hammer draw to the button' : 'Draw to the button';
    shot = aimAt(HOUSE.x + jitter(26), HOUSE.y + jitter(38), spin, 0.005);
  }
  shot.angle += jitter(0.0075);
  shot.power = clamp(shot.power + jitter(0.026), 0.05, 1);
  return { ...shot, call };
}
