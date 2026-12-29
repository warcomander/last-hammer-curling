// The rules that make an end a plan: hog line, free-guard zone,
// counting stones, hammer advantage and the blank-end decision.
import { SHEET } from './config.js';
import { distToButton, inHouse } from './stone-physics.js';

// A delivered stone that never crosses the hog line is pulled.
// One that sails through the house and past the back line is dead.
export function judgeDelivery(stone, touchedStone) {
  if (!stone.live) return 'out';
  if (stone.x < SHEET.hogX && !touchedStone) { stone.live = false; return 'hogged'; }
  if (stone.x - SHEET.stoneR > SHEET.backX && !inHouse(stone)) {
    stone.live = false; return 'through';
  }
  return 'live';
}
export function inFreeGuardZone(s) {
  // between hog line and house, outside the rings: protected early
  return s.live && s.x > SHEET.hogX && s.x < SHEET.teeX - SHEET.houseR
    && !inHouse(s);
}
// Before the sixth stone of the end, a takeout that removes an opposing
// free guard is illegal: the guard comes back, the shooter is pulled.
export function freeGuardViolation(removed, shooter, stoneIndexInEnd) {
  return stoneIndexInEnd < 5 && removed.length > 0
    && removed.every(s => inFreeGuardZone(s) || s.wasGuard)
    && shooter.team !== removed[0].team;
}
export function markGuards(stones) {
  for (const s of stones) s.wasGuard = inFreeGuardZone(s);
}
// Closest stone scores; every stone of that team inside the opponent's
// best counts. Returns {team, points, shot} — team -1 is a blank end.
export function scoreEnd(stones) {
  const counting = stones.filter(inHouse)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (counting.length === 0) return { team: -1, points: 0, shot: null };
  const winner = counting[0].team;
  let points = 0;
  for (const s of counting) {
    if (s.team !== winner) break;
    points++;
  }
  return { team: winner, points, shot: counting[0] };
}
export function shotStone(stones) {
  const counting = stones.filter(inHouse)
    .sort((a, b) => distToButton(a) - distToButton(b));
  return counting[0] || null;
}
// Hammer: the team that did not score throws last next end. A blank
// end keeps the hammer — sometimes blanking on purpose is the plan.
export function nextHammer(result, hammer) {
  if (result.team === -1) return hammer;
  return 1 - result.team;
}
export function endStory(result, hammer, end, ends) {
  if (result.team === -1) {
    return `Blank end — ${hammer === 0 ? 'you keep' : 'rival keeps'} the hammer.`;
  }
  const who = result.team === 0 ? 'You score' : 'Rival scores';
  const steal = result.team !== hammer ? ' A steal against the hammer!' : '';
  const last = end === ends ? ' That settles the match.' : '';
  return `${who} ${result.points}.${steal}${last}`;
}
export function countingStones(stones, team) {
  const result = scoreEnd(stones);
  if (result.team !== team) return 0;
  return result.points;
}
