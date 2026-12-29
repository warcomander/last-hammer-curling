// LAST HAMMER — one place for every number the title promises.
// 10 ends x 16 stones x 4 shot calls: these constants ARE that system.
export const SHEET = {
  halfWidth: 3.6,          // lateral half-width of the ice (z axis)
  hackX: -18,              // delivery point
  hogX: 6.2,               // hog line: stone must cross it to stay live
  teeX: 14,                // centre of the house (the button)
  backX: 17.1,             // back line: past it the stone is dead
  houseR: 2.6,             // outer ring radius (exaggerated for readability)
  ring12: 1.73, ring4: 0.87, buttonR: 0.24,
  stoneR: 0.34,
};
export const MATCH = {
  championshipEnds: 10, clubEnds: 4,
  stonesPerTeam: 8,        // 16 stones an end, hammer throws last
  calls: ['draw', 'guard', 'freeze', 'takeout'],
};
export const WEIGHTS = {
  // launch speed (m/s along +x) and the label the HUD shows for it
  guard:   { speed: 6.4,  label: 'GUARD WEIGHT' },
  draw:    { speed: 7.6,  label: 'DRAW WEIGHT' },
  freeze:  { speed: 7.9,  label: 'FREEZE WEIGHT' },
  takeout: { speed: 10.6, label: 'PEEL WEIGHT' },
};
export const ICE = {
  // friction decel per condition; keen ice carries, worn ice grabs
  keen:   { friction: 1.55, curl: 0.95, label: 'KEEN' },
  fresh:  { friction: 1.75, curl: 1.08, label: 'FRESH PEBBLE' },
  worn:   { friction: 2.05, curl: 1.30, label: 'WORN' },
  heavy:  { friction: 2.35, curl: 1.50, label: 'HEAVY' },
};
export const TEAMS = [
  { name: 'YOU',   stone: [0.78, 0.06, 0.16], kit: [0.78, 0.06, 0.16] },
  { name: 'RIVAL', stone: [0.08, 0.30, 0.72], kit: [0.08, 0.30, 0.72] },
];
export function iceForEnd(end, ends) {
  // pebble wears as the match goes on: late ends curl harder
  const t = ends <= 1 ? 0 : (end - 1) / (ends - 1);
  if (t < 0.3) return ICE.keen;
  if (t < 0.6) return ICE.fresh;
  if (t < 0.85) return ICE.worn;
  return ICE.heavy;
}
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
