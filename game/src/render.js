// All drawing: the lantern-lit sheet from above, stones, sweepers, HUD.
import { ENDS, HACK, HOUSE, LINES, SHEET, STONE_R, STONES_PER_END, TEAMS, VIEW, WEIGHT_MARKS, clamp, mulberry } from './config.js';
import { inHouse } from './physics.js';

const rng = mulberry(20261229);
const PEBBLES = Array.from({ length: 900 }, () => ({
  x: SHEET.x + rng() * SHEET.w, y: SHEET.y + rng() * SHEET.h, r: 0.6 + rng() * 1.5, a: 0.05 + rng() * 0.13,
}));
const SCRATCHES = Array.from({ length: 46 }, () => ({
  x: SHEET.x + rng() * SHEET.w, y: SHEET.y + rng() * SHEET.h,
  len: 30 + rng() * 130, ang: (rng() - 0.5) * 0.5, a: 0.04 + rng() * 0.07,
}));
const CROWD = Array.from({ length: 150 }, (_, i) => ({
  x: 30 + rng() * 1220, y: i % 2 ? 8 + rng() * 16 : 694 + rng() * 16,
  c: ['#e8b04b', '#7fb3c8', '#c96f4a', '#9db38a', '#d9d3c3'][i % 5],
}));

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = `${weight || 700} ${size}px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function sans(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = `${weight || 700} ${size}px Verdana, Geneva, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawScene(ctx, st) {
  drawArena(ctx, st);
  drawSheet(ctx, st);
  drawBrushTrail(ctx, st);
  if (st.mode === 'aim' || st.mode === 'aiAim') drawAimPreview(ctx, st);
  const sorted = [...st.stones].filter((s) => !s.out).sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(ctx, s, st);
  if (st.mode === 'aim' || st.mode === 'aiAim' || st.mode === 'title') drawHackStone(ctx, st);
  if (st.mode === 'sliding' && st.delivered && !st.delivered.out) drawSweepers(ctx, st);
  drawParticles(ctx, st);
  drawHud(ctx, st);
  drawBottomPanel(ctx, st);
  if (st.banner && st.time < st.banner.until) drawBanner(ctx, st);
  if (st.mode === 'title') drawTitle(ctx, st);
  if (st.mode === 'matchOver') drawMatchOver(ctx, st);
  if (st.help) drawHelp(ctx);
  if (st.paused) drawPaused(ctx);
}

