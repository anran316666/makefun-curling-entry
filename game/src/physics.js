// Stone physics: sliding friction, curl that grows as the stone slows,
// sweeping that stretches the shot and straightens the line, and elastic
// stone-on-stone collisions. Pure functions over plain stone objects so
// the AI and the aim preview can simulate shots on clones.

import { SHEET, SHOT, STONE_R } from './config.js';

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    spin: 0, // -1..1, sign picks the curl direction
    angle: Math.random() * Math.PI * 2, // handle orientation
    moving: false,
    delivered: false, // the stone thrown this turn
    touched: false, // has made contact with another stone
    removed: false,
  };
}

export const cloneStones = (stones) => stones.map((s) => ({ ...s }));

export const speedOf = (s) => Math.hypot(s.vx, s.vy);

export const distanceToButton = (s) =>
  Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);

export const inHouse = (s) => distanceToButton(s) <= SHEET.houseR + STONE_R * 0.4;

/**
 * Advance every stone by dt seconds.
 * sweep = { power: 0..1 } applies to the delivered stone while it slides:
 * hard sweeping cuts friction (the stone runs farther) and kills curl
 * (the line straightens), exactly the trade-off a real sweeper makes.
 * Returns collision events [{ a, b, impact }] for sound and callouts.
 */
export function stepStones(stones, dt, sweep = { power: 0 }) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) {
      if (s.removed || !s.moving) continue;
      const speed = speedOf(s);
      if (speed <= 0) {
        s.moving = false;
        continue;
      }
      const swept = s.delivered ? sweep.power : 0;
      const friction = SHOT.friction * (1 - 0.38 * swept);
      // Curl: lateral acceleration from the rotation, stronger late in
      // the shot as the stone slows — the classic curling banana.
      const curl = s.spin * 9.5 * (140 / (speed + 70)) * (1 - 0.55 * swept);
      const ux = s.vx / speed;
      const uy = s.vy / speed;
      // Perpendicular to travel; spin sign chooses the side.
      s.vx += (-uy * curl - ux * friction) * h;
      s.vy += (ux * curl - uy * friction) * h;
      s.angle += s.spin * h * 1.6;
      if (speedOf(s) < 4 || (ux * s.vx + uy * s.vy) <= 0) {
        s.vx = 0;
        s.vy = 0;
        s.moving = false;
        continue;
      }
      s.x += s.vx * h;
      s.y += s.vy * h;
      // Out of play: past the back line, over a side line, or back
      // behind the hack. The stone is removed, as on real ice.
      if (
        s.x - STONE_R > SHEET.backX ||
        s.y - STONE_R < SHEET.top ||
        s.y + STONE_R > SHEET.bottom ||
        s.x + STONE_R < SHEET.left
      ) {
        s.removed = true;
        s.moving = false;
      }
    }
    // Collisions: equal masses, near-elastic, a little tangential loss.
    for (let i = 0; i < stones.length; i++) {
      for (let j = i + 1; j < stones.length; j++) {
        const a = stones[i];
        const b = stones[j];
        if (a.removed || b.removed) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = STONE_R * 2;
        if (dist === 0 || dist >= minDist) continue;
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (minDist - dist) / 2;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;
        const relNormal = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (relNormal <= 0) continue;
        const restitution = 0.94;
        const impulse = ((1 + restitution) / 2) * relNormal;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;
        // A whisper of spin transfer so hit stones roll off the line.
        b.spin = clamp(b.spin + (a.spin - b.spin) * 0.25, -1, 1);
        a.moving = speedOf(a) > 4;
        b.moving = speedOf(b) > 4;
        a.touched = true;
        b.touched = true;
        events.push({ a, b, impact: relNormal });
      }
    }
  }
  return events;
}

export const anyMoving = (stones) => stones.some((s) => s.moving && !s.removed);

/**
 * Simulate a full shot on a clone and return the settled stones plus the
 * thrown stone's path (for the aim preview). The live game is untouched.
 */
export function simulateShot(stones, team, angle, speed, spin, recordPath = false) {
  const sim = cloneStones(stones.filter((s) => !s.removed));
  for (const s of sim) {
    s.delivered = false;
    s.touched = false;
  }
  const thrown = makeStone(team, SHEET.hackX, SHEET.centreY);
  thrown.vx = Math.cos(angle) * speed;
  thrown.vy = Math.sin(angle) * speed;
  thrown.spin = spin;
  thrown.moving = true;
  thrown.delivered = true;
  sim.push(thrown);
  const path = recordPath ? [{ x: thrown.x, y: thrown.y }] : null;
  let guard = 0;
  while (anyMoving(sim) && guard++ < 60 * 30) {
    stepStones(sim, 1 / 60);
    if (path && guard % 4 === 0 && !thrown.removed) {
      path.push({ x: thrown.x, y: thrown.y });
    }
  }
  return { stones: sim, thrown, path };
}

/**
 * End scoring, by the book: the team with the stone closest to the
 * button scores one for each of its stones in the house that sits
 * closer than the opponent's best. A blank end scores nobody.
 */
export function scoreEnd(stones) {
  const live = stones.filter((s) => !s.removed && inHouse(s));
  if (live.length === 0) return { team: null, points: 0, counting: [] };
  const ranked = [...live].sort((a, b) => distanceToButton(a) - distanceToButton(b));
  const winner = ranked[0].team;
  const counting = [];
  for (const s of ranked) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
