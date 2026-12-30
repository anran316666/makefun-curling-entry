// Frostbutton Curling Club — game flow and input.
// Four ends, eight stones a side, alternating throws, hammer to the
// team that did not score (a blank end keeps the hammer). You play
// crimson against the gold CPU skip; ties go to an extra end.

import {
  ENDS_IN_MATCH,
  SHEET,
  SHOT,
  STONES_PER_END,
  TEAMS,
  VIEW,
  otherTeam,
  speedForPower,
} from './config.js';
import {
  anyMoving,
  clamp,
  distanceToButton,
  inHouse,
  makeStone,
  scoreEnd,
  simulateShot,
  speedOf,
  stepStones,
} from './physics.js';
import { chooseAiShot } from './ai.js';
import { SoundBank } from './audio.js';
import { drawFrame } from './render.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const sound = new SoundBank();

const game = {
  phase: 'title', // title | aim | slide | aiThink | endSummary | matchOver
  stones: [],
  trail: [],
  particles: [],
  brush: { visible: false, x: 0, y: 0, angle: 0 },
  end: 1,
  extraEnd: false,
  hammer: 'crimson',
  turn: 'crimson',
  stonesLeft: { crimson: STONES_PER_END, gold: STONES_PER_END },
  endScores: [],
  totals: { crimson: 0, gold: 0 },
  aimAngle: 0,
  spin: 1,
  power: 0,
  charging: false,
  lastPower: 0,
  previewPath: null,
  sweepPower: 0,
  sweeping: false,
  deliveredStone: null,
  countingStones: [],
  lastEndSummary: null,
  toast: '',
  toastUntil: 0,
  instruction: 'Welcome to Frostbutton Curling Club',
  subInstruction: 'Four ends · eight stones each · closest to the button scores',
  aiTimer: 0,
  frozen: false, // screenshot scenes hold still
};

const mouse = { x: SHEET.houseX, y: SHEET.centreY, down: false, lastX: 0, lastY: 0 };
let keys = new Set();
let lastTime = performance.now();

function toast(text, ms = 2200) {
  game.toast = text;
  game.toastUntil = performance.now() + ms;
}

function startMatch() {
  game.end = 1;
  game.extraEnd = false;
  game.hammer = 'crimson';
  game.endScores = [];
  game.totals = { crimson: 0, gold: 0 };
  startEnd();
}

function startEnd() {
  game.stones = [];
  game.trail = [];
  game.particles = [];
  game.countingStones = [];
  game.stonesLeft = { crimson: STONES_PER_END, gold: STONES_PER_END };
  // The team without the hammer throws first.
  game.turn = otherTeam(game.hammer);
  beginTurn();
}

function beginTurn() {
  game.deliveredStone = null;
  game.sweepPower = 0;
  game.brush.visible = false;
  if (game.turn === 'crimson') {
    game.phase = 'aim';
    game.power = 0;
    game.charging = false;
    game.instruction = `End ${game.end} — your stone. Aim with the mouse, pick a curl with A / D.`;
    game.subInstruction =
      'Hold Space or the mouse button to set the weight, release to deliver. Arrow keys fine-aim.';
    updatePreview();
  } else {
    game.phase = 'aiThink';
    game.aiTimer = 0.9;
    game.instruction = 'The gold skip is reading the ice…';
    game.subInstruction = game.hammer === 'gold'
      ? 'Gold holds the hammer this end — last stone advantage.'
      : 'You hold the hammer this end.';
  }
}

function updatePreview() {
  // Preview at draw weight so the curl of the line is readable.
  const { path } = simulateShot(
    game.stones, 'crimson', game.aimAngle, speedForPower(0.45), game.spin, true);
  game.previewPath = path;
}

function deliver(team, angle, speed, spin, call = '') {
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = spin;
  stone.moving = true;
  stone.delivered = true;
  game.stones.push(stone);
  game.deliveredStone = stone;
  game.stonesLeft[team]--;
  game.phase = 'slide';
  game.lastPower = clamp((speed - SHOT.minSpeed) / (SHOT.maxSpeed - SHOT.minSpeed), 0, 1);
  game.instruction = team === 'crimson'
    ? 'Stone away! Sweep to stretch it and straighten the line.'
    : `Gold plays a ${call ? call.toLowerCase() : 'shot'}…`;
  game.subInstruction = team === 'crimson'
    ? 'Hold the mouse button (or S) and scrub side to side to sweep hard.'
    : 'Watch the line — your skip is calling the weight.';
  sound.release();
}

