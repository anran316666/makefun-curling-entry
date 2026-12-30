// Synthesised rink sounds — no audio files, everything is WebAudio:
// the rumble of a sliding stone, granite clacks, brush swishes and a
// small chime when an end is scored. Starts on the first user gesture.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.slideGain = null;
    this.sweepGain = null;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const noise = this.noiseBuffer();
    // Sliding rumble: looped noise through a low-pass filter.
    this.slideGain = this.loopedNoise(noise, 320, 'lowpass');
    // Brush swish: looped noise through a band-pass filter.
    this.sweepGain = this.loopedNoise(noise, 2400, 'bandpass');
  }

  noiseBuffer() {
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04; // brownish, like ice rumble
      data[i] = last * 3.2;
    }
    return buffer;
  }

  loopedNoise(buffer, frequency, type) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start();
    return gain;
  }

  /** level 0..1 for the delivered stone's slide. */
  setSlide(level) {
    if (!this.ctx || !this.slideGain) return;
    const t = this.ctx.currentTime;
    this.slideGain.gain.setTargetAtTime(this.muted ? 0 : level * 0.16, t, 0.08);
  }

  /** level 0..1 for sweeping. */
  setSweep(level) {
    if (!this.ctx || !this.sweepGain) return;
    const t = this.ctx.currentTime;
    this.sweepGain.gain.setTargetAtTime(this.muted ? 0 : level * 0.05, t, 0.05);
  }

  clack(impact) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1900 + Math.random() * 500, t);
    osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
    const gain = this.ctx.createGain();
    const vol = Math.min(0.5, 0.08 + impact / 260);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  release() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(300, t + 0.16);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  chime(good) {
    if (!this.ctx || this.muted) return;
    const notes = good ? [523.25, 659.25, 783.99] : [392, 329.63, 261.63];
    notes.forEach((freq, i) => {
      const t = this.ctx.currentTime + i * 0.13;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.setSlide(0);
      this.setSweep(0);
    }
    return this.muted;
  }
}
