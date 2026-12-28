// Procedural Web Audio API ambient sound engine for Soft-Tech Virtual 3D Office
// 100% original synthesized audio — zero external copyrighted MP3 dependencies!

class OfficeAudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.chatterGain = null;
    this.chatterStarted = false;
    this.muted = true; // Starts muted until user clicks Unmute (respects browser autoplay policy)
    this.lastClackAt = 0;
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.42;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (!muted) {
      const ctx = this.ensureContext();
      if (ctx) {
        this.startAmbientChatter();
        this.masterGain.gain.setTargetAtTime(0.42, ctx.currentTime, 0.08);
      }
    } else if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
    }
    return this.muted;
  }

  isMuted() {
    return this.muted;
  }

  // Soft filtered brown-noise room tone + subtle chatter swell
  startAmbientChatter() {
    if (this.chatterStarted || !this.ctx || !this.masterGain) return;
    this.chatterStarted = true;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 0.8;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.7;

    this.chatterGain = this.ctx.createGain();
    this.chatterGain.gain.value = 0.08;

    noise.connect(filter);
    filter.connect(this.chatterGain);
    this.chatterGain.connect(this.masterGain);
    noise.start();
  }

  // Crisp mechanical keyboard tap
  playKeyTap() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1400 + Math.random() * 700, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.028);
    gain.gain.setValueAtTime(0.035 + Math.random() * 0.02, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  // Realistic phenolic 8-ball pool collision clack (rate-limited for pleasant mix)
  playPoolClack(intensity = 0.7) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastClackAt < 45) return;
    this.lastClackAt = nowMs;

    const now = this.ctx.currentTime;
    const vol = Math.max(0.04, Math.min(0.28, intensity * 0.25));
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2200 + Math.random() * 350, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.045);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  // Pleasant chime when a task completes ("BUILD PASSED")
  playSuccessChime() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now + idx * 0.075);
      gain.gain.linearRampToValueAtTime(0.08, now + idx * 0.075 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.32);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.075);
      osc.stop(now + idx * 0.075 + 0.34);
    });
  }
}

export const officeAudio = new OfficeAudioManager();
