/**
 * Lightweight Web Audio synthesizer for gentle sound effects:
 * - Soft celesta/harp chime when tapping a flower or triggering a bloom wave
 * - Subtle paper whisper when opening the digital love letter
 * - Optional gentle nocturnal chord pad when no custom audio file is attached
 *
 * Strictly zero external audio URLs; only initializes AudioContext after user interaction.
 */

const PENTATONIC_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];

class GardenAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enabled = true;
  private volume = 0.55;
  private noteIndex = 0;
  private padOscs: OscillatorNode[] = [];
  private padGain: GainNode | null = null;
  private waveTimers: number[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.masterGain.connect(this.ctx.destination);
    }
    const state = this.ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(enabled ? this.volume : 0, this.ctx.currentTime, 0.08);
    }
    if (!enabled) {
      this.clearWaveTimers();
      this.stopAmbientPad();
    }
  }

  private clearWaveTimers(): void {
    for (const id of this.waveTimers) {
      window.clearTimeout(id);
    }
    this.waveTimers.length = 0;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && this.enabled) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public playBloomChime(pitchShift = 1): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const baseFreq = PENTATONIC_FREQS[this.noteIndex % PENTATONIC_FREQS.length] * pitchShift;
    this.noteIndex++;

    // Main bell-like sine tone
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.11, now + 0.018);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.5);

    // Subtle fifth harmonic shimmer
    const over = ctx.createOscillator();
    const overEnv = ctx.createGain();
    over.type = 'triangle';
    over.frequency.setValueAtTime(baseFreq * 1.5, now);

    overEnv.gain.setValueAtTime(0.0001, now);
    overEnv.gain.linearRampToValueAtTime(0.025, now + 0.025);
    overEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);

    over.connect(overEnv);
    overEnv.connect(this.masterGain);
    over.start(now);
    over.stop(now + 0.75);
  }

  public playBloomWave(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.clearWaveTimers();
    const chord = [1, 1.125, 1.25, 1.5, 1.875];
    chord.forEach((ratio, idx) => {
      const id = window.setTimeout(() => {
        if (this.enabled) {
          this.playBloomChime(ratio * 0.85);
        }
      }, idx * 95);
      this.waveTimers.push(id);
    });
  }

  public playEnvelopeOpen(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    // Soft filtered noise sweep simulating paper unfolding
    const bufferSize = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.38);
    filter.Q.value = 1.4;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.075, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);

    noise.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);
    noise.start(now);

    // Warm reveal note
    window.setTimeout(() => this.playBloomChime(0.75), 140);
    window.setTimeout(() => this.playBloomChime(1.0), 320);
  }

  public startAmbientPad(): void {
    if (!this.enabled || this.padOscs.length > 0) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    padGain.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 1.8);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 420;

    padGain.connect(lowpass);
    lowpass.connect(this.masterGain);

    // Warm Fmaj7 / Cmaj9 nocturnal harmony
    const freqs = [174.61, 220.0, 261.63, 329.63];
    this.padOscs = freqs.map((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = (i - 1.5) * 4;
      osc.connect(padGain);
      osc.start();
      return osc;
    });
    this.padGain = padGain;
  }

  public stopAmbientPad(): void {
    if (!this.ctx || !this.padGain || this.padOscs.length === 0) return;
    const now = this.ctx.currentTime;
    const gain = this.padGain;
    const oscs = this.padOscs;
    this.padOscs = [];
    this.padGain = null;

    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    window.setTimeout(() => {
      oscs.forEach((o) => {
        try {
          o.stop();
          o.disconnect();
        } catch {
          // Already stopped
        }
      });
      try {
        gain.disconnect();
      } catch {
        // Ignore
      }
    }, 900);
  }
}

export const gardenAudio = new GardenAudioEngine();
