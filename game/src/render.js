// All drawing: the pebbled sheet seen from above, the house, granite
// stones with coloured handles, brush trails, the scoreboard with end
// and hammer, weight meter, and the title / end / match overlays.

import { ENDS_IN_MATCH, SHEET, STONE_R, TEAMS, VIEW, WEIGHT_MARKS } from './config.js';
import { clamp, distanceToButton, inHouse } from './physics.js';

const FONT = '"Avenir Next", "Segoe UI", system-ui, sans-serif';

// Deterministic speckles so the ice and granite look the same each frame.
function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let iceCanvas = null;
function buildIce() {
  iceCanvas = document.createElement('canvas');
  iceCanvas.width = VIEW.width;
  iceCanvas.height = VIEW.height;
  const g = iceCanvas.getContext('2d');
  const rnd = seeded(20261228);

  // Arena floor and boards.
  const floor = g.createLinearGradient(0, 0, 0, VIEW.height);
  floor.addColorStop(0, '#0d1b2e');
  floor.addColorStop(1, '#081222');
  g.fillStyle = floor;
  g.fillRect(0, 0, VIEW.width, VIEW.height);

  // The sheet: pale blue-white ice with a soft lengthwise sheen.
  const ice = g.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
  ice.addColorStop(0, '#dcebf5');
  ice.addColorStop(0.45, '#eef6fb');
  ice.addColorStop(1, '#d7e9f4');
  roundRect(g, SHEET.left - 14, SHEET.top - 14,
    SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 18);
  g.fillStyle = '#274b6b';
  g.fill();
  g.fillStyle = ice;
  g.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);

  // Pebble: thousands of tiny frozen droplets catching the light.
  for (let i = 0; i < 5200; i++) {
    const x = SHEET.left + rnd() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rnd() * (SHEET.bottom - SHEET.top);
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(150,185,210,0.35)';
    g.beginPath();
    g.arc(x, y, 0.6 + rnd() * 1.3, 0, Math.PI * 2);
    g.fill();
  }
  // Faint skate and slider scratches along the playing lanes.
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 46; i++) {
    const y = SHEET.top + 30 + rnd() * (SHEET.bottom - SHEET.top - 60);
    const x = SHEET.left + rnd() * 700;
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 120 + rnd() * 320, y + (rnd() - 0.5) * 14);
    g.stroke();
  }

  drawHouse(g);
  drawLines(g);

  // Club name painted on the ice, top-left corner of the sheet.
  g.fillStyle = 'rgba(22,50,79,0.55)';
  g.font = `800 17px ${FONT}`;
  g.textAlign = 'left';
  g.fillText('FROSTBUTTON CURLING CLUB', SHEET.left + 22, SHEET.top + 34);
  g.font = `600 12px ${FONT}`;
  g.fillStyle = 'rgba(22,50,79,0.45)';
  g.fillText('EST. ON THE LONG ICE · SHEET 1', SHEET.left + 22, SHEET.top + 54);
  return iceCanvas;
}

function drawHouse(g) {
  const { houseX: cx, houseY: cy, houseR: r } = SHEET;
  const rings = [
    [r, '#2e6fb7'],
    [r * (2 / 3), '#f4f8fb'],
    [r / 3, '#c1272d'],
    [20, '#f4f8fb'],
  ];
  for (const [radius, colour] of rings) {
    g.beginPath();
    g.arc(cx, cy, radius, 0, Math.PI * 2);
    g.fillStyle = colour;
    g.fill();
    g.strokeStyle = 'rgba(20,50,80,0.35)';
    g.lineWidth = 1.5;
    g.stroke();
  }
  // Button.
  g.beginPath();
  g.arc(cx, cy, 6, 0, Math.PI * 2);
  g.fillStyle = '#16324f';
  g.fill();
}

