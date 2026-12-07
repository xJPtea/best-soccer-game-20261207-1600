// Senja Cup — all sound is synthesised with WebAudio, so the game ships no
// audio files. Nothing here runs until the first key or mouse gesture, which
// is also what browsers require before audio may start.
export function createSoundBank() {
  const bank = {
    ctx: null,
    enabled: true,
    ensure() {
      if (this.ctx) return;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    },
    tone(freq, dur, type, vol, slideTo) {
      if (!this.ctx || !this.enabled) return;
      try {
        const t0 = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, t0);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
        gain.gain.setValueAtTime(vol || 0.12, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
      } catch { /* audio is garnish; never break the game */ }
    },
    noise(dur, vol, lowpass) {
      if (!this.ctx || !this.enabled) return;
      try {
        const t0 = this.ctx.currentTime;
        const len = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = lowpass || 1200;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol || 0.2, t0);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        src.connect(filter).connect(gain).connect(this.ctx.destination);
        src.start(t0);
      } catch { /* audio is garnish; never break the game */ }
    },
    kick(power) {
      this.tone(150 + power * 60, 0.09, 'triangle', 0.18, 70);
    },
    pass() {
      this.tone(420, 0.07, 'sine', 0.1, 300);
    },
    whistle(long) {
      this.tone(2350, long ? 0.7 : 0.22, 'square', 0.05);
      if (long) this.tone(2350, 0.5, 'square', 0.05);
    },
    goalCheer() {
      this.noise(1.6, 0.3, 900);
      this.tone(392, 0.5, 'sawtooth', 0.06, 523);
      this.tone(523, 0.5, 'sawtooth', 0.05, 659);
    },
    bounce() {
      this.tone(180, 0.05, 'sine', 0.06, 90);
    },
  };
  return bank;
}
