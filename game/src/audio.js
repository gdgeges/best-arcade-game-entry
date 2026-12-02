// audio.js — every sound in EMBERKEEP is synthesised with WebAudio at
// play time: short oscillator blips for bolts and UI, filtered noise
// for shattering ice, a low thud when a life is lost. No audio files,
// no network. The context is created lazily on the first user gesture
// so the page never trips the browser autoplay policy.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  _ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  _tone(freqFrom, freqTo, seconds, type, volume) {
    if (this.muted || !this._ensure()) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  _noise(seconds, volume, filterFreq) {
    if (this.muted || !this._ensure()) return;
    const t0 = this.ctx.currentTime;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * seconds));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(t0);
  }

  shoot() { this._tone(880, 320, 0.09, "square", 0.10); }
  hit() { this._tone(300, 190, 0.05, "triangle", 0.12); }
  shatter() { this._noise(0.16, 0.30, 1800); this._tone(1400, 500, 0.12, "sawtooth", 0.06); }
  hurt() { this._tone(160, 55, 0.35, "sawtooth", 0.30); }
  pickup() { this._tone(620, 1180, 0.14, "sine", 0.20); }
  waveClear() { this._tone(440, 880, 0.22, "triangle", 0.18); }
  gameOver() { this._tone(392, 98, 0.8, "triangle", 0.25); }
  start() { this._tone(520, 1040, 0.16, "triangle", 0.16); }
}