function finishShot() {
  const thrown = game.deliveredStone;
  sound.setSlide(0);
  sound.setSweep(0);
  game.brush.visible = false;
  // Hog-line rule: a delivered stone that stops short of the hog line
  // without touching anything is taken out of play.
  if (thrown && !thrown.removed && !thrown.touched &&
      thrown.x + 18 < SHEET.hogX) {
    thrown.removed = true;
    toast('Hogged! Short of the hog line');
  } else if (thrown && !thrown.removed && inHouse(thrown) &&
             distanceToButton(thrown) < 30) {
    toast('Right on the button!');
  }
  for (const s of game.stones) s.delivered = false;

  if (game.stonesLeft.crimson === 0 && game.stonesLeft.gold === 0) {
    settleEnd();
    return;
  }
  game.turn = otherTeam(game.turn);
  // If one side is out of stones the other throws the rest (cannot
  // happen with equal counts, but keeps the flow total).
  if (game.stonesLeft[game.turn] === 0) game.turn = otherTeam(game.turn);
  beginTurn();
}

function settleEnd() {
  const { team, points, counting } = scoreEnd(game.stones);
  game.countingStones = counting;
  const endScore = { crimson: 0, gold: 0 };
  if (team) {
    endScore[team] = points;
    game.totals[team] += points;
  }
  game.endScores[game.end - 1] = endScore;
  const label = game.extraEnd ? 'Extra end' : `End ${game.end}`;
  let headline;
  let detail;
  if (!team) {
    headline = `${label}: blank end`;
    detail = `No score. ${TEAMS[game.hammer].name} keeps the hammer.`;
  } else if (team === 'crimson') {
    headline = `${label}: you score ${points}!`;
    detail = game.hammer === 'crimson'
      ? 'Hammer converted. Gold takes the hammer next end.'
      : 'A steal against the hammer — beautifully played.';
  } else {
    headline = `${label}: gold scores ${points}`;
    detail = game.hammer === 'gold'
      ? 'The skip converts with the hammer. It comes to you next.'
      : 'Gold steals one against your hammer.';
  }
  // Hammer for the next end goes to the team that did not score.
  if (team) game.hammer = otherTeam(team);
  game.lastEndSummary = { headline, detail };
  sound.chime(team === 'crimson');

  const matchDone =
    (game.end >= ENDS_IN_MATCH && game.totals.crimson !== game.totals.gold) ||
    game.extraEnd;
  if (matchDone) {
    game.phase = 'matchOver';
    const youWon = game.totals.crimson > game.totals.gold;
    game.lastEndSummary = {
      headline: youWon ? '🏆 You win the match!' : 'Gold takes the match',
      detail: youWon
        ? 'The Frostbutton trophy is yours. Press R for a rematch.'
        : 'The skip edges it this time. Press R and run it back.',
    };
    game.instruction = 'Match over.';
    game.subInstruction = 'Press R to play again.';
  } else {
    game.phase = 'endSummary';
    game.instruction = headline;
    game.subInstruction = 'Click or press Enter for the next end.';
  }
}

function nextEnd() {
  if (game.end >= ENDS_IN_MATCH && game.totals.crimson === game.totals.gold) {
    game.extraEnd = true;
  } else {
    game.end++;
  }
  startEnd();
}

function spawnSweepParticles(x, y, power) {
  for (let i = 0; i < 3; i++) {
    game.particles.push({
      x: x + (Math.random() - 0.5) * 30,
      y: y + (Math.random() - 0.5) * 44,
      vx: -30 - Math.random() * 60,
      vy: (Math.random() - 0.5) * 70,
      r: 1 + Math.random() * 2.2,
      life: 0.5 + Math.random() * 0.5,
      colour: '#ffffff',
    });
  }
  if (game.particles.length > 260) {
    game.particles.splice(0, game.particles.length - 260);
  }
}

