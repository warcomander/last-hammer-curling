// Camera director: the house is the hero. Aim wide, follow the stone,
// then push in on the rings for the last-stone drama. The cover framing
// puts the house at three quarters of the frame height.
import { mat4Perspective, mat4LookAt, mat4Mul } from './gl-core.js';

export class CameraDirector {
  constructor() {
    this.eye = [2, 17, 21];
    this.centre = [7, 0, 0];
    this.goalEye = [...this.eye];
    this.goalCentre = [...this.centre];
  }
  frame(name) {
    // named framings the screenshots and the match both use
    const frames = {
      cover:   { eye: [6.0, 11.5, 10.6], centre: [10.9, 0, 0] },
      house:   { eye: [6.2, 11.5, 11],     centre: [10.8, 0, 0] },
      aim:     { eye: [-14, 10, 14.5],     centre: [-5, 0, 0] },
      follow:  { eye: [0, 11, 15],       centre: [6, 0, 0] },
      menu:    { eye: [5.8, 11, 11],       centre: [10.8, 0.4, 0] },
      debrief: { eye: [6.2, 11, 10.8],     centre: [11.2, 0.4, 0] },
      takeout: { eye: [5.2, 9.5, 13.5],     centre: [10.2, 0, 0] },
    };
    const f = frames[name] || frames.house;
    this.goalEye = f.eye; this.goalCentre = f.centre;
  }
  followStone(stone) {
    if (!stone) return;
    const x = Math.max(-10, Math.min(11, stone.x - 4));
    this.goalEye = [x - 1, 10.5, 14.5];
    this.goalCentre = [x + 5.5, 0, stone.z * 0.35];
  }
  snap() { this.eye = [...this.goalEye]; this.centre = [...this.goalCentre]; }
  update(dt) {
    const k = Math.min(1, dt * 2.4);
    for (let i = 0; i < 3; i++) {
      this.eye[i] += (this.goalEye[i] - this.eye[i]) * k;
      this.centre[i] += (this.goalCentre[i] - this.centre[i]) * k;
    }
  }
  viewProj(aspect) {
    const proj = mat4Perspective(0.72, aspect, 0.1, 160);
    const view = mat4LookAt(this.eye, this.centre, [0, 1, 0]);
    return mat4Mul(proj, view);
  }
}
