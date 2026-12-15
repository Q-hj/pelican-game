// ============================================================
// 鹈鹕骑行 · Pelican Pedal — procedural WebAudio sound design
// No audio files: every sound is synthesized on the fly.
// ============================================================

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.windGain = null;
    this.windFilter = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(this.ctx.destination);

    // 2-second looping white noise buffer
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, rate * 2, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;

    this._buildWind();
  }

  _buildWind() {
    if (!this.ctx) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter).connect(gain).connect(this.master);
    src.start();

    this.windGain = gain;
    this.windFilter = filter;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, now, 0.03);
    }
    return this.muted;
  }

  toggle() {
    return this.setMuted(!this.muted);
  }

  updateWind(speed, active) {
    if (!this.windGain || !this.ctx) return;
    const target = active ? Math.min(0.055, 0.012 + speed * 0.0012) : 0.008;
    this.windGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
    if (this.windFilter) {
      this.windFilter.frequency.setTargetAtTime(
        active ? 420 + speed * 22 : 380,
        this.ctx.currentTime,
        0.5
      );
    }
  }

  // ----------------------------------------------------------
  // Synth helpers
  // ----------------------------------------------------------
  _tone({
    freq,
    to,
    dur = 0.15,
    type = 'sine',
    gain = 0.15,
    delay = 0,
    attack = 0.006,
  }) {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  _noise({
    dur = 0.3,
    gain = 0.2,
    type = 'lowpass',
    freq = 800,
    to,
    q = 0.8,
    delay = 0,
  }) {
    if (!this.ctx || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    if (to) filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    filter.Q.value = q;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  // ----------------------------------------------------------
  // Game sounds
  // ----------------------------------------------------------
  fish(combo = 0) {
    const base = 620 * Math.pow(2, Math.min(combo, 12) / 26);
    this._tone({ freq: base, to: base * 1.12, dur: 0.09, type: 'triangle', gain: 0.13 });
    this._tone({
      freq: base * 1.5,
      to: base * 1.7,
      dur: 0.1,
      type: 'sine',
      gain: 0.1,
      delay: 0.055,
    });
  }

  gold() {
    const notes = [660, 880, 1100, 1320];
    notes.forEach((f, i) => {
      this._tone({
        freq: f,
        to: f * 1.02,
        dur: 0.13,
        type: 'triangle',
        gain: 0.14,
        delay: i * 0.065,
      });
    });
    this._noise({ dur: 0.2, gain: 0.05, type: 'highpass', freq: 3000, delay: 0.05 });
  }

  jump() {
    this._tone({ freq: 300, to: 660, dur: 0.18, type: 'sine', gain: 0.1 });
    this._noise({ dur: 0.12, gain: 0.04, type: 'highpass', freq: 1200 });
  }

  land() {
    this._tone({ freq: 150, to: 70, dur: 0.13, type: 'sine', gain: 0.16 });
    this._noise({ dur: 0.08, gain: 0.05, type: 'lowpass', freq: 600 });
  }

  crash() {
    // squawk + thud + clatter
    this._tone({ freq: 820, to: 300, dur: 0.22, type: 'sawtooth', gain: 0.12 });
    this._tone({
      freq: 700,
      to: 240,
      dur: 0.3,
      type: 'square',
      gain: 0.07,
      delay: 0.04,
    });
    this._tone({ freq: 130, to: 45, dur: 0.4, type: 'sine', gain: 0.22, delay: 0.05 });
    this._noise({ dur: 0.45, gain: 0.24, type: 'lowpass', freq: 1400, to: 220 });
    this._noise({ dur: 0.18, gain: 0.09, type: 'highpass', freq: 2400, delay: 0.03 });
  }

  gameOver() {
    const notes = [523.25, 415.3, 329.63, 261.63];
    notes.forEach((f, i) => {
      this._tone({
        freq: f,
        to: f * 0.97,
        dur: 0.22,
        type: 'triangle',
        gain: 0.12,
        delay: 0.25 + i * 0.17,
      });
    });
  }

  start() {
    const notes = [392, 523.25, 659.25, 783.99];
    notes.forEach((f, i) => {
      this._tone({
        freq: f,
        to: f,
        dur: 0.12,
        type: 'triangle',
        gain: 0.11,
        delay: i * 0.07,
      });
    });
  }

  uiClick() {
    this._tone({ freq: 700, to: 620, dur: 0.05, type: 'square', gain: 0.05 });
  }
}
