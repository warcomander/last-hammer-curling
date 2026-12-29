// Granite sounds from oscillators and filtered noise: the clack of a
// takeout, brush hiss while sweeping, the low roar of a sliding stone.
export class GraniteAudio {
  constructor() { this.ctx = null; this.sweepGain = null; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buf;
      const src = this.ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = 2600; filter.Q.value = 0.7;
      this.sweepGain = this.ctx.createGain();
      this.sweepGain.gain.value = 0;
      src.connect(filter).connect(this.sweepGain).connect(this.ctx.destination);
      src.start();
    } catch (e) { this.ctx = null; }
  }
  setSweep(level) {
    if (!this.ctx || !this.sweepGain) return;
    this.sweepGain.gain.setTargetAtTime(level * 0.10, this.ctx.currentTime, 0.05);
  }
  clack(force) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1900 + force * 220, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.09);
    gain.gain.setValueAtTime(Math.min(0.5, 0.12 + force * 0.12), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + 0.18);
  }
  release() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t); src.stop(t + 1.7);
  }
  cheer(big) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < (big ? 5 : 3); i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = [523, 659, 784, 1046, 1318][i];
      gain.gain.setValueAtTime(0.0001, t + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.14, t + i * 0.11 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.5);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t + i * 0.11); osc.stop(t + i * 0.11 + 0.55);
    }
  }
}