function updateSlide(dt) {
  const thrown = game.deliveredStone;
  // Sweeping: holding the mouse / S gives a base effort, scrubbing the
  // mouse side to side adds the rest. The AI sweeps its own stones a
  // little when they look light.
  let target = 0;
  if (thrown && thrown.team === 'crimson' && (mouse.down || keys.has('s'))) {
    target = 0.55 + game.scrubBoost;
  } else if (thrown && thrown.team === 'gold' && speedOf(thrown) < 130 &&
             thrown.x < SHEET.houseX - 60) {
    target = 0.45;
  }
  game.sweepPower += (clamp(target, 0, 1) - game.sweepPower) * Math.min(1, dt * 9);
  game.scrubBoost = Math.max(0, (game.scrubBoost || 0) - dt * 2.4);

  const events = stepStones(game.stones, dt, { power: game.sweepPower });
  for (const e of events) {
    sound.clack(e.impact);
    if (e.impact > 120) {
      const victim = e.a.delivered ? e.b : e.a;
      if (victim.team !== thrown?.team) toast('Takeout!', 1400);
    }
  }

  if (thrown && !thrown.removed && thrown.moving) {
    sound.setSlide(clamp(speedOf(thrown) / 420, 0, 1));
    sound.setSweep(game.sweepPower);
    // Brush rides just ahead of the stone; trail marks polished ice.
    const speed = speedOf(thrown) || 1;
    const ux = thrown.vx / speed;
    const uy = thrown.vy / speed;
    const bx = thrown.x + ux * 34;
    const by = thrown.y + uy * 34;
    if (game.sweepPower > 0.12) {
      game.brush.visible = true;
      game.brush.x = bx;
      game.brush.y = by;
      game.brush.angle = Math.atan2(uy, ux);
      const last = game.trail[game.trail.length - 1];
      if (!last || Math.hypot(bx - last.x2, by - last.y2) > 9) {
        game.trail.push({
          x1: last ? last.x2 : bx,
          y1: last ? last.y2 : by,
          x2: bx,
          y2: by,
          width: 30 + game.sweepPower * 22,
          alpha: 0.35 + game.sweepPower * 0.65,
        });
        if (game.trail.length > 420) game.trail.shift();
      }
      spawnSweepParticles(bx, by, game.sweepPower);
    } else {
      game.brush.visible = false;
    }
  }

  if (!anyMoving(game.stones)) finishShot();
}

function update(dt) {
  // Trail and particles fade whatever the phase.
  for (const seg of game.trail) seg.alpha -= dt * 0.028;
  game.trail = game.trail.filter((s) => s.alpha > 0.01);
  for (const p of game.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt * 1.6;
  }
  game.particles = game.particles.filter((p) => p.life > 0);

  if (game.phase === 'aim') {
    if (keys.has('arrowup')) game.aimAngle -= dt * 0.045;
    if (keys.has('arrowdown')) game.aimAngle += dt * 0.045;
    game.aimAngle = clamp(game.aimAngle, -SHOT.maxAimAngle, SHOT.maxAimAngle);
    if (game.charging) {
      game.power = clamp(game.power + dt / SHOT.chargeSeconds, 0, 1);
    }
    updatePreview();
  } else if (game.phase === 'slide') {
    updateSlide(dt);
  } else if (game.phase === 'aiThink') {
    game.aiTimer -= dt;
    if (game.aiTimer <= 0) {
      const shot = chooseAiShot(
        game.stones, 'gold', game.stonesLeft.gold, game.hammer === 'gold');
      deliver('gold', shot.angle, shot.speed, shot.spin, shot.call);
    }
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!game.frozen) update(dt);
  drawFrame(ctx, game);
  requestAnimationFrame(frame);
}

// ---- Input -----------------------------------------------------------

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
    y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = canvasPoint(event);
  const scrub = Math.abs(p.y - mouse.lastY) + Math.abs(p.x - mouse.lastX) * 0.3;
  if (game.phase === 'slide' && mouse.down) {
    game.scrubBoost = clamp((game.scrubBoost || 0) + scrub / 130, 0, 0.6);
  }
  mouse.x = p.x;
  mouse.y = p.y;
  mouse.lastX = p.x;
  mouse.lastY = p.y;
  if (game.phase === 'aim' && !game.charging) {
    game.aimAngle = clamp(
      Math.atan2(p.y - SHEET.centreY, Math.max(60, p.x - SHEET.hackX)),
      -SHOT.maxAimAngle, SHOT.maxAimAngle);
  }
});

canvas.addEventListener('pointerdown', (event) => {
  sound.ensureStarted();
  mouse.down = true;
  if (game.phase === 'title') {
    startMatch();
  } else if (game.phase === 'aim') {
    game.charging = true;
    game.power = 0;
  } else if (game.phase === 'endSummary') {
    nextEnd();
  }
  event.preventDefault();
});

