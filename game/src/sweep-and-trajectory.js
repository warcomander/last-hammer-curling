// Sweeping as a skill: scrubbing the mouse (or holding S) works the
// brushes. Pressure builds, fatigues, and visibly bends the line.
// The trajectory read shows where the stone dies if nobody sweeps.
import { SHEET } from './config.js';
import { makeStone, launch, stepStones, anyMoving } from './stone-physics.js';

export class SweepControl {
  constructor() {
    this.pressure = 0;      // 0..1 brush pressure right now
    this.fatigue = 0;       // sweepers tire over a long slide
    this.lastMouseX = null;
    this.scrubEnergy = 0;
    this.holding = false;
  }
  reset() { this.pressure = 0; this.fatigue = 0; this.scrubEnergy = 0; }
  mouseMoved(x) {
    if (this.lastMouseX !== null) {
      this.scrubEnergy = Math.min(1.4,
        this.scrubEnergy + Math.abs(x - this.lastMouseX) / 90);
    }
    this.lastMouseX = x;
  }
  update(dt, stoneMoving) {
    this.scrubEnergy = Math.max(0, this.scrubEnergy - dt * 2.6);
    const want = stoneMoving
      ? Math.min(1, this.scrubEnergy + (this.holding ? 0.72 : 0))
      : 0;
    this.pressure += (want - this.pressure) * Math.min(1, dt * 9);
    if (this.pressure > 0.55) {
      this.fatigue = Math.min(0.45, this.fatigue + dt * 0.055);
    } else {
      this.fatigue = Math.max(0, this.fatigue - dt * 0.12);
    }
    return this.effective();
  }
  effective() { return this.pressure * (1 - this.fatigue); }
  label() {
    const p = this.effective();
    if (p > 0.75) return 'HARD! LINE BENDING';
    if (p > 0.4) return 'SWEEPING — CARRYING';
    if (p > 0.12) return 'BRUSHES DOWN';
    return 'SCRUB MOUSE / HOLD S TO SWEEP';
  }
}
// Simulate the delivery on a ghost sheet: the dotted line the skip
// reads before calling weight. No sweep, honest curl.
export function predictPath(speed, aimZ, curlDir, ice, stones) {
  const ghost = makeStone(0, SHEET.hackX, 0);
  launch(ghost, speed, aimZ, curlDir);
  const field = [ghost, ...stones.filter(s => s.live).map(s => ({ ...s, trail: [] }))];
  const pts = [];
  const events = [];
  for (let i = 0; i < 900 && anyMoving(field); i++) {
    stepStones(field, 1 / 60, ice, 0, -1, events);
    if (i % 7 === 0) pts.push({ x: ghost.x, z: ghost.z });
    if (!ghost.live) break;
  }
  return { pts, restX: ghost.x, restZ: ghost.z, live: ghost.live };
}
export function weightVerdict(restX, call, targetX) {
  const err = restX - targetX;
  if (call === 'takeout') return err > -2 ? 'PEEL WEIGHT — granite will fly' : 'LIGHT — may only tap it';
  if (Math.abs(err) < 0.55) return 'WEIGHT IS ON — sweep decides it';
  if (err < 0) return 'LIGHT — sweepers must carry it home';
  return 'HEAVY — through the house if nobody checks it';
}
