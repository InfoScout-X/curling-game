// Button & Broom — rink geometry, teams and tuning in one place.
export const VIEW = { w: 1280, h: 720 };
export const SHEET = { x: 78, y: 148, w: 1124, h: 428 };
export const HACK = { x: 176, y: 362 };
export const HOUSE = { x: 1032, y: 362, r12: 122, r8: 82, r4: 42, button: 13 };
export const LINES = { hogNear: 322, hogFar: 884, back: 1166, tee: HOUSE.x };
export const STONE_R = 17;
export const ENDS = 4;
export const STONES_PER_END = 4;
export const FRICTION = 56;          // px/s^2 of ice drag on a sliding stone
export const SWEPT_FRICTION = 0.52;  // sweeping cuts drag to about half
export const CURL_ACCEL = 21;        // sideways px/s^2 at full handle, late in the slide
export const MIN_SPEED = 196;
export const MAX_SPEED = 502;
export const TEAMS = [
  { id: 0, name: 'EMBER', short: 'EMB', color: '#e4572e', dark: '#9c3418', light: '#ffb59d', you: true },
  { id: 1, name: 'FROST', short: 'FRO', color: '#1b9aaa', dark: '#0f5f6b', light: '#a7e8ee', you: false },
];
export const WEIGHT_MARKS = [
  { at: 0.24, label: 'GUARD' },
  { at: 0.37, label: 'DRAW' },
  { at: 0.58, label: 'HIT' },
  { at: 0.82, label: 'PEEL' },
];
export function speedForPower(power) { return MIN_SPEED + (MAX_SPEED - MIN_SPEED) * power; }
export function powerForSpeed(speed) { return (speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED); }
// Weight that stops a stone after travelling `dist` px on unswept ice.
export function drawPower(dist) { return powerForSpeed(Math.sqrt(2 * FRICTION * Math.max(0, dist))); }
export function mulberry(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(bx - ax, by - ay); }
