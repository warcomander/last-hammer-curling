// The four shot calls a skip can make, and what each one is FOR.
// Draw and takeout must both be worth playing; guard and freeze are
// how an end becomes a plan instead of a lottery.
import { SHEET, WEIGHTS } from './config.js';
import { distToButton, inHouse } from './stone-physics.js';
import { inFreeGuardZone, shotStone } from './rules-and-scoring.js';

export const CALL_INFO = {
  draw:    { name: 'DRAW',    blurb: 'settle on the button, draw weight' },
  guard:   { name: 'GUARD',   blurb: 'shield the house, free-guard zone' },
  freeze:  { name: 'FREEZE',  blurb: 'stop dead against their stone' },
  takeout: { name: 'TAKEOUT', blurb: 'remove theirs, peel weight' },
};
// Where the skip puts the broom for each call, given the house as it lies.
export function broomTarget(call, stones, team) {
  const shot = shotStone(stones);
  const theirs = stones.filter(s => s.live && s.team !== team && inHouse(s))
    .sort((a, b) => distToButton(a) - distToButton(b));
  switch (call) {
    case 'guard': {
      const mine = stones.filter(s => s.live && s.team === team && inHouse(s));
      const cover = mine[0] || shot;
      return { x: SHEET.teeX - SHEET.houseR - 1.15, z: cover ? cover.z : 0 };
    }
    case 'freeze':
      if (theirs[0]) return { x: theirs[0].x - SHEET.stoneR * 2.05, z: theirs[0].z };
      return { x: SHEET.teeX - 0.8, z: 0 };
    case 'takeout':
      if (theirs[0]) return { x: theirs[0].x, z: theirs[0].z };
      return { x: SHEET.teeX, z: 0 };
    default: // draw: to the button, or bite the front of the house
      if (shot && shot.team !== team) return { x: SHEET.teeX, z: -shot.z * 0.4 };
      return { x: SHEET.teeX, z: 0 };
  }
}
export function weightFor(call, target, ice) {
  // speed that carries a stone from the hack to the broom on this ice,
  // from v^2 = 2 * friction * distance, trimmed per call
  const dist = Math.max(4, target.x - SHEET.hackX);
  const base = Math.sqrt(2 * ice.friction * dist);
  const trim = { guard: 1.0, draw: 1.0, freeze: 1.02, takeout: 1.38 }[call];
  return base * trim;
}
export function callAdvice(call, stones, team, stoneIndex, hammer) {
  const shot = shotStone(stones);
  const guards = stones.filter(s => s.team !== team && inFreeGuardZone(s));
  if (call === 'takeout' && stoneIndex < 5 && guards.length) {
    return 'Careful: their guard is protected by the free-guard zone until stone six.';
  }
  if (call === 'draw' && shot && shot.team !== team) {
    return 'They sit shot. Draw inside them, or sweep late to bend past the guard.';
  }
  if (call === 'guard' && shot && shot.team === team) {
    return 'You hold shot — guard it and make them come around.';
  }
  if (call === 'freeze') return 'Freeze weight: arrive dying, stop against their stone.';
  if (hammer === team && stoneIndex >= 14) {
    return 'Last stone, hammer in hand. This is the one the end was built for.';
  }
  return 'Mouse aims the broom. Q/E picks the turn. Sweep to bend the line home.';
}
export function defaultWeight(call) { return WEIGHTS[call].speed; }
