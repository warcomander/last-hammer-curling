// The rink itself: sheet, boards, stands, crowd, stones with handles,
// sweepers with brooms, brush trail, trajectory, ice spray and the cup.
// Everything is 3D geometry; the camera looks down the sheet from above.
import { SHEET, TEAMS, mulberry } from './config.js';
import { boxGeom, cylinderGeom, sphereGeom, quadGeom, place } from './gl-core.js';

const G = {};
function geom(key, make) { return G[key] || (G[key] = make()); }
const ICE_QUAD = () => geom('ice', () => quadGeom([1, 1, 1]));
const BOARD = () => geom('board', () => boxGeom([0.05, 0.16, 0.38]));
const BOARD_TOP = () => geom('boardTop', () => boxGeom([0.95, 0.70, 0.16]));
const STAND = () => geom('stand', () => boxGeom([0.07, 0.14, 0.30]));
const GRANITE = () => geom('granite', () => cylinderGeom([0.42, 0.46, 0.52], 28));
const DARK = () => geom('dark', () => boxGeom([0.10, 0.11, 0.14]));
const GOLD = () => geom('gold', () => cylinderGeom([0.95, 0.70, 0.16], 24));
const SKIN = () => geom('skin', () => sphereGeom([0.92, 0.72, 0.56]));
const WHITE = () => geom('white', () => boxGeom([0.95, 0.97, 1.0]));
const TRAIL = () => geom('trail', () => quadGeom([1.0, 0.62, 0.08]));
const TRAJ = () => geom('traj', () => quadGeom([1.0, 0.85, 0.25]));
const SHADOW = () => geom('shadow', () => cylinderGeom([0.35, 0.50, 0.68], 20));
const stoneTop = team => geom('stoneTop' + team,
  () => cylinderGeom(TEAMS[team].stone, 28));
const kitGeom = team => geom('kit' + team, () => cylinderGeom(TEAMS[team].kit, 14));
const kitBox = team => geom('kitBox' + team, () => boxGeom(TEAMS[team].kit));
const crowdGeom = c => geom('crowd' + c, () => sphereGeom(c, 6, 4));

const CROWD = (() => {
  const rng = mulberry(1234);
  const palette = [[0.45,0.22,0.25],[0.20,0.32,0.55],[0.55,0.48,0.30],
                   [0.62,0.65,0.70],[0.25,0.45,0.38],[0.42,0.32,0.50]];
  const people = [];
  for (let row = 0; row < 5; row++) {
    for (let i = 0; i < 64; i++) {
      const side = -1; // far stands only: foreground crowd blocks the sheet
      people.push({
        x: -24 + rng() * 50, y: 1.1 + row * 0.85,
        z: side * (6.4 + row * 1.05), c: palette[(rng() * palette.length) | 0],
        bob: rng() * Math.PI * 2,
      });
    }
  }
  return people;
})();

export function drawArena(r, time) {
  // the sheet: one huge quad, rings and lines painted by the ice shader
  r.draw(ICE_QUAD(), place(0, 0, 0, 62, 1, SHEET.halfWidth * 2 + 1.6),
         { ice: true });
  // apron + boards with a gold rail
  r.draw(geom('apron', () => quadGeom([0.04, 0.10, 0.24])),
         place(0, -0.06, 0, 90, 1, 34));
  for (const side of [-1, 1]) {
    const z = side * (SHEET.halfWidth + 0.85);
    r.draw(BOARD(), place(0, 0.42, z, 62, 0.85, 0.35));
    r.draw(BOARD_TOP(), place(0, 0.9, z, 62, 0.12, 0.45));
    // advertising panels in team colours along the boards
    for (let i = 0; i < 9; i++) {
      const col = i % 2 ? kitBox(0) : kitBox(1);
      r.draw(col, place(-24 + i * 6, 0.42, z - side * 0.2, 4.6, 0.62, 0.06));
    }
    // stepped stands
    for (let row = 0; row < 5; row++) {
      r.draw(STAND(), place(0, 0.55 + row * 0.85,
             side * (6.4 + row * 1.05), 62, 0.8, 1.1));
    }
  }
  // end wall behind the house
  r.draw(STAND(), place(21.5, 2.6, 0, 0.6, 5.2, 17));
  // crowd heads bobbing in the far stands
  for (const p of CROWD) {
    const bob = Math.sin(time * 2.2 + p.bob) * 0.05;
    r.draw(crowdGeom(p.c), place(p.x, p.y + bob, p.z, 0.30, 0.36, 0.30));
  }
  // hack footholds at the delivery end
  for (const dz of [-0.35, 0.35]) {
    r.draw(DARK(), place(SHEET.hackX, 0.09, dz, 0.7, 0.18, 0.3));
  }
}