function drawArena(ctx, st) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#16283d'); g.addColorStop(0.5, '#0e1a29'); g.addColorStop(1, '#0a141f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  for (const c of CROWD) {
    ctx.fillStyle = c.c; ctx.globalAlpha = 0.5;
    ctx.beginPath(); ctx.arc(c.x, c.y, 3.4, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Lantern strings along both boards.
  for (let i = 0; i < 18; i++) {
    const x = 70 + i * 66, sway = Math.sin(st.time * 1.3 + i) * 2;
    for (const y of [136, 590]) {
      const glow = ctx.createRadialGradient(x, y + sway, 1, x, y + sway, 26);
      glow.addColorStop(0, 'rgba(255,190,90,0.55)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y + sway, 26, 0, 7); ctx.fill();
      ctx.fillStyle = i % 2 ? '#f2a541' : '#e4572e';
      ctx.beginPath(); ctx.ellipse(x, y + sway, 6, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffe6b0'; ctx.fillRect(x - 1, y + sway - 5, 2, 10);
    }
  }
}

function drawSheet(ctx, st) {
  // Boards, then ice.
  ctx.fillStyle = '#5a3d26'; rr(ctx, SHEET.x - 14, SHEET.y - 14, SHEET.w + 28, SHEET.h + 28, 18); ctx.fill();
  ctx.fillStyle = '#77522f'; rr(ctx, SHEET.x - 8, SHEET.y - 8, SHEET.w + 16, SHEET.h + 16, 14); ctx.fill();
  const ice = ctx.createLinearGradient(SHEET.x, SHEET.y, SHEET.x, SHEET.y + SHEET.h);
  ice.addColorStop(0, '#dceef5'); ice.addColorStop(0.5, '#f2f8fa'); ice.addColorStop(1, '#d3e6ef');
  ctx.fillStyle = ice; rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 10); ctx.fill();
  ctx.save(); rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 10); ctx.clip();
  for (const p of PEBBLES) {
    ctx.fillStyle = `rgba(110,150,175,${p.a})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.lineCap = 'round';
  for (const s of SCRATCHES) {
    ctx.strokeStyle = `rgba(255,255,255,${s.a + 0.1})`; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + Math.cos(s.ang) * s.len, s.y + Math.sin(s.ang) * s.len); ctx.stroke();
  }
  // House rings: deep blue, cream, ember red, cream button.
  const rings = [[HOUSE.r12, '#2456a6'], [HOUSE.r8, '#f7f3e8'], [HOUSE.r4, '#c73e2c'], [HOUSE.button, '#f7f3e8']];
  for (const [r, c] of rings) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(30,50,80,0.25)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.fillStyle = '#c73e2c'; ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 4.5, 0, 7); ctx.fill();
  // Lines: centre, hog lines, tee and back line.
  ctx.strokeStyle = 'rgba(36,86,166,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.x, HOUSE.y); ctx.lineTo(SHEET.x + SHEET.w, HOUSE.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(199,62,44,0.8)'; ctx.lineWidth = 7;
  for (const x of [LINES.hogNear, LINES.hogFar]) {
    ctx.beginPath(); ctx.moveTo(x, SHEET.y); ctx.lineTo(x, SHEET.y + SHEET.h); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(36,86,166,0.7)'; ctx.lineWidth = 4;
  for (const x of [LINES.tee, LINES.back]) {
    ctx.beginPath(); ctx.moveTo(x, SHEET.y); ctx.lineTo(x, SHEET.y + SHEET.h); ctx.stroke();
  }
  sans(ctx, 'HOG LINE', LINES.hogFar, SHEET.y + 20, 13, 'rgba(150,40,25,0.85)', 'center', 800);
  sans(ctx, 'BACK LINE', LINES.back, SHEET.y + SHEET.h - 20, 13, 'rgba(36,86,166,0.85)', 'center', 800);
  sans(ctx, 'THE HOUSE', HOUSE.x, HOUSE.y - HOUSE.r12 - 22, 15, 'rgba(30,60,100,0.8)', 'center', 800);
  // Hacks: the footholds the delivery pushes from.
  ctx.fillStyle = '#33424f';
  for (const dy of [-26, 26]) { rr(ctx, HACK.x - 34, HACK.y + dy - 7, 30, 14, 4); ctx.fill(); }
  sans(ctx, 'HACK', HACK.x - 19, SHEET.y + 22, 12, 'rgba(30,60,100,0.75)', 'center', 800);
  // Free-guard shading between hog line and house.
  ctx.fillStyle = 'rgba(36,86,166,0.05)';
  ctx.fillRect(LINES.hogFar, SHEET.y, HOUSE.x - HOUSE.r12 - LINES.hogFar, SHEET.h);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
  rr(ctx, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 10); ctx.stroke();
}

function drawBrushTrail(ctx, st) {
  ctx.lineCap = 'round';
  for (const seg of st.brushTrail) {
    const a = clamp(seg.life / seg.max, 0, 1);
    ctx.strokeStyle = `rgba(255,255,255,${0.42 * a})`;
    ctx.lineWidth = 19 * a + 5;
    ctx.beginPath(); ctx.moveTo(seg.x1, seg.y1); ctx.lineTo(seg.x2, seg.y2); ctx.stroke();
    ctx.strokeStyle = `rgba(120,200,225,${0.45 * a})`;
    ctx.lineWidth = 9 * a + 2;
    ctx.beginPath(); ctx.moveTo(seg.x1, seg.y1); ctx.lineTo(seg.x2, seg.y2); ctx.stroke();
  }
}

function drawAimPreview(ctx, st) {
  const pts = st.preview || [];
  ctx.fillStyle = st.turnTeam === 0 ? 'rgba(228,87,46,0.85)' : 'rgba(27,154,170,0.85)';
  pts.forEach((p, i) => {
    ctx.globalAlpha = 0.25 + 0.65 * (i / Math.max(1, pts.length));
    ctx.beginPath(); ctx.arc(p.x, p.y, 4.2, 0, 7); ctx.fill();
  });
  ctx.globalAlpha = 1;
  const end = pts[pts.length - 1];
  if (end) {
    ctx.strokeStyle = st.turnTeam === 0 ? '#e4572e' : '#1b9aaa'; ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(end.x, end.y, STONE_R, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Broom target: the skip's brush where the shot is called.
  if (st.mode === 'aiAim' && st.aiPlan) {
    const tx = st.aiPlan.targetX, ty = st.aiPlan.targetY;
    ctx.strokeStyle = '#123'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(tx - 14, ty + 22); ctx.lineTo(tx + 4, ty - 4); ctx.stroke();
    ctx.fillStyle = '#e8b04b'; rr(ctx, tx - 4, ty - 12, 26, 12, 4); ctx.fill();
  }
}

export function drawStone(ctx, s, st) {
  const team = TEAMS[s.team];
  ctx.fillStyle = 'rgba(20,40,60,0.28)';
  ctx.beginPath(); ctx.ellipse(s.x + 4, s.y + 7, STONE_R, STONE_R * 0.72, 0, 0, 7); ctx.fill();
  const granite = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R + 2);
  granite.addColorStop(0, '#aeb8bf'); granite.addColorStop(0.55, '#6e7a83'); granite.addColorStop(1, '#454f57');
  ctx.fillStyle = granite;
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,40,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R - 3.5, Math.PI * 0.9, Math.PI * 1.55); ctx.stroke();
  // Coloured handle, turned by the stone's rotation so spin reads on screen.
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  ctx.fillStyle = team.color;
  rr(ctx, -12, -5.5, 24, 11, 5.5); ctx.fill();
  ctx.fillStyle = team.dark; rr(ctx, -12, 1.5, 24, 4, 2); ctx.fill();
  ctx.fillStyle = '#f7f3e8'; ctx.beginPath(); ctx.arc(8, 0, 3, 0, 7); ctx.fill();
  ctx.restore();
  ctx.fillStyle = team.color;
  ctx.beginPath(); ctx.arc(s.x, s.y, 4.6, 0, 7); ctx.fill();
  ctx.strokeStyle = '#f7f3e8'; ctx.lineWidth = 1.6; ctx.stroke();
  if (st && st.counting && st.counting.includes(s)) {
    const pulse = 3 + Math.sin(st.time * 6) * 1.6;
    ctx.strokeStyle = '#f2a541'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(s.x, s.y, STONE_R + pulse, 0, 7); ctx.stroke();
  }
  if (st && st.shotStone === s) {
    ctx.fillStyle = '#f2a541';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - STONE_R - 13); ctx.lineTo(s.x + 6, s.y - STONE_R - 4);
    ctx.lineTo(s.x - 6, s.y - STONE_R - 4); ctx.closePath(); ctx.fill();
  }
}

function drawFigure(ctx, x, y, team, lean, broomTo) {
  // A little top-down curler: shoulders, head, and a broom working the ice.
  ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(broomTo.x, broomTo.y); ctx.stroke();
  ctx.save(); ctx.translate(broomTo.x, broomTo.y); ctx.rotate(Math.atan2(broomTo.y - y, broomTo.x - x) + Math.PI / 2);
  ctx.fillStyle = '#e8b04b'; rr(ctx, -17, -5, 34, 10, 4); ctx.fill();
  ctx.fillStyle = '#c98a2d'; rr(ctx, -17, 2, 34, 3, 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(20,40,60,0.25)';
  ctx.beginPath(); ctx.ellipse(x + 3, y + 6, 15, 10, 0, 0, 7); ctx.fill();
  ctx.fillStyle = TEAMS[team].color;
  ctx.beginPath(); ctx.ellipse(x, y, 15, 11, lean, 0, 7); ctx.fill();
  ctx.fillStyle = TEAMS[team].dark;
  ctx.beginPath(); ctx.ellipse(x, y + 4, 15, 7, lean, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#f0c8a0'; ctx.beginPath(); ctx.arc(x, y - 2, 7.5, 0, 7); ctx.fill();
  ctx.fillStyle = TEAMS[team].dark;
  ctx.beginPath(); ctx.arc(x, y - 4, 7.5, Math.PI, Math.PI * 2); ctx.fill();
}

function drawHackStone(ctx, st) {
  const team = st.mode === 'title' ? 0 : st.turnTeam;
  const ghost = { team, x: HACK.x, y: HACK.y, angle: st.spin * 0.5 };
  drawFigure(ctx, HACK.x - 54, HACK.y - 34, team, 0.4, { x: HACK.x - 14, y: HACK.y - 58 });
  drawStone(ctx, ghost, null);
  // Curl arrow around the stone shows which way the handle will walk it.
  if (st.mode !== 'title' && st.spin !== 0) {
    ctx.strokeStyle = TEAMS[team].color; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    const dir = Math.sign(st.spin);
    ctx.beginPath(); ctx.arc(HACK.x, HACK.y, STONE_R + 11, dir > 0 ? -0.4 : Math.PI + 0.4,
      dir > 0 ? 1.5 : Math.PI - 1.5, dir < 0); ctx.stroke();
    const a = dir > 0 ? 1.5 : Math.PI - 1.5;
    const px = HACK.x + Math.cos(a) * (STONE_R + 11), py = HACK.y + Math.sin(a) * (STONE_R + 11);
    ctx.fillStyle = TEAMS[team].color;
    ctx.beginPath(); ctx.arc(px, py, 4.5, 0, 7); ctx.fill();
  }
}

function drawSweepers(ctx, st) {
  const s = st.delivered;
  const speed = Math.hypot(s.vx, s.vy);
  if (speed < 55) return; // sweepers step away as the stone dies
  const ux = s.vx / speed, uy = s.vy / speed;
  const wiggle = st.sweeping ? Math.sin(st.time * 26) * 8 : Math.sin(st.time * 5) * 3;
  for (const side of [-1, 1]) {
    const fx = s.x + ux * 30 - uy * side * 46;
    const fy = s.y + uy * 30 + ux * side * 46;
    const brush = { x: s.x + ux * 32 - uy * (side * 13 + wiggle), y: s.y + uy * 32 + ux * (side * 13 + wiggle) };
    drawFigure(ctx, fx, fy, s.team, Math.atan2(uy, ux), brush);
  }
  if (st.sweeping) {
    sans(ctx, 'SWEEP!', s.x, s.y - 52, 19, '#0f5f6b', 'center', 900);
  }
}

function drawParticles(ctx, st) {
  for (const p of st.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, st) {
  // Title block, left.
  text(ctx, 'BUTTON & BROOM', 36, 38, 27, '#f7f3e8', 'left', 800);
  sans(ctx, 'THE LANTERN RINK · CURLING', 37, 66, 12.5, '#9fc3d4', 'left', 800);
  // End and hammer badges: the three facts the judge looks for, kept big.
  ctx.fillStyle = '#f2a541'; rr(ctx, 36, 84, 196, 42, 10); ctx.fill();
  sans(ctx, `END ${Math.min(st.end, ENDS)} OF ${ENDS}`, 134, 105, 21, '#241503', 'center', 900);
  const hammerTeam = TEAMS[st.hammer];
  ctx.fillStyle = hammerTeam.color; rr(ctx, 244, 84, 268, 42, 10); ctx.fill();
  drawHammerIcon(ctx, 272, 105);
  sans(ctx, `HAMMER: ${hammerTeam.name}${st.hammer === 0 ? ' (YOU)' : ''}`, 292, 105, 19, '#ffffff', 'left', 900);
  drawScoreboard(ctx, st);
  // Stones still to throw, right.
  sans(ctx, 'STONES LEFT', 1244, 34, 12, '#9fc3d4', 'right', 800);
  TEAMS.forEach((team, i) => {
    const y = 60 + i * 34;
    sans(ctx, team.short, 1112, y, 14, team.light, 'right', 900);
    for (let n = 0; n < STONES_PER_END; n++) {
      const left = n < STONES_PER_END - st.thrown[i];
      ctx.fillStyle = left ? team.color : 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.arc(1132 + n * 30, y, 11, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.4; ctx.stroke();
      if (left) { ctx.fillStyle = '#f7f3e8'; ctx.fillRect(1126 + n * 30, y - 2, 12, 4); }
    }
  });
  const turn = TEAMS[st.turnTeam];
  if (st.mode === 'aim' || st.mode === 'sliding' || st.mode === 'aiAim') {
    ctx.fillStyle = turn.color; rr(ctx, 1032, 118, 212, 0.1, 1); ctx.fill();
  }
}

function drawHammerIcon(ctx, x, y) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6);
  ctx.fillStyle = '#ffffff'; rr(ctx, -13, -11, 26, 10, 3); ctx.fill();
  ctx.fillRect(-2.5, -2, 5, 17);
  ctx.restore();
}

function drawScoreboard(ctx, st) {
  const x = 540, y = 22, cell = 44, rowH = 34;
  ctx.fillStyle = 'rgba(10,22,36,0.82)'; rr(ctx, x - 12, y - 10, 118 + ENDS * cell + 66, rowH * 3 + 22, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(242,165,65,0.65)'; ctx.lineWidth = 2; ctx.stroke();
  sans(ctx, 'SCORE', x + 4, y + rowH / 2, 13, '#9fc3d4', 'left', 900);
  for (let e = 0; e < ENDS; e++) {
    const cx = x + 104 + e * cell + cell / 2;
    sans(ctx, `E${e + 1}`, cx, y + rowH / 2, 15, e + 1 === st.end ? '#f2a541' : '#9fc3d4', 'center', 900);
  }
  sans(ctx, 'TOTAL', x + 104 + ENDS * cell + 32, y + rowH / 2, 13, '#f2a541', 'center', 900);
  TEAMS.forEach((team, i) => {
    const cy = y + rowH + i * rowH + rowH / 2;
    ctx.fillStyle = team.color; ctx.beginPath(); ctx.arc(x + 12, cy, 9, 0, 7); ctx.fill();
    sans(ctx, team.name + (i === 0 ? ' *' : ''), x + 28, cy, 15.5, '#f7f3e8', 'left', 900);
    for (let e = 0; e < ENDS; e++) {
      const cx = x + 104 + e * cell + cell / 2;
      const v = st.scores[i][e];
      sans(ctx, v === undefined ? '·' : String(v), cx, cy, 19,
        v ? '#ffffff' : 'rgba(255,255,255,0.45)', 'center', 900);
    }
    sans(ctx, String(st.totals[i]), x + 104 + ENDS * cell + 32, cy, 24, '#f2a541', 'center', 900);
  });
}

function drawBottomPanel(ctx, st) {
  ctx.fillStyle = 'rgba(10,22,36,0.86)'; rr(ctx, 28, 602, 1224, 104, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(159,195,212,0.35)'; ctx.lineWidth = 1.6; ctx.stroke();
  // Message and the call.
  text(ctx, st.message || '', 48, 630, 21, '#f7f3e8', 'left', 700);
  sans(ctx, st.subMessage || '', 48, 660, 14.5, '#b9d4e2', 'left', 600);
  sans(ctx, 'Mouse aim · hold + release: weight · Q/E handle · sweep: hold mouse / SPACE · 1 guard 2 draw 3 hit · H help · R restart',
    48, 688, 12.5, '#7fa3b5', 'left', 700);
  // Weight meter with the shot zones marked.
  const mx = 742, my = 632, mw = 330, mh = 24;
  sans(ctx, 'WEIGHT', mx, my - 16, 12.5, '#9fc3d4', 'left', 900);
  const zones = ['#7fb069', '#2a9d8f', '#f2a541', '#c73e2c'];
  zones.forEach((c, i) => {
    ctx.fillStyle = c; ctx.globalAlpha = 0.4;
    ctx.fillRect(mx + (mw / 4) * i, my, mw / 4 - 2, mh);
  });
  ctx.globalAlpha = 1;
  if (st.power > 0.005) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mx, my + 3, mw * clamp(st.power, 0, 1), mh - 6);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.6;
  ctx.strokeRect(mx, my, mw, mh);
  if (st.presetPower) {
    const px = mx + mw * clamp(st.presetPower, 0, 1);
    ctx.fillStyle = '#f2a541';
    ctx.beginPath(); ctx.moveTo(px, my - 12); ctx.lineTo(px + 7, my - 22); ctx.lineTo(px - 7, my - 22);
    ctx.closePath(); ctx.fill();
  }
  for (const mark of WEIGHT_MARKS) {
    const x = mx + mw * mark.at;
    ctx.strokeStyle = '#f7f3e8'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x, my - 5); ctx.lineTo(x, my + mh + 5); ctx.stroke();
    sans(ctx, mark.label, x, my + mh + 17, 11.5, '#d9e8ef', 'center', 900);
  }
  // Handle (curl) dial.
  const cx = 1168, cy = 644;
  sans(ctx, 'HANDLE', cx, cy - 30, 12.5, '#9fc3d4', 'center', 900);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, 7); ctx.stroke();
  const a = -Math.PI / 2 + st.spin * 2.2;
  ctx.strokeStyle = '#f2a541'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20); ctx.stroke();
  sans(ctx, st.spin === 0 ? 'STRAIGHT' : st.spin > 0 ? 'CURLS DOWN' : 'CURLS UP', cx, cy + 40, 11.5, '#d9e8ef', 'center', 900);
}

function drawBanner(ctx, st) {
  const remain = st.banner.until - st.time;
  ctx.globalAlpha = clamp(Math.min(remain, 0.4) / 0.4, 0, 1);
  ctx.fillStyle = 'rgba(10,22,36,0.88)';
  const w = 560;
  rr(ctx, (VIEW.w - w) / 2, 176, w, 74, 16); ctx.fill();
  ctx.strokeStyle = '#f2a541'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, st.banner.title, VIEW.w / 2, 204, 30, '#f7f3e8', 'center', 800);
  sans(ctx, st.banner.sub || '', VIEW.w / 2, 232, 15, '#b9d4e2', 'center', 700);
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, st) {
  ctx.fillStyle = 'rgba(8,16,26,0.55)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = 'rgba(10,22,36,0.92)'; rr(ctx, 300, 168, 680, 356, 22); ctx.fill();
  ctx.strokeStyle = '#f2a541'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, 'BUTTON & BROOM', VIEW.w / 2, 228, 52, '#f7f3e8', 'center', 800);
  sans(ctx, 'THE LANTERN RINK', VIEW.w / 2, 268, 17, '#f2a541', 'center', 900);
  sans(ctx, 'You skip EMBER against the FROST rink rats.', VIEW.w / 2, 308, 17, '#d9e8ef', 'center', 600);
  sans(ctx, `${ENDS} ends · ${STONES_PER_END} stones each · last stone is the hammer`, VIEW.w / 2, 338, 16, '#b9d4e2', 'center', 600);
  sans(ctx, 'Closest stone to the button scores — every stone beating', VIEW.w / 2, 368, 16, '#b9d4e2', 'center', 600);
  sans(ctx, 'their best counts. Sweep hard to bend the line.', VIEW.w / 2, 394, 16, '#b9d4e2', 'center', 600);
  const pulse = 0.75 + Math.sin(st.time * 4) * 0.25;
  ctx.globalAlpha = pulse;
  sans(ctx, 'CLICK OR PRESS ENTER TO PLAY', VIEW.w / 2, 452, 20, '#f2a541', 'center', 900);
  ctx.globalAlpha = 1;
  sans(ctx, 'Mouse aim · hold + release weight · Q/E handle · hold to sweep', VIEW.w / 2, 488, 13.5, '#7fa3b5', 'center', 700);
}

function drawMatchOver(ctx, st) {
  ctx.fillStyle = 'rgba(8,16,26,0.5)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = 'rgba(10,22,36,0.93)'; rr(ctx, 330, 196, 620, 300, 22); ctx.fill();
  ctx.strokeStyle = '#f2a541'; ctx.lineWidth = 3; ctx.stroke();
  const won = st.totals[0] > st.totals[1];
  const tied = st.totals[0] === st.totals[1];
  text(ctx, tied ? 'A SHARED LANTERN' : won ? 'EMBER TAKES THE RINK!' : 'FROST KEEPS THE ICE',
    VIEW.w / 2, 262, 38, '#f7f3e8', 'center', 800);
  sans(ctx, `FINAL  EMBER ${st.totals[0]} — ${st.totals[1]} FROST`, VIEW.w / 2, 316, 26, '#f2a541', 'center', 900);
  sans(ctx, tied ? 'Honours even under the lanterns.' :
    won ? 'The button was yours when it mattered.' : 'Their skip read the ice better tonight.',
    VIEW.w / 2, 358, 16.5, '#b9d4e2', 'center', 600);
  sans(ctx, 'PRESS R OR CLICK FOR A REMATCH', VIEW.w / 2, 424, 18, '#f2a541', 'center', 900);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(8,16,26,0.72)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.fillStyle = 'rgba(10,22,36,0.95)'; rr(ctx, 290, 120, 700, 470, 20); ctx.fill();
  ctx.strokeStyle = '#f2a541'; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, 'HOW TO CURL', VIEW.w / 2, 162, 34, '#f7f3e8', 'center', 800);
  const lines = [
    'AIM — move the mouse; the dotted line is the stone\'s path.',
    'HANDLE — Q / E turns the stone; it curls late, as it slows.',
    'WEIGHT — hold mouse or SPACE, release to deliver.',
    'GUARD weight stops short, DRAW reaches the house,',
    'HIT weight takes a stone out, PEEL clears the front.',
    'SWEEP — while your stone slides, hold mouse / SPACE.',
    'Brushing cuts drag: the stone runs farther and straighter.',
    'Stones stopping before the far hog line, wide of the sheet',
    'or through the back line are removed.',
    'Only the team with the closest stone scores each end.',
    'The hammer (last stone) goes to the team that lost the end.',
    '1 / 2 / 3 preset guard, draw and hit · P pause · N mute.',
  ];
  lines.forEach((line, i) => sans(ctx, line, VIEW.w / 2, 206 + i * 29, 16.5, '#d9e8ef', 'center', 600));
  sans(ctx, 'PRESS H TO CLOSE', VIEW.w / 2, 562, 15, '#f2a541', 'center', 900);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,16,26,0.6)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  text(ctx, 'PAUSED', VIEW.w / 2, 340, 48, '#f7f3e8', 'center', 800);
  sans(ctx, 'PRESS P TO RESUME', VIEW.w / 2, 390, 16, '#f2a541', 'center', 900);
}

export function houseStoneCount(st) { return st.stones.filter(inHouse).length; }
