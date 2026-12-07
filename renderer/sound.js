// Web Audio API Procedural Mechanical Keyboard Sound Synthesizer
// Provides realistic acoustic switch feedback (Cherry MX Blue, Brown, Red, Laptop Chiclet)
// with zero external audio assets or downloads.

class KeyboardSoundSynth {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.enabled = false;
    this.profile = 'blue';
    this.volume = 0.4;
  }

  init() {
    if (this.ctx) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    this.ctx = new AudioContextClass();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 0.2s of white noise for the tactile acoustic bursts
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.2);
    this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  setProfile(p) {
    this.profile = p || 'blue';
  }

  setVolume(pct) {
    this.volume = Math.max(0, Math.min(1, Number(pct) / 100));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  playKeystroke(keyType = 'char') {
    if (!this.enabled) return;
    if (!this.ctx) this.init();
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const t = this.ctx.currentTime;
    let pitchMod = 1.0;
    let durMod = 1.0;

    if (keyType === 'space') {
      pitchMod = 0.76;
      durMod = 1.35;
    } else if (keyType === 'enter') {
      pitchMod = 0.82;
      durMod = 1.25;
    } else if (keyType === 'backspace') {
      pitchMod = 1.12;
      durMod = 0.88;
    }

    // Micro-jitter so no two keypresses sound identical
    pitchMod *= (0.95 + Math.random() * 0.1);

    switch (this.profile) {
      case 'brown':
        this._playTactile(t, pitchMod, durMod);
        break;
      case 'red':
        this._playLinear(t, pitchMod, durMod);
        break;
      case 'laptop':
        this._playChiclet(t, pitchMod, durMod);
        break;
      case 'blue':
      default:
        this._playClicky(t, pitchMod, durMod);
        break;
    }
  }

  // Cherry MX Blue: High-frequency click burst + body thud
  _playClicky(t, pitch, dur) {
    const clickNode = this.ctx.createBufferSource();
    clickNode.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3200 * pitch, t);
    filter.Q.setValueAtTime(9, t);

    const gain = this.ctx.createGain();
    const clickDur = 0.014 * dur;
    gain.gain.setValueAtTime(0.85, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + clickDur);

    clickNode.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    clickNode.start(t);
    clickNode.stop(t + clickDur);

    // Bottom-out thump
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.035 * dur);

    oscGain.gain.setValueAtTime(0.5, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.035 * dur);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.035 * dur);
  }

  // Cherry MX Brown: Softer tactile bump + warm resonance
  _playTactile(t, pitch, dur) {
    const clickNode = this.ctx.createBufferSource();
    clickNode.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1750 * pitch, t);
    filter.Q.setValueAtTime(4.5, t);

    const gain = this.ctx.createGain();
    const clickDur = 0.02 * dur;
    gain.gain.setValueAtTime(0.55, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + clickDur);

    clickNode.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    clickNode.start(t);
    clickNode.stop(t + clickDur);

    // Warm body thump
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(130 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.04 * dur);

    oscGain.gain.setValueAtTime(0.45, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.04 * dur);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.04 * dur);
  }

  // Cherry MX Red: Smooth linear bottom-out thud without high click
  _playLinear(t, pitch, dur) {
    const clickNode = this.ctx.createBufferSource();
    clickNode.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950 * pitch, t);

    const gain = this.ctx.createGain();
    const clickDur = 0.025 * dur;
    gain.gain.setValueAtTime(0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + clickDur);

    clickNode.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    clickNode.start(t);
    clickNode.stop(t + clickDur);

    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.04 * dur);

    oscGain.gain.setValueAtTime(0.6, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.04 * dur);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.04 * dur);
  }

  // Laptop Chiclet: Short-travel crisp high-damped micro-click
  _playChiclet(t, pitch, dur) {
    const clickNode = this.ctx.createBufferSource();
    clickNode.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2600 * pitch, t);

    const gain = this.ctx.createGain();
    const clickDur = 0.01 * dur;
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + clickDur);

    clickNode.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    clickNode.start(t);
    clickNode.stop(t + clickDur);

    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180 * pitch, t);
    osc.frequency.exponentialRampToValueAtTime(80, t + 0.018 * dur);

    oscGain.gain.setValueAtTime(0.35, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.018 * dur);

    osc.connect(oscGain);
    oscGain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.018 * dur);
  }
}

if (typeof window !== 'undefined') {
  window.keyboardSound = new KeyboardSoundSynth();
}
