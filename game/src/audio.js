// Procedural rink sound: granite clack, brush swish, slide rumble, score chime.
export const Sound = {
  ctx: null, muted: false, rumble: null,
  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    try { this.ctx = new AudioContext(); } catch { this.ctx = null; }
  },
  tone(freq, dur, gain, type) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur);
  },
  noise(dur, gain, freq) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime, len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(t);
  },
  clack(force) { this.noise(0.09, Math.min(0.5, 0.08 + force / 700), 2400); this.tone(1180, 0.07, 0.05, 'triangle'); },
  release() { this.noise(0.25, 0.12, 500); },
  sweep() { this.noise(0.16, 0.10, 1500); },
  chime(good) { [good ? 660 : 392, good ? 880 : 330, good ? 1174 : 262].forEach((f, i) =>
    setTimeout(() => this.tone(f, 0.35, 0.09, 'triangle'), i * 130)); },
  click() { this.tone(740, 0.05, 0.05, 'square'); },
};