window.addEventListener('pointerup', () => {
  const wasDown = mouse.down;
  mouse.down = false;
  if (wasDown && game.phase === 'aim' && game.charging) {
    game.charging = false;
    deliver('crimson', game.aimAngle, speedForPower(game.power), game.spin);
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown'].includes(key)) event.preventDefault();
  if (event.repeat) return;
  keys.add(key === ' ' ? 'space' : key);
  sound.ensureStarted();
  if (key === 'enter') {
    if (game.phase === 'title') startMatch();
    else if (game.phase === 'endSummary') nextEnd();
  } else if (key === 'r') {
    startMatch();
    toast('New match — good curling!');
  } else if (key === 'm') {
    toast(sound.toggleMute() ? 'Sound off' : 'Sound on', 1200);
  } else if ((key === 'a' || key === 'q') && game.phase === 'aim') {
    game.spin = -1;
    updatePreview();
  } else if ((key === 'd' || key === 'e') && game.phase === 'aim') {
    game.spin = 1;
    updatePreview();
  } else if (key === ' ' && game.phase === 'aim' && !game.charging) {
    game.charging = true;
    game.power = 0;
  }
});

window.addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key === ' ' ? 'space' : key);
  if (key === ' ' && game.phase === 'aim' && game.charging) {
    game.charging = false;
    deliver('crimson', game.aimAngle, speedForPower(game.power), game.spin);
  }
});

// ---- Screenshot scenes -------------------------------------------------
// ?shot=cover|aim|sweep|score sets up a real mid-game position and
// freezes it, so screenshots are honest renders of the game's own code.

function placeStone(team, x, y, angle = 0.4) {
  const s = makeStone(team, x, y);
  s.angle = angle;
  game.stones.push(s);
  return s;
}

function brushTrailTo(x, y, bend = 26) {
  game.trail = [];
  let px = SHEET.hackX + 40;
  let py = SHEET.centreY;
  for (let i = 1; i <= 26; i++) {
    const t = i / 26;
    const nx = SHEET.hackX + 40 + (x - SHEET.hackX - 40) * t;
    const ny = SHEET.centreY + (y - SHEET.centreY) * t +
      Math.sin(t * Math.PI) * bend;
    game.trail.push({
      x1: px, y1: py, x2: nx, y2: ny,
      width: 34 + t * 16, alpha: 0.45 + t * 0.55,
    });
    px = nx;
    py = ny;
  }
}

