// The rival skip: reads the house, picks a call, and throws with a
// human error cone. Three skips, three temperaments.
import { SHEET } from './config.js';
import { distToButton, inHouse } from './stone-physics.js';
import { inFreeGuardZone, scoreEnd, shotStone } from './rules-and-scoring.js';
import { broomTarget, weightFor } from './shot-calls.js';

export const SKIPS = [
  { name: 'Club Skip',   error: 0.34, aggression: 0.35,
    line: 'plays the percentages, rarely peels' },
  { name: 'Rink Skip',   error: 0.22, aggression: 0.6,
    line: 'guards a lead, hunts the steal' },
  { name: 'Hammer Skip', error: 0.13, aggression: 0.85,
    line: 'last-stone nerve, takeout artist' },
];
export function chooseCall(stones, team, stoneIndex, hammer, rng, skip) {
  const shot = shotStone(stones);
  const result = scoreEnd(stones);
  const myGuards = stones.filter(s => s.team === team && inFreeGuardZone(s));
  const theirShot = shot && shot.team !== team;
  const lastStones = stoneIndex >= 13;
  if (theirShot && stoneIndex >= 5 && rng() < 0.35 + skip.aggression * 0.55) {
    return 'takeout';
  }
  if (shot && shot.team === team && myGuards.length === 0 && !lastStones
      && rng() < 0.75) {
    return 'guard';
  }
  if (theirShot && distToButton(shot) < 0.9 && rng() < 0.4) return 'freeze';
  if (result.team === team && result.points >= 2 && stoneIndex >= 5
      && rng() < skip.aggression) {
    return 'takeout'; // clear the house, protect the count
  }
  if (hammer !== team && lastStones && theirShot) return 'takeout';
  return 'draw';
}
export function planThrow(stones, team, stoneIndex, hammer, ice, rng, skip) {
  const call = chooseCall(stones, team, stoneIndex, hammer, rng, skip);
  const target = broomTarget(call, stones, team);
  const curlDir = target.z >= 0 ? -1 : 1;
  const aimZ = target.z + (rng() - 0.5) * 2 * skip.error;
  const speed = weightFor(call, target, ice)
    * (1 + (rng() - 0.5) * skip.error * 0.16);
  return { call, target, aimZ, curlDir, speed,
           sweep: 0.55 + rng() * 0.45 };
}
export function skipTaunt(call, skip) {
  const lines = {
    draw: `${skip.name} calls the draw — broom on the button.`,
    guard: `${skip.name} guards. Come around that if you can.`,
    freeze: `${skip.name} freezes onto your stone.`,
    takeout: `${skip.name} calls the peel — granite is about to fly.`,
  };
  return lines[call];
}
export function houseThreat(stones, team) {
  // how much trouble the house is in, 0..1 — drives camera and music
  const result = scoreEnd(stones);
  if (result.team === -1) return 0.2;
  if (result.team === team) return 0.35 + result.points * 0.08;
  return 0.55 + result.points * 0.12;
}
export { SHEET, inHouse };