function drawLines(g) {
  g.strokeStyle = 'rgba(30,70,110,0.55)';
  g.lineWidth = 2;
  // Centre line.
  g.beginPath();
  g.moveTo(SHEET.left, SHEET.centreY);
  g.lineTo(SHEET.right, SHEET.centreY);
  g.stroke();
  // Hog line (red) and back line.
  g.strokeStyle = 'rgba(193,39,45,0.75)';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(SHEET.hogX, SHEET.top);
  g.lineTo(SHEET.hogX, SHEET.bottom);
  g.stroke();
  g.strokeStyle = 'rgba(30,70,110,0.6)';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(SHEET.backX, SHEET.top);
  g.lineTo(SHEET.backX, SHEET.bottom);
  g.stroke();
  // Tee line through the button.
  g.beginPath();
  g.moveTo(SHEET.houseX, SHEET.top);
  g.lineTo(SHEET.houseX, SHEET.bottom);
  g.stroke();
  // Hack: the foothold the stone is delivered from.
  g.fillStyle = '#16324f';
  roundRect(g, SHEET.hackX - 26, SHEET.centreY - 7, 34, 14, 4);
  g.fill();
  g.fillStyle = 'rgba(30,70,110,0.8)';
  g.font = `700 12px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('HOG LINE', SHEET.hogX, SHEET.top + 18);
  g.fillText('HACK', SHEET.hackX - 9, SHEET.centreY + 34);
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function drawStone(g, s, highlight) {
  const team = TEAMS[s.team];
  // Soft shadow.
  g.beginPath();
  g.ellipse(s.x + 4, s.y + 6, STONE_R * 0.98, STONE_R * 0.9, 0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(20,45,70,0.35)';
  g.fill();
  // Granite body.
  const body = g.createRadialGradient(
    s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R);
  body.addColorStop(0, '#aeb9c2');
  body.addColorStop(0.55, '#7d8a94');
  body.addColorStop(1, '#525e68');
  g.beginPath();
  g.arc(s.x, s.y, STONE_R, 0, Math.PI * 2);
  g.fillStyle = body;
  g.fill();
  g.strokeStyle = 'rgba(25,40,55,0.6)';
  g.lineWidth = 1.2;
  g.stroke();
  // Granite speckle, fixed per stone.
  const rnd = seeded(s.id * 7919);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const d = rnd() * (STONE_R - 4);
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(30,40,50,0.35)';
    g.beginPath();
    g.arc(s.x + Math.cos(a) * d, s.y + Math.sin(a) * d, 0.9, 0, Math.PI * 2);
    g.fill();
  }
  // Coloured band and handle, rotating with the stone's turn.
  g.beginPath();
  g.arc(s.x, s.y, STONE_R * 0.72, 0, Math.PI * 2);
  g.strokeStyle = team.handle;
  g.lineWidth = 4.5;
  g.stroke();
  g.save();
  g.translate(s.x, s.y);
  g.rotate(s.angle);
  const handleGrad = g.createLinearGradient(-11, 0, 11, 0);
  handleGrad.addColorStop(0, team.handleDark);
  handleGrad.addColorStop(0.5, team.handleLight);
  handleGrad.addColorStop(1, team.handleDark);
  roundRect(g, -11, -4.2, 22, 8.4, 4);
  g.fillStyle = handleGrad;
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.35)';
  g.lineWidth = 0.8;
  g.stroke();
  g.beginPath();
  g.arc(0, 0, 3.4, 0, Math.PI * 2);
  g.fillStyle = '#e8eef2';
  g.fill();
  g.restore();
  // Specular highlight.
  g.beginPath();
  g.ellipse(s.x - 7, s.y - 9, 6, 3.4, -0.6, 0, Math.PI * 2);
  g.fillStyle = 'rgba(255,255,255,0.55)';
  g.fill();
  if (highlight) {
    g.beginPath();
    g.arc(s.x, s.y, STONE_R + 5 + Math.sin(performance.now() / 180) * 1.6, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(255,215,90,0.95)';
    g.lineWidth = 2.6;
    g.stroke();
  }
}

function drawBrushTrail(g, trail) {
  // Glossy swept streaks: polished ice where the brush has passed.
  for (const seg of trail) {
    if (seg.alpha <= 0.01) continue;
    g.strokeStyle = `rgba(255,255,255,${0.5 * seg.alpha})`;
    g.lineWidth = seg.width;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(seg.x1, seg.y1);
    g.lineTo(seg.x2, seg.y2);
    g.stroke();
    g.strokeStyle = `rgba(170,210,235,${0.35 * seg.alpha})`;
    g.lineWidth = seg.width * 0.55;
    g.beginPath();
    g.moveTo(seg.x1, seg.y1 + 3);
    g.lineTo(seg.x2, seg.y2 + 3);
    g.stroke();
  }
}

function drawBrush(g, brush) {
  if (!brush.visible) return;
  const { x, y, angle } = brush;
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  // Handle shaft trailing behind the head.
  g.strokeStyle = '#8a5a2b';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(-6, 0);
  g.lineTo(-74, -26);
  g.stroke();
  // Brush head with bristles, scrubbing side to side.
  const scrub = Math.sin(performance.now() / 26) * 5;
  g.translate(0, scrub);
  roundRect(g, -10, -29, 21, 58, 7);
  g.fillStyle = '#c1272d';
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.4)';
  g.lineWidth = 1;
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  roundRect(g, -10, -6, 21, 12, 4);
  g.fill();
  g.strokeStyle = 'rgba(255,235,200,0.95)';
  g.lineWidth = 1.8;
  for (let i = -25; i <= 25; i += 5) {
    g.beginPath();
    g.moveTo(11, i);
    g.lineTo(21, i + (i % 10 === 0 ? 2 : -2));
    g.stroke();
  }
  g.restore();
}

function drawAim(g, game) {
  if (game.phase !== 'aim') return;
  const { aimAngle, spin, previewPath } = game;
  // Predicted line, curling as the stone will.
  if (previewPath && previewPath.length > 1) {
    g.strokeStyle = 'rgba(22,50,79,0.55)';
    g.lineWidth = 2.4;
    g.setLineDash([2, 9]);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(previewPath[0].x, previewPath[0].y);
    for (const p of previewPath) g.lineTo(p.x, p.y);
    g.stroke();
    g.setLineDash([]);
    const end = previewPath[previewPath.length - 1];
    g.beginPath();
    g.arc(end.x, end.y, STONE_R, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(193,39,45,0.8)';
    g.lineWidth = 2;
    g.stroke();
  }
  // Aim arrow from the hack.
  const ax = SHEET.hackX + Math.cos(aimAngle) * 120;
  const ay = SHEET.centreY + Math.sin(aimAngle) * 120;
  g.strokeStyle = '#c1272d';
  g.lineWidth = 3.4;
  g.beginPath();
  g.moveTo(SHEET.hackX + 22, SHEET.centreY);
  g.lineTo(ax, ay);
  g.stroke();
  // Curl indicator: a curved arrow showing the turn.
  const cx = SHEET.hackX + 58;
  const cy = SHEET.centreY - 64;
  g.strokeStyle = '#16324f';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(cx, cy, 17, spin > 0 ? -2.4 : 0.7, spin > 0 ? 0.7 : -2.4, spin < 0);
  g.stroke();
  g.fillStyle = '#16324f';
  g.font = `700 13px ${FONT}`;
  g.textAlign = 'center';
  g.fillText(spin > 0 ? 'CURL ↷' : 'CURL ↶', cx, cy + 36);
}

function drawHammerIcon(g, x, y, scale = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(-0.6);
  g.scale(scale, scale);
  g.fillStyle = '#8a5a2b';
  roundRect(g, -2.4, -2, 4.8, 20, 2);
  g.fill();
  g.fillStyle = '#d7dee5';
  roundRect(g, -10, -11, 20, 10, 3);
  g.fill();
  g.strokeStyle = 'rgba(20,40,60,0.5)';
  g.lineWidth = 1;
  g.stroke();
  g.restore();
}

function drawScoreboard(g, game) {
  // Top bar: teams, per-end scores, total, end and hammer.
  g.fillStyle = 'rgba(10,24,42,0.94)';
  roundRect(g, 40, 14, VIEW.width - 80, 76, 14);
  g.fill();
  g.strokeStyle = 'rgba(140,190,230,0.4)';
  g.lineWidth = 1.4;
  g.stroke();

  const colX = (i) => 470 + i * 62;
  g.textAlign = 'center';
  g.fillStyle = 'rgba(180,215,245,0.85)';
  g.font = `700 13px ${FONT}`;
  for (let i = 0; i < ENDS_IN_MATCH; i++) g.fillText(`END ${i + 1}`, colX(i), 38);
  g.fillText('TOTAL', colX(ENDS_IN_MATCH) + 14, 38);

  const rows = [
    { team: 'crimson', y: 62 },
    { team: 'gold', y: 86 },
  ];
  for (const { team, y } of rows) {
    const t = TEAMS[team];
    g.beginPath();
    g.arc(72, y - 5, 9, 0, Math.PI * 2);
    g.fillStyle = t.handle;
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.stroke();
    g.textAlign = 'left';
    g.fillStyle = '#f2f8fd';
    g.font = `800 19px ${FONT}`;
    g.fillText(t.name, 90, y + 2);
    g.font = `600 13px ${FONT}`;
    g.fillStyle = 'rgba(190,220,245,0.9)';
    g.fillText(team === 'crimson' ? '(you)' : '(CPU)', 196, y + 2);
    if (game.hammer === team) {
      drawHammerIcon(g, 258, y - 4, 0.95);
      g.fillStyle = '#ffd75a';
      g.font = `800 12px ${FONT}`;
      g.fillText('HAMMER', 276, y + 2);
    }
    g.textAlign = 'center';
    g.font = `700 18px ${FONT}`;
    for (let i = 0; i < ENDS_IN_MATCH; i++) {
      const v = game.endScores[i]?.[team];
      g.fillStyle = v === undefined ? 'rgba(160,195,225,0.45)' : '#f2f8fd';
      g.fillText(v === undefined ? '·' : String(v), colX(i), y + 2);
    }
    g.fillStyle = '#ffd75a';
    g.font = `900 22px ${FONT}`;
    g.fillText(String(game.totals[team]), colX(ENDS_IN_MATCH) + 14, y + 3);
  }

  // End indicator and stones remaining, right side.
  const rx = VIEW.width - 292;
  g.textAlign = 'left';
  g.fillStyle = '#f2f8fd';
  g.font = `900 21px ${FONT}`;
  g.fillText(game.extraEnd ? 'EXTRA END' : `END ${game.end} of ${ENDS_IN_MATCH}`, rx, 44);
  g.font = `700 13px ${FONT}`;
  g.fillStyle = 'rgba(190,220,245,0.95)';
  const turnTeam = game.phase === 'aim' || game.phase === 'slide' ? game.turn : null;
  g.fillText(
    turnTeam
      ? `${TEAMS[turnTeam].name} to throw · hammer: ${TEAMS[game.hammer].name}`
      : `Hammer: ${TEAMS[game.hammer].name}`,
    rx, 66);
  // Stones-left pips for both teams.
  for (const [team, y] of [['crimson', 80], ['gold', 80]]) {
    const left = game.stonesLeft[team];
    const baseX = team === 'crimson' ? rx : rx + 118;
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.arc(baseX + i * 13, y, 4.6, 0, Math.PI * 2);
      g.fillStyle = i < left ? TEAMS[team].handle : 'rgba(160,195,225,0.25)';
      g.fill();
    }
  }
}

function drawBottomBar(g, game) {
  g.fillStyle = 'rgba(10,24,42,0.94)';
  roundRect(g, 40, VIEW.height - 84, VIEW.width - 80, 68, 14);
  g.fill();
  g.strokeStyle = 'rgba(140,190,230,0.4)';
  g.lineWidth = 1.4;
  g.stroke();

  g.textAlign = 'left';
  g.fillStyle = '#eaf4fc';
  g.font = `700 17px ${FONT}`;
  g.fillText(game.instruction, 64, VIEW.height - 52);
  g.font = `500 13.5px ${FONT}`;
  g.fillStyle = 'rgba(180,215,245,0.9)';
  g.fillText(game.subInstruction, 64, VIEW.height - 28);

  // Weight meter with guard / draw / takeout landmarks.
  const mx = 800;
  const mw = 380;
  const my = VIEW.height - 62;
  g.fillStyle = 'rgba(255,255,255,0.14)';
  roundRect(g, mx, my, mw, 18, 9);
  g.fill();
  const power = game.phase === 'aim' ? game.power : game.lastPower;
  if (power > 0.005) {
    const grad = g.createLinearGradient(mx, 0, mx + mw, 0);
    grad.addColorStop(0, '#57b6e8');
    grad.addColorStop(0.55, '#ffd75a');
    grad.addColorStop(1, '#e4574f');
    g.fillStyle = grad;
    roundRect(g, mx, my, mw * clamp(power, 0, 1), 18, 9);
    g.fill();
  }
  g.textAlign = 'center';
  g.font = `700 11px ${FONT}`;
  for (const mark of WEIGHT_MARKS) {
    const x = mx + mw * mark.at;
    g.strokeStyle = 'rgba(255,255,255,0.75)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, my - 3);
    g.lineTo(x, my + 21);
    g.stroke();
    g.fillStyle = 'rgba(220,240,255,0.95)';
    g.fillText(mark.label, x, my + 38);
  }
  g.textAlign = 'left';
  g.fillStyle = '#eaf4fc';
  g.font = `800 13px ${FONT}`;
  g.fillText('WEIGHT', mx, my - 10);
}

function drawToast(g, game) {
  if (!game.toast || game.toastUntil < performance.now()) return;
  g.textAlign = 'center';
  g.font = `900 34px ${FONT}`;
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(10,24,42,0.85)';
  const y = SHEET.top + 52;
  g.strokeText(game.toast, VIEW.width / 2, y);
  g.fillStyle = '#ffd75a';
  g.fillText(game.toast, VIEW.width / 2, y);
}

function panel(g, x, y, w, h) {
  g.fillStyle = 'rgba(9,22,40,0.92)';
  roundRect(g, x, y, w, h, 20);
  g.fill();
  g.strokeStyle = 'rgba(140,190,230,0.55)';
  g.lineWidth = 1.6;
  g.stroke();
}

function drawTitle(g) {
  panel(g, 84, 196, 560, 352);
  g.textAlign = 'left';
  g.fillStyle = '#ffd75a';
  g.font = `900 46px ${FONT}`;
  g.fillText('FROSTBUTTON', 122, 262);
  g.fillStyle = '#f2f8fd';
  g.font = `900 34px ${FONT}`;
  g.fillText('Curling Club', 122, 304);
  g.font = `500 16.5px ${FONT}`;
  g.fillStyle = 'rgba(205,232,250,0.95)';
  const lines = [
    'Four ends against the gold skip. Eight stones each,',
    'hammer to the team that did not score, closest',
    'stone to the button counts.',
    'Mouse aims · A/D picks the curl · hold Space or',
    'the mouse to set the weight, release to deliver.',
    'While it slides, hold the mouse (or S) and scrub',
    'to sweep: farther, and straighter.',
  ];
  lines.forEach((line, i) => g.fillText(line, 122, 340 + i * 23));
  g.fillStyle = '#c1272d';
  roundRect(g, 122, 496, 220, 42, 12);
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = `800 18px ${FONT}`;
  g.textAlign = 'center';
  g.fillText('▶  PLAY — Enter', 232, 524);
}

function drawEndSummary(g, game) {
  const s = game.lastEndSummary;
  if (!s) return;
  panel(g, 390, 226, 500, 268);
  g.textAlign = 'center';
  g.fillStyle = '#ffd75a';
  g.font = `900 34px ${FONT}`;
  g.fillText(s.headline, VIEW.width / 2, 292);
  g.fillStyle = '#f2f8fd';
  g.font = `600 18px ${FONT}`;
  g.fillText(s.detail, VIEW.width / 2, 330);
  g.font = `900 40px ${FONT}`;
  g.fillStyle = TEAMS.crimson.handleLight;
  g.fillText(String(game.totals.crimson), VIEW.width / 2 - 90, 396);
  g.fillStyle = 'rgba(200,230,250,0.8)';
  g.font = `700 22px ${FONT}`;
  g.fillText('—', VIEW.width / 2, 392);
  g.fillStyle = TEAMS.gold.handleLight;
  g.font = `900 40px ${FONT}`;
  g.fillText(String(game.totals.gold), VIEW.width / 2 + 90, 396);
  g.font = `600 14px ${FONT}`;
  g.fillStyle = 'rgba(200,230,250,0.9)';
  g.fillText('CRIMSON (you)', VIEW.width / 2 - 90, 422);
  g.fillText('GOLD (CPU)', VIEW.width / 2 + 90, 422);
  g.fillStyle = '#ffffff';
  g.font = `800 16px ${FONT}`;
  g.fillText(game.phase === 'matchOver' ? 'Press R for a rematch' : 'Click or press Enter for the next end', VIEW.width / 2, 462);
}

function drawParticles(g, particles) {
  for (const p of particles) {
    g.globalAlpha = clamp(p.life, 0, 1) * 0.85;
    g.fillStyle = p.colour;
    g.beginPath();
    g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

/** Draw the whole frame from the game state. */
export function drawFrame(g, game) {
  if (!iceCanvas) buildIce();
  g.drawImage(iceCanvas, 0, 0);
  drawBrushTrail(g, game.trail);

  const countingIds = new Set((game.countingStones || []).map((s) => s.id));
  const sorted = [...game.stones].filter((s) => !s.removed)
    .sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(g, s, countingIds.has(s.id));

  // Shot stone marker: ring the current closest stone in the house.
  const inPlay = game.stones.filter((s) => !s.removed && inHouse(s));
  if (inPlay.length && game.phase !== 'title') {
    const shot = inPlay.reduce((best, s) =>
      distanceToButton(s) < distanceToButton(best) ? s : best);
    g.beginPath();
    g.arc(shot.x, shot.y, STONE_R + 3.5, 0, Math.PI * 2);
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 1.8;
    g.setLineDash([5, 5]);
    g.stroke();
    g.setLineDash([]);
  }

  drawAim(g, game);
  drawBrush(g, game.brush);
  drawParticles(g, game.particles);
  drawScoreboard(g, game);
  drawBottomBar(g, game);
  drawToast(g, game);
  if (game.phase === 'title') drawTitle(g);
  if (game.phase === 'endSummary' || game.phase === 'matchOver') {
    drawEndSummary(g, game);
  }
}
