// Web Audio API 8-Bit Chiptune Synthesizer (Korobeiniki-inspired BGM + Retro SFX)

const NOTE_FREQ: Record<string, number> = {
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  Gs3: 207.65,
  A3: 220.0,
  B3: 246.94,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  Gs4: 415.3,
  A4: 440.0,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  G5: 783.99,
  A5: 880.0,
};

interface SeqStep {
  melody: string | null;
  bass: string | null;
  beats: number;
}

const KOROBEINIKI_SEQ: SeqStep[] = [
  { melody: 'E5', bass: 'E3', beats: 1 },
  { melody: 'B4', bass: 'E3', beats: 0.5 },
  { melody: 'C5', bass: 'E3', beats: 0.5 },
  { melody: 'D5', bass: 'E3', beats: 1 },
  { melody: 'C5', bass: 'E3', beats: 0.5 },
  { melody: 'B4', bass: 'E3', beats: 0.5 },
  { melody: 'A4', bass: 'A3', beats: 1 },
  { melody: 'A4', bass: 'A3', beats: 0.5 },
  { melody: 'C5', bass: 'A3', beats: 0.5 },
  { melody: 'E5', bass: 'A3', beats: 1 },
  { melody: 'D5', bass: 'A3', beats: 0.5 },
  { melody: 'C5', bass: 'A3', beats: 0.5 },
  { melody: 'B4', bass: 'Gs3', beats: 1.5 },
  { melody: 'C5', bass: 'Gs3', beats: 0.5 },
  { melody: 'D5', bass: 'E3', beats: 1 },
  { melody: 'E5', bass: 'E3', beats: 1 },
  { melody: 'C5', bass: 'A3', beats: 1 },
  { melody: 'A4', bass: 'A3', beats: 1 },
  { melody: 'A4', bass: 'A3', beats: 2 },

  { melody: null, bass: 'D4', beats: 0.5 },
  { melody: 'D5', bass: 'D4', beats: 1 },
  { melody: 'F5', bass: 'D4', beats: 0.5 },
  { melody: 'A5', bass: 'D4', beats: 1 },
  { melody: 'G5', bass: 'D4', beats: 0.5 },
  { melody: 'F5', bass: 'D4', beats: 0.5 },
  { melody: 'E5', bass: 'C4', beats: 1.5 },
  { melody: 'C5', bass: 'C4', beats: 0.5 },
  { melody: 'E5', bass: 'C4', beats: 1 },
  { melody: 'D5', bass: 'C4', beats: 0.5 },
  { melody: 'C5', bass: 'C4', beats: 0.5 },
  { melody: 'B4', bass: 'Gs3', beats: 1 },
  { melody: 'B4', bass: 'Gs3', beats: 0.5 },
  { melody: 'C5', bass: 'Gs3', beats: 0.5 },
  { melody: 'D5', bass: 'E3', beats: 1 },
  { melody: 'E5', bass: 'E3', beats: 1 },
  { melody: 'C5', bass: 'A3', beats: 1 },
  { melody: 'A4', bass: 'A3', beats: 1 },
  { melody: 'A4', bass: 'A3', beats: 2 },
];

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private bgmEnabled = false;
  private bgmTimer: number | null = null;
  private stepIdx = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
  }

  public setBgmEnabled(enabled: boolean, shouldPlay: boolean): void {
    this.bgmEnabled = enabled;
    if (enabled && shouldPlay) {
      this.startBgm();
    } else {
      this.stopBgm();
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
    endFreq?: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  }

  public playMove(): void {
    if (!this.sfxEnabled) return;
    this.playTone(320, 0.04, 'square', 0.035);
  }

  public playRotate(): void {
    if (!this.sfxEnabled) return;
    this.playTone(480, 0.06, 'square', 0.045, 0, 620);
  }

  public playHardDrop(): void {
    if (!this.sfxEnabled) return;
    this.playTone(170, 0.09, 'triangle', 0.11, 0, 65);
  }

  public playLock(): void {
    if (!this.sfxEnabled) return;
    this.playTone(140, 0.055, 'triangle', 0.07, 0, 95);
  }

  public playHold(): void {
    if (!this.sfxEnabled) return;
    this.playTone(440, 0.045, 'square', 0.04, 0);
    this.playTone(587.33, 0.055, 'square', 0.04, 0.04);
  }

  public playLineClear(lines: number): void {
    if (!this.sfxEnabled) return;
    if (lines >= 4) {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => this.playTone(f, 0.11, 'square', 0.06, i * 0.055));
    } else {
      const notes = [440, 554.37, 659.25];
      notes.forEach((f, i) => this.playTone(f, 0.08, 'square', 0.05, i * 0.045));
    }
  }

  public playLevelUp(): void {
    if (!this.sfxEnabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => this.playTone(f, 0.09, 'square', 0.055, i * 0.06));
  }

  public playGameOver(): void {
    if (!this.sfxEnabled) return;
    const notes = [392.0, 369.99, 349.23, 311.13, 261.63];
    notes.forEach((f, i) => this.playTone(f, 0.17, 'sawtooth', 0.05, i * 0.13));
  }

  public startBgm(): void {
    if (!this.bgmEnabled) return;
    this.stopBgm();
    this.ensureContext();
    const beatMs = 410;

    const scheduleNext = () => {
      if (!this.bgmEnabled) return;
      const step = KOROBEINIKI_SEQ[this.stepIdx];
      const durSec = (step.beats * beatMs) / 1000;

      if (step.melody && NOTE_FREQ[step.melody]) {
        this.playTone(NOTE_FREQ[step.melody], durSec * 0.85, 'square', 0.025);
      }
      if (step.bass && NOTE_FREQ[step.bass]) {
        this.playTone(NOTE_FREQ[step.bass], durSec * 0.9, 'triangle', 0.032);
      }

      this.stepIdx = (this.stepIdx + 1) % KOROBEINIKI_SEQ.length;
      this.bgmTimer = window.setTimeout(scheduleNext, step.beats * beatMs);
    };

    scheduleNext();
  }

  public stopBgm(): void {
    if (this.bgmTimer !== null) {
      window.clearTimeout(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public resetBgmPosition(): void {
    this.stepIdx = 0;
  }
}

export const retroAudio = new RetroAudioEngine();
