type SoundType =
  | 'click'
  | 'start'
  | 'shoot'
  | 'hit'
  | 'explode'
  | 'bounce'
  | 'brick'
  | 'brickHard'
  | 'powerup'
  | 'eat'
  | 'goldEat'
  | 'jump'
  | 'spring'
  | 'coin'
  | 'levelUp'
  | 'hurt'
  | 'gameOver';

class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * 0.4);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    volume: number,
    delay = 0,
  ) {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, startFreq), now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(ctx: AudioContext, duration: number, volume: number, cutoffFreq = 900) {
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoffFreq, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  play(sound: SoundType, muted: boolean, pitchMultiplier = 1) {
    if (muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    switch (sound) {
      case 'click':
        this.tone(ctx, 'triangle', 520 * pitchMultiplier, 380, 0.05, 0.05);
        break;
      case 'start':
        this.tone(ctx, 'triangle', 330, 330, 0.08, 0.08, 0);
        this.tone(ctx, 'triangle', 440, 440, 0.08, 0.08, 0.07);
        this.tone(ctx, 'triangle', 660, 660, 0.16, 0.1, 0.14);
        break;
      case 'shoot':
        this.tone(ctx, 'square', 820 * pitchMultiplier, 260, 0.075, 0.035);
        break;
      case 'hit':
        this.tone(ctx, 'triangle', 280, 140, 0.07, 0.06);
        break;
      case 'explode':
        this.noise(ctx, 0.24, 0.11, 760);
        this.tone(ctx, 'sawtooth', 140, 48, 0.22, 0.07);
        break;
      case 'bounce':
        this.tone(ctx, 'triangle', 280 * pitchMultiplier, 360 * pitchMultiplier, 0.06, 0.07);
        break;
      case 'brick':
        this.tone(ctx, 'square', 460 * pitchMultiplier, 620 * pitchMultiplier, 0.065, 0.05);
        break;
      case 'brickHard':
        this.tone(ctx, 'triangle', 220 * pitchMultiplier, 180, 0.07, 0.08);
        break;
      case 'powerup':
        this.tone(ctx, 'sine', 440, 587, 0.08, 0.08, 0);
        this.tone(ctx, 'sine', 587, 784, 0.09, 0.08, 0.06);
        this.tone(ctx, 'sine', 784, 1046, 0.16, 0.09, 0.12);
        break;
      case 'eat':
        this.tone(ctx, 'triangle', 420 * pitchMultiplier, 680 * pitchMultiplier, 0.08, 0.075);
        break;
      case 'goldEat':
        this.tone(ctx, 'sine', 660, 880, 0.08, 0.08, 0);
        this.tone(ctx, 'sine', 880, 1320, 0.16, 0.09, 0.07);
        break;
      case 'jump':
        this.tone(ctx, 'sine', 240, 520, 0.1, 0.06);
        break;
      case 'spring':
        this.tone(ctx, 'triangle', 260, 760, 0.18, 0.09);
        this.tone(ctx, 'sine', 520, 1040, 0.16, 0.06, 0.05);
        break;
      case 'coin':
        this.tone(ctx, 'sine', 988, 1319, 0.11, 0.065);
        break;
      case 'levelUp':
        this.tone(ctx, 'triangle', 523, 523, 0.08, 0.08, 0);
        this.tone(ctx, 'triangle', 659, 659, 0.08, 0.08, 0.08);
        this.tone(ctx, 'triangle', 784, 784, 0.08, 0.08, 0.16);
        this.tone(ctx, 'triangle', 1046, 1046, 0.24, 0.1, 0.24);
        break;
      case 'hurt':
        this.noise(ctx, 0.16, 0.1, 520);
        this.tone(ctx, 'sawtooth', 190, 80, 0.18, 0.08);
        break;
      case 'gameOver':
        this.tone(ctx, 'triangle', 392, 370, 0.16, 0.08, 0);
        this.tone(ctx, 'triangle', 349, 311, 0.18, 0.08, 0.14);
        this.tone(ctx, 'triangle', 261, 196, 0.34, 0.09, 0.3);
        break;
    }
  }
}

export const arcadeSound = new ArcadeSoundEngine();
