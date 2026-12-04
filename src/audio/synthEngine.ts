class SynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private isPlaying = false;
  private muted = false;
  private volume = 0.65;
  private bpm = 128;
  private synthKey = 0;

  private stepIndex = 0;
  private nextNoteTime = 0;
  private timerId: number | null = null;
  private lastBeatTime = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 0.5;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public unlock(): void {
    this.ensureContext();
  }

  public startMusic(bpm: number, synthKey: number, startOffsetSeconds = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.stopMusic();
    this.bpm = bpm;
    this.synthKey = synthKey;
    this.isPlaying = true;

    const sixteenthDur = 60 / bpm / 4;
    const totalStepsOffset = Math.max(0, Math.floor(startOffsetSeconds / sixteenthDur));
    this.stepIndex = totalStepsOffset;
    this.nextNoteTime = ctx.currentTime + 0.04;
    this.lastBeatTime = ctx.currentTime;

    this.timerId = window.setInterval(() => {
      this.scheduler();
    }, 25);
  }

  public stopMusic(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public getBeatPulse(): number {
    if (!this.isPlaying || !this.ctx) return 0;
    const beatDur = 60 / this.bpm;
    const elapsed = Math.max(0, this.ctx.currentTime - this.lastBeatTime);
    const phase = (elapsed % beatDur) / beatDur;
    return Math.max(0, 1 - phase * 2.4);
  }

  private scheduler(): void {
    if (!this.isPlaying || !this.ctx) return;
    const lookahead = 0.12;
    const sixteenth = 60 / this.bpm / 4;

    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(this.stepIndex, this.nextNoteTime);
      this.nextNoteTime += sixteenth;
      this.stepIndex += 1;
    }
  }

  private scheduleStep(step: number, time: number): void {
    const stepInBar = step % 16;
    const bar = Math.floor(step / 16) % 4;

    if (stepInBar % 4 === 0) {
      this.lastBeatTime = time;
      this.triggerKick(time);
    }

    if (stepInBar === 4 || stepInBar === 12) {
      this.triggerSnare(time);
    }

    if (stepInBar % 2 === 1) {
      this.triggerHat(time, stepInBar % 4 === 2 ? 0.1 : 0.055);
    }

    // Bass & Lead patterns per synthKey
    const bassPatterns: number[][][] = [
      // Key 0: Stereo Pulse (E minor driving)
      [
        [40, 0, 40, 0, 40, 40, 0, 43, 40, 0, 40, 0, 47, 0, 43, 0],
        [36, 0, 36, 0, 36, 36, 0, 38, 36, 0, 36, 0, 43, 0, 38, 0],
        [38, 0, 38, 0, 38, 38, 0, 40, 38, 0, 38, 0, 45, 0, 40, 0],
        [35, 0, 35, 0, 35, 35, 0, 38, 35, 0, 35, 0, 43, 0, 42, 0],
      ],
      // Key 1: Polargeist Vault (F# minor energetic)
      [
        [42, 42, 0, 42, 42, 0, 45, 0, 42, 42, 0, 42, 49, 0, 47, 0],
        [38, 38, 0, 38, 38, 0, 42, 0, 38, 38, 0, 38, 45, 0, 42, 0],
        [40, 40, 0, 40, 40, 0, 43, 0, 40, 40, 0, 40, 47, 0, 43, 0],
        [37, 37, 0, 37, 37, 0, 40, 0, 37, 37, 0, 44, 42, 0, 40, 0],
      ],
      // Key 2: Base Aftermath (C minor heavy electro)
      [
        [36, 0, 48, 36, 0, 36, 48, 0, 36, 0, 48, 36, 43, 0, 46, 0],
        [32, 0, 44, 32, 0, 32, 44, 0, 32, 0, 44, 32, 39, 0, 43, 0],
        [34, 0, 46, 34, 0, 34, 46, 0, 34, 0, 46, 34, 41, 0, 44, 0],
        [31, 0, 43, 31, 0, 31, 43, 0, 34, 0, 46, 0, 35, 0, 47, 0],
      ],
      // Key 3: Neon Zenith (D minor intense arcade)
      [
        [38, 50, 38, 50, 38, 50, 41, 53, 38, 50, 38, 50, 45, 57, 43, 55],
        [34, 46, 34, 46, 34, 46, 38, 50, 34, 46, 34, 46, 41, 53, 43, 55],
        [36, 48, 36, 48, 36, 48, 40, 52, 36, 48, 36, 48, 43, 55, 46, 58],
        [33, 45, 33, 45, 33, 45, 37, 49, 33, 45, 38, 50, 40, 52, 45, 57],
      ],
    ];

    const leadPatterns: number[][][] = [
      [
        [64, 0, 67, 0, 71, 0, 67, 72, 0, 71, 0, 67, 64, 0, 62, 0],
        [60, 0, 64, 0, 67, 0, 64, 71, 0, 67, 0, 64, 60, 0, 62, 0],
        [62, 0, 67, 0, 69, 0, 67, 74, 0, 71, 0, 69, 67, 0, 64, 0],
        [59, 0, 64, 0, 67, 0, 71, 0, 72, 0, 71, 0, 67, 66, 64, 0],
      ],
      [
        [66, 69, 73, 0, 66, 69, 73, 76, 0, 73, 69, 0, 74, 0, 73, 0],
        [62, 66, 69, 0, 62, 66, 69, 74, 0, 69, 66, 0, 71, 0, 69, 0],
        [64, 67, 71, 0, 64, 67, 71, 76, 0, 71, 67, 0, 73, 0, 71, 0],
        [61, 66, 69, 0, 61, 66, 73, 0, 76, 0, 73, 0, 69, 68, 66, 0],
      ],
      [
        [60, 0, 63, 67, 72, 0, 67, 63, 60, 0, 67, 70, 72, 0, 75, 0],
        [56, 0, 60, 63, 68, 0, 63, 60, 56, 0, 63, 67, 68, 0, 72, 0],
        [58, 0, 62, 65, 70, 0, 65, 62, 58, 0, 65, 68, 70, 0, 74, 0],
        [55, 0, 59, 62, 67, 0, 70, 0, 74, 0, 72, 0, 71, 67, 62, 0],
      ],
      [
        [62, 65, 69, 74, 62, 65, 69, 74, 62, 69, 74, 77, 76, 74, 72, 69],
        [58, 62, 65, 70, 58, 62, 65, 70, 58, 65, 70, 74, 72, 70, 69, 65],
        [60, 64, 67, 72, 60, 64, 67, 72, 60, 67, 72, 76, 74, 72, 70, 67],
        [57, 61, 64, 69, 57, 64, 69, 73, 76, 73, 69, 64, 74, 72, 70, 69],
      ],
    ];

    const key = this.synthKey % bassPatterns.length;
    const bassMidi = bassPatterns[key][bar][stepInBar];
    if (bassMidi > 0) {
      this.triggerBass(bassMidi, time, 0.12);
    }

    const leadMidi = leadPatterns[key][bar][stepInBar];
    if (leadMidi > 0) {
      this.triggerLead(leadMidi, time, 0.11);
    }
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private triggerKick(time: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
    gain.gain.setValueAtTime(0.42, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.17);
  }

  private triggerSnare(time: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1100, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.2, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(time);
    noise.stop(time + 0.13);
  }

  private triggerHat(time: number, amp: number): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6500, time);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(time);
    noise.stop(time + 0.05);
  }

  private triggerBass(midi: number, time: number, dur: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(this.midiToFreq(midi), time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(650, time);
    filter.frequency.exponentialRampToValueAtTime(220, time + dur);
    gain.gain.setValueAtTime(0.18, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + dur + 0.01);
  }

  private triggerLead(midi: number, time: number, dur: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(this.midiToFreq(midi), time);
    gain.gain.setValueAtTime(0.07, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + dur + 0.01);
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.075);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  public playOrb(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.09);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  public playPad(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, t);
    osc.frequency.exponentialRampToValueAtTime(1040, t + 0.13);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public playPortal(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.03);
      gain.gain.setValueAtTime(0.12, t + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.03 + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t + idx * 0.03);
      osc.stop(t + idx * 0.03 + 0.15);
    });
  }

  public playCoin(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const t = ctx.currentTime;
    [880, 1318.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.055);
      gain.gain.setValueAtTime(0.18, t + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.055 + 0.18);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t + idx * 0.055);
      osc.stop(t + idx * 0.055 + 0.19);
    });
  }

  public playCheckpoint(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, t);
    osc.frequency.exponentialRampToValueAtTime(988, t + 0.08);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  public playCrash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const t = ctx.currentTime;
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600, t);
      filter.frequency.exponentialRampToValueAtTime(180, t + 0.24);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.36, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      noise.start(t);
      noise.stop(t + 0.27);
    }
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.22);
    oGain.gain.setValueAtTime(0.28, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playComplete(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.085);
      gain.gain.setValueAtTime(0.2, t + i * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.085 + 0.35);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t + i * 0.085);
      osc.stop(t + i * 0.085 + 0.36);
    });
  }
}

export const synthEngine = new SynthEngine();