export function drawStone(r, s, highlight) {
  const R = SHEET.stoneR * 1.28;
  r.draw(SHADOW(), place(s.x + 0.09, 0.012, s.z + 0.09, R * 2.25, 0.02, R * 2.25));
  // granite body, team-colour top plate, gooseneck handle
  r.draw(GRANITE(), place(s.x, 0.02, s.z, R * 2, 0.30, R * 2));
  r.draw(stoneTop(s.team), place(s.x, 0.30, s.z, R * 1.72, 0.10, R * 1.72),
         { glow: highlight ? 0.35 : 0.05 });
  const lean = s.moving ? Math.atan2(s.vz, s.vx) : 0;
  r.draw(DARK(), place(s.x - Math.cos(lean) * 0.10, 0.40,
         s.z - Math.sin(lean) * 0.10, 0.09, 0.16, 0.09));
  r.draw(DARK(), place(s.x, 0.52, s.z, 0.52, 0.09, 0.13, -lean));
  if (highlight) {
    // pulsing ring under the stone that matters
    const pulse = 1 + Math.sin(performance.now() / 180) * 0.08;
    r.draw(TRAJ(), place(s.x, 0.02, s.z, R * 2.9 * pulse, 1, R * 2.9 * pulse),
           { glow: 0.5 });
  }
}

export function drawTrail(r, s) {
  // the brush trail: a glowing amber ribbon where the sweepers worked,
  // plain frost where they did not — sweeping must be VISIBLE
  const pts = s.trail || [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const heat = Math.max(a.heat, b.heat);
    if (heat < 0.04) continue;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    const len = Math.hypot(b.x - a.x, b.z - a.z) + 0.05;
    const ang = Math.atan2(b.z - a.z, b.x - a.x);
    r.draw(TRAIL(), place(mx, 0.025, mz, len, 1, 0.40 * heat + 0.13, -ang),
           { glow: 0.55 * heat });
  }
}

export function drawSweeper(r, x, z, team, phase, facing) {
  // a curler in team kit, broom down on the ice, scrubbing
  const scrub = Math.sin(phase) * 0.16;
  const kit = kitGeom(team), kitB = kitBox(team);
  r.draw(SHADOW(), place(x + 0.1, 0.012, z + 0.1, 0.85, 0.02, 0.85));
  // legs in a lunge
  r.draw(DARK(), place(x - 0.16, 0.34, z - 0.13, 0.17, 0.72, 0.17, 0, 0.35));
  r.draw(DARK(), place(x + 0.20, 0.34, z + 0.13, 0.17, 0.72, 0.17, 0, -0.3));
  // torso leaning into the brush
  r.draw(kit, place(x, 0.68, z, 0.52, 0.78, 0.40, 0, -0.28));
  r.draw(WHITE(), place(x + 0.10, 1.18, z, 0.54, 0.14, 0.42, 0, -0.28));
  // head with team cap
  r.draw(SKIN(), place(x + 0.24, 1.52, z, 0.36, 0.4, 0.36));
  r.draw(kit, place(x + 0.24, 1.66, z, 0.40, 0.16, 0.40));
  // arms down to the broom handle
  r.draw(kitB, place(x + 0.38, 1.02, z - 0.16, 0.13, 0.62, 0.13, 0, -0.5));
  r.draw(kitB, place(x + 0.44, 0.94, z + 0.16, 0.13, 0.62, 0.13, 0, -0.62));
  // broom: shaft + wide brush head scrubbing across the line
  const bx = x + 0.78 + scrub, bz = z + facing * 0.1;
  r.draw(geom('shaft', () => cylinderGeom([0.55, 0.38, 0.18], 8)),
         place(x + 0.58 + scrub / 2, 0.55, bz, 0.07, 1.25, 0.07, 0, -0.72));
  r.draw(geom('brush', () => boxGeom([0.95, 0.62, 0.08])),
         place(bx, 0.07, bz, 0.22, 0.14, 0.78), { glow: 0.3 });
}

export function drawSkip(r, x, z, team, time) {
  // the skip stands in the house, broom planted where the shot must go
  drawSweeper(r, x, z, team, time * 0.7, 1);
}

export function drawTrajectory(r, pts) {
  for (let i = 0; i < pts.length; i += 2) {
    const p = pts[i];
    const fade = 1 - i / pts.length;
    r.draw(TRAJ(), place(p.x, 0.03, p.z, 0.34, 1, 0.16), { glow: 0.4 * fade });
  }
}

export function drawParticles(r, particles) {
  for (const p of particles) {
    r.draw(WHITE(), place(p.x, p.y, p.z, p.size, p.size, p.size),
           { glow: 0.35 });
  }
}

export function drawCup(r, x, z, time) {
  // the championship cup on its plinth, gold catching the light
  const spin = Math.sin(time * 0.8) * 0.15;
  r.draw(geom('plinth', () => boxGeom([0.10, 0.20, 0.42])),
         place(x, 0.35, z, 1.5, 0.7, 1.5));
  r.draw(GOLD(), place(x, 0.7, z, 0.55, 0.18, 0.55), { glow: 0.3 });
  r.draw(GOLD(), place(x, 0.88, z, 0.22, 0.5, 0.22, spin), { glow: 0.3 });
  r.draw(GOLD(), place(x, 1.38, z, 1.25, 0.85, 1.25, spin), { glow: 0.45 });
  r.draw(GOLD(), place(x, 2.2, z, 1.45, 0.14, 1.45, spin), { glow: 0.5 });
  for (const side of [-1, 1]) {
    r.draw(GOLD(), place(x, 1.85, z + side * 0.82, 0.14, 0.62, 0.14, spin, side * 0.5),
           { glow: 0.4 });
  }
}