function setupShot(name) {
  game.frozen = true;
  if (name === 'cover') {
    game.end = 3;
    game.hammer = 'crimson';
    game.turn = 'crimson';
    game.endScores = [{ crimson: 3, gold: 0 }, { crimson: 0, gold: 2 }];
    game.totals = { crimson: 3, gold: 2 };
    game.endScores[2] = undefined;
    game.stonesLeft = { crimson: 3, gold: 4 };
    placeStone('gold', SHEET.houseX - 18, SHEET.houseY - 34, 0.9);
    placeStone('crimson', SHEET.houseX + 44, SHEET.houseY + 30, 2.2);
    placeStone('gold', SHEET.houseX + 92, SHEET.houseY - 58, 1.4);
    placeStone('crimson', SHEET.houseX - 96, SHEET.houseY + 74, 0.2);
    placeStone('gold', SHEET.houseX - 210, SHEET.houseY - 40, 2.8); // guard
    placeStone('crimson', SHEET.houseX - 150, SHEET.houseY + 118, 1.1);
    const sliding = placeStone('crimson', 668, SHEET.centreY + 30, 0.7);
    sliding.delivered = true;
    sliding.moving = true;
    sliding.vx = 190;
    sliding.vy = 8;
    game.deliveredStone = sliding;
    brushTrailTo(700, SHEET.centreY + 34, 30);
    game.brush = { visible: true, x: 704, y: SHEET.centreY + 34, angle: 0.03 };
    for (let i = 0; i < 42; i++) {
      game.particles.push({
        x: 690 + Math.random() * 36, y: SHEET.centreY + 8 + Math.random() * 52,
        vx: 0, vy: 0, r: 1 + Math.random() * 2.4,
        life: 0.4 + Math.random() * 0.6, colour: '#ffffff',
      });
    }
    game.phase = 'slide';
    game.lastPower = 0.46;
    game.instruction = 'Stone away! Sweep to stretch it and straighten the line.';
    game.subInstruction = 'Hold the mouse button (or S) and scrub side to side to sweep hard.';
    toast('Sweep! Sweep!', 60_000);
  } else if (name === 'aim') {
    game.end = 1;
    game.hammer = 'crimson';
    game.turn = 'crimson';
    game.totals = { crimson: 0, gold: 0 };
    game.stonesLeft = { crimson: 6, gold: 6 };
    placeStone('gold', SHEET.houseX - 205, SHEET.houseY - 86, 1.9);
    placeStone('crimson', SHEET.houseX + 58, SHEET.houseY + 52, 0.5);
    placeStone('gold', SHEET.houseX - 40, SHEET.houseY - 108, 2.6);
    placeStone('crimson', SHEET.houseX - 128, SHEET.houseY + 96, 1.2);
    game.phase = 'aim';
    game.aimAngle = -0.05;
    game.spin = 1;
    game.power = 0.46;
    game.charging = true;
    game.instruction = 'End 1 — your stone. Aim with the mouse, pick a curl with A / D.';
    game.subInstruction = 'Holding for draw weight… release to deliver. The dotted line shows the curl.';
    updatePreview();
  } else if (name === 'sweep') {
    game.end = 2;
    game.hammer = 'gold';
    game.turn = 'gold';
    game.endScores = [{ crimson: 2, gold: 0 }];
    game.totals = { crimson: 2, gold: 0 };
    game.stonesLeft = { crimson: 5, gold: 5 };
    placeStone('crimson', SHEET.houseX - 26, SHEET.houseY + 22, 0.8);
    placeStone('gold', SHEET.houseX + 70, SHEET.houseY - 44, 2.1);
    placeStone('crimson', SHEET.houseX - 112, SHEET.houseY - 88, 1.6);
    placeStone('gold', SHEET.houseX - 196, SHEET.houseY + 34, 0.3);
    const sliding = placeStone('gold', 812, SHEET.centreY - 52, 2.9);
    sliding.delivered = true;
    sliding.moving = true;
    sliding.vx = 150;
    sliding.vy = -6;
    game.deliveredStone = sliding;
    brushTrailTo(848, SHEET.centreY - 56, -34);
    game.brush = { visible: true, x: 850, y: SHEET.centreY - 56, angle: -0.04 };
    for (let i = 0; i < 36; i++) {
      game.particles.push({
        x: 836 + Math.random() * 34, y: SHEET.centreY - 82 + Math.random() * 52,
        vx: 0, vy: 0, r: 1 + Math.random() * 2.4,
        life: 0.4 + Math.random() * 0.6, colour: '#ffffff',
      });
    }
    game.phase = 'slide';
    game.lastPower = 0.44;
    game.instruction = 'Gold plays a draw…';
    game.subInstruction = 'Their sweepers are on it — this one is coming to the button.';
    toast('Hurry hard!', 60_000);
  } else if (name === 'score') {
    game.end = 3;
    game.hammer = 'gold';
    game.turn = 'gold';
    game.endScores = [
      { crimson: 2, gold: 0 },
      { crimson: 0, gold: 1 },
      { crimson: 2, gold: 0 },
    ];
    game.totals = { crimson: 4, gold: 1 };
    game.stonesLeft = { crimson: 0, gold: 0 };
    const c1 = placeStone('crimson', SHEET.houseX - 14, SHEET.houseY - 20, 0.6);
    const c2 = placeStone('crimson', SHEET.houseX + 52, SHEET.houseY + 40, 2.4);
    placeStone('gold', SHEET.houseX + 104, SHEET.houseY - 66, 1.3);
    placeStone('gold', SHEET.houseX - 120, SHEET.houseY + 88, 0.1);
    placeStone('crimson', SHEET.houseX - 208, SHEET.houseY - 30, 2.9);
    game.countingStones = [c1, c2];
    game.phase = 'endSummary';
    game.lastEndSummary = {
      headline: 'End 3: you score 2!',
      detail: 'A steal against the hammer — beautifully played.',
    };
    game.instruction = 'End 3: you score 2!';
    game.subInstruction = 'Click or press Enter for the next end.';
    game.lastPower = 0.45;
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  setupShot(shot);
} else {
  // A few stones on the ice behind the title, so the rink feels alive.
  placeStone('crimson', SHEET.houseX - 30, SHEET.houseY - 44, 0.8);
  placeStone('gold', SHEET.houseX + 66, SHEET.houseY + 38, 2.2);
  placeStone('gold', SHEET.houseX - 196, SHEET.houseY + 20, 1.5);
  placeStone('crimson', SHEET.houseX - 128, SHEET.houseY + 104, 0.2);
  brushTrailTo(SHEET.houseX - 60, SHEET.houseY - 48, 22);
}
drawFrame(ctx, game);
requestAnimationFrame(frame);
