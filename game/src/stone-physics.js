// Stone physics: slide, curl, friction, granite collisions.
// A stone curls toward its rotation late in the slide, when it slows —
// that late bend is the whole game, and sweeping fights it.
import { SHEET } from './config.js';

let nextId = 1;
export function makeStone(team, x, z) {
  return { id: nextId++, team, x, z, vx: 0, vz: 0, spin: 1,
           live: true, moving: false, swept: 0, trail: [] };
}
export function launch(stone, speed, aimZ, curlDir) {
  // aimZ is where the skip's broom sits at the house; the stone is
  // released on a line that curl will bend back toward the broom.
  const dx = SHEET.teeX - stone.x;
  stone.vx = speed;
  stone.vz = speed * ((aimZ - stone.z) / dx) - curlDir * (3.6 / speed);
  stone.spin = curlDir;
  stone.moving = true;
  stone.trail = [{ x: stone.x, z: stone.z, heat: 0 }];
}
export function speedOf(s) { return Math.hypot(s.vx, s.vz); }

// Advance every stone one fixed step. `sweep` is 0..1 brush pressure on
// the moving stone of `sweepTeam`: it melts a film under the runner, so
// friction drops (carry) and the curl is straightened (bend the line).
export function stepStones(stones, dt, ice, sweep, sweepTeam, events) {
  for (const s of stones) {
    if (!s.live || !s.moving) continue;
    const sp = speedOf(s);
    if (sp < 0.045) { s.vx = 0; s.vz = 0; s.moving = false; continue; }
    const swept = s.team === sweepTeam ? sweep : 0;
    s.swept = Math.max(s.swept * 0.92, swept);
    const friction = ice.friction * (1 - 0.30 * swept);
    // curl grows as the stone slows; sweeping cuts it hard
    const curlAccel = ice.curl * s.spin * Math.max(0, 1.15 - sp / 6)
      * (1 - 0.78 * swept);
    const ux = s.vx / sp, uz = s.vz / sp;
    // perpendicular to travel, toward the spin side
    s.vx += (-uz * curlAccel - ux * friction) * dt;
    s.vz += (ux * curlAccel - uz * friction) * dt;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    if (s.trail.length === 0 ||
        Math.hypot(s.x - s.trail[s.trail.length - 1].x,
                   s.z - s.trail[s.trail.length - 1].z) > 0.22) {
      s.trail.push({ x: s.x, z: s.z, heat: swept });
      if (s.trail.length > 220) s.trail.shift();
    }
    if (Math.abs(s.z) > SHEET.halfWidth + 0.4 || s.x > SHEET.backX + 2.6) {
      s.live = false; s.moving = false;
      events.push({ type: 'out', stone: s });
    }
  }
  collide(stones, events);
}

function collide(stones, events) {
  const minD = SHEET.stoneR * 2;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (!a.live || !b.live) continue;
      const dx = b.x - a.x, dz = b.z - a.z;
      const d2 = dx * dx + dz * dz;
      if (d2 >= minD * minD || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, nz = dz / d;
      const overlap = (minD - d) / 2;
      a.x -= nx * overlap; a.z -= nz * overlap;
      b.x += nx * overlap; b.z += nz * overlap;
      // equal-mass elastic hit along the normal, granite keeps 92%
      const van = a.vx * nx + a.vz * nz;
      const vbn = b.vx * nx + b.vz * nz;
      const impulse = (van - vbn) * 0.92;
      if (impulse <= 0) continue;
      a.vx -= impulse * nx; a.vz -= impulse * nz;
      b.vx += impulse * nx; b.vz += impulse * nz;
      a.moving = speedOf(a) > 0.045;
      b.moving = speedOf(b) > 0.045;
      events.push({ type: 'clack', a, b, force: impulse });
    }
  }
}
export function anyMoving(stones) {
  return stones.some(s => s.live && s.moving);
}
export function distToButton(s) {
  return Math.hypot(s.x - SHEET.teeX, s.z);
}
export function inHouse(s) {
  return s.live && distToButton(s) <= SHEET.houseR + SHEET.stoneR;
}
