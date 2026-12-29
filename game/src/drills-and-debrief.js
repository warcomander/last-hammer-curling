// Star drills and the end-of-match debrief: what the plan was, what
// the ice did, and the grade the skip earns for it.
import { SHEET } from './config.js';
import { distToButton } from './stone-physics.js';

export const DRILLS = [
  { call: 'draw', name: 'Draw to the Button',
    setup: [], goal: 'Rest within the 4-foot ring' },
  { call: 'guard', name: 'Guard the Shot',
    setup: [{ team: 0, x: SHEET.teeX + 0.4, z: 0.3 }],
    goal: 'Guard in the free-guard zone, covering your shot stone' },
  { call: 'freeze', name: 'Freeze the Shot',
    setup: [{ team: 1, x: SHEET.teeX - 0.5, z: -0.2 }],
    goal: 'Stop touching their stone, inside the house' },
  { call: 'takeout', name: 'Peel the Shot',
    setup: [{ team: 1, x: SHEET.teeX, z: 0.2 },
            { team: 1, x: SHEET.teeX + 1.1, z: -0.9 }],
    goal: 'Remove their shot stone from the house' },
];
export function gradeDrill(drill, thrown, stones) {
  if (!thrown.live) return { stars: 0, note: 'Stone lost. Weight or line was never on.' };
  const d = distToButton(thrown);
  if (drill.call === 'draw') {
    if (d <= SHEET.buttonR + SHEET.stoneR) return { stars: 3, note: 'On the button. The skip bows.' };
    if (d <= SHEET.ring4) return { stars: 2, note: 'Inside the 4-foot. Counting.' };
    if (d <= SHEET.houseR) return { stars: 1, note: 'In the house, but beatable.' };
    return { stars: 0, note: 'Never threatened the rings.' };
  }
  if (drill.call === 'guard') {
    const inZone = thrown.x > SHEET.hogX && thrown.x < SHEET.teeX - SHEET.houseR;
    if (inZone && Math.abs(thrown.z - 0.3) < 0.55) return { stars: 3, note: 'Perfect centre guard.' };
    if (inZone) return { stars: 2, note: 'A guard, if a little wide.' };
    return { stars: 0, note: 'That is not a guard, that is a draw gone wrong.' };
  }
  if (drill.call === 'freeze') {
    const theirs = stones.find(s => s.team === 1 && s.live);
    if (theirs && Math.hypot(thrown.x - theirs.x, thrown.z - theirs.z) < 0.85) {
      return { stars: 3, note: 'Frozen solid. They cannot move it without moving you.' };
    }
    if (d <= SHEET.houseR) return { stars: 1, note: 'In the house, not frozen.' };
    return { stars: 0, note: 'No freeze. Arrive dying next time.' };
  }
  const theirsLeft = stones.filter(s => s.team === 1 && s.live
    && distToButton(s) <= SHEET.houseR).length;
  if (theirsLeft === 0) return { stars: 3, note: 'House cleared. Peel weight, perfect line.' };
  if (theirsLeft === 1) return { stars: 2, note: 'Shot stone gone, one counter remains.' };
  return { stars: 0, note: 'Their stones still count. Hit it harder, straighter.' };
}
export function debriefGrade(score, ends, stats) {
  const diff = score[0] - score[1];
  const sweepNote = stats.sweptStones > 0
    ? `Your sweepers bent ${stats.sweptStones} stones home.`
    : 'Your sweepers never got to bend a line.';
  const takeNote = stats.takeouts > 0
    ? ` ${stats.takeouts} takeouts landed.` : '';
  if (diff > 0) return { title: 'YOU TAKE THE CUP',
    body: `${score[0]}–${score[1]} over ${ends} ends. ${sweepNote}${takeNote}` };
  if (diff === 0) return { title: 'DEAD LEVEL',
    body: `${score[0]}–${score[1]}. One extra end would settle it. ${sweepNote}` };
  return { title: 'RIVAL TAKES THE CUP',
    body: `${score[1]}–${score[0]} to the rival skip. ${sweepNote}${takeNote} ` +
          'Blank an end to keep hammer next time.' };
}
export function endTableRows(endScores) {
  return endScores.map((e, i) => ({
    end: i + 1,
    you: e.team === 0 ? e.points : 0,
    rival: e.team === 1 ? e.points : 0,
    hammer: e.hammer,
  }));
}
