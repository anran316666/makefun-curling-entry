// The gold skip: a shot-caller that reads the house and simulates its
// options — draws, guards, freezes and takeouts — on cloned stones,
// then plays the best line it finds, with a human amount of error.

import { SHEET, STONE_R, otherTeam } from './config.js';
import {
  distanceToButton,
  inHouse,
  scoreEnd,
  simulateShot,
} from './physics.js';

/** How good a settled position is for `team`, roughly in points. */
export function evaluatePosition(stones, team) {
  const live = stones.filter((s) => !s.removed);
  const { team: scoringTeam, points } = scoreEnd(live);
  let value = 0;
  if (scoringTeam === team) value += points * 1.6;
  else if (scoringTeam) value -= points * 1.6;
  for (const s of live) {
    const d = distanceToButton(s);
    const mine = s.team === team;
    if (inHouse(s)) {
      // Shot stones and buried stones are worth keeping.
      value += (mine ? 1 : -1) * Math.max(0, 0.55 - d / (SHEET.houseR * 2.2));
    } else if (s.x > SHEET.hogX && s.x < SHEET.houseX - SHEET.houseR) {
      // A guard in front of the house protects what is behind it.
      const centred = 1 - Math.abs(s.y - SHEET.centreY) / 220;
      value += (mine ? 1 : -1) * 0.22 * Math.max(0, centred);
    }
  }
  return value;
}

function speedToReach(x) {
  // v = sqrt(2 * friction * distance), friction 52 from config.
  return Math.sqrt(2 * 52 * Math.max(60, x - SHEET.hackX));
}

function angleTo(x, y) {
  return Math.atan2(y - SHEET.centreY, x - SHEET.hackX);
}

/**
 * Pick the AI's shot. `stonesLeft` counts this throw; with the hammer
 * and the last stone the skip plays for the win, without it for a steal
 * or a blank. Returns { angle, speed, spin, call }.
 */
export function chooseAiShot(stones, team, stonesLeft, hasHammer) {
  const foe = otherTeam(team);
  const live = stones.filter((s) => !s.removed);
  const candidates = [];
  const add = (angle, speed, spin, call) =>
    candidates.push({ angle, speed, spin, call });

  // Draws: to the button and to either side of it, both turns. The
  // aim is offset against the curl, which bends a draw-weight stone
  // roughly 45 px by the time it reaches the house.
  for (const dy of [0, -64, 64, -110, 110]) {
    for (const spin of [-1, 1]) {
      add(angleTo(SHEET.houseX, SHEET.houseY + dy) - spin * 0.05,
        speedToReach(SHEET.houseX + 6), spin, 'Draw');
    }
  }
  // Guards: centre and corner, protecting the house.
  for (const dy of [0, -86, 86]) {
    for (const spin of [-1, 1]) {
      add(angleTo(SHEET.houseX - SHEET.houseR - 70, SHEET.houseY + dy) - spin * 0.034,
        speedToReach(SHEET.houseX - SHEET.houseR - 70), spin, 'Guard');
    }
  }
  // Takeouts and freezes on the opponent's best stones.
  const targets = live
    .filter((s) => s.team === foe && inHouse(s))
    .sort((a, b) => distanceToButton(a) - distanceToButton(b))
    .slice(0, 3);
  for (const t of targets) {
    for (const spin of [-1, 1]) {
      add(angleTo(t.x, t.y) - spin * 0.02, speedToReach(t.x) * 1.34, spin, 'Takeout');
      add(angleTo(t.x - STONE_R * 2, t.y) - spin * 0.045,
        speedToReach(t.x - STONE_R * 2) * 1.02, spin, 'Freeze');
    }
  }
  // A heavy peel to clear the front when protecting a lead late.
  if (stonesLeft <= 2 && hasHammer) {
    add(0, speedToReach(SHEET.houseX) * 1.45, 1, 'Peel');
  }

  let best = null;
  for (const c of candidates) {
    const { stones: settled } = simulateShot(live, team, c.angle, c.speed, c.spin);
    let value = evaluatePosition(settled, team);
    // Shot-calling taste: early stones build the end with guards and
    // draws; the hitting game belongs to the back half of the end.
    if (stonesLeft >= 6 && c.call === 'Takeout') value -= 0.55;
    if (stonesLeft >= 5 && c.call === 'Guard') value += 0.18;
    if (stonesLeft <= 2 && c.call === 'Takeout') value += 0.12;
    // Last stone with hammer: a blank keeps the hammer, so value it.
    if (stonesLeft === 1 && hasHammer) {
      const { team: scorer } = scoreEnd(settled);
      if (scorer === null) value += 0.35;
      if (scorer === foe) value -= 0.6;
    }
    if (!best || value > best.value) best = { ...c, value };
  }

  // Execution error: the skip is good, not perfect. Takeout weight is
  // the hardest to judge, so it carries the widest spread.
  const spread = best.call === 'Takeout' ? 0.016 : 0.01;
  best.angle += (Math.random() * 2 - 1) * spread;
  best.speed *= 1 + (Math.random() * 2 - 1) * 0.028;
  return best;
}
