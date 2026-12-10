/**
 * Tiny synthesised sound kit — no audio files. Each domain colour has a note; together they make
 * a Cmaj7 chord (the four colours "in harmony"). Everything is quiet, short and opt-in.
 */
import type { DomainColor } from "@/content/domains";

export const NOTE: Record<DomainColor | "white", number> = {
  blue: 523.25, // C5
  red: 659.25, // E5
  yellow: 783.99, // G5
  green: 987.77, // B5
  white: 392.0, // G4 — organizers / neutral
};

type Voice = { freq: number; delay?: number; dur?: number; gain?: number; type?: OscillatorType };

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;

  /** Must be called from a user gesture the first time (browser autoplay rules). */
  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private voice({ freq, delay = 0, dur = 0.22, gain = 0.07, type = "sine" }: Voice) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(env).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** Light tick for hovering a tile or control. */
  tick(color: DomainColor | "white" = "white") {
    this.voice({ freq: NOTE[color] * 2, dur: 0.06, gain: 0.025, type: "triangle" });
  }

  /** Selecting something: the note and its fifth. */
  select(color: DomainColor | "white" = "white") {
    this.voice({ freq: NOTE[color], dur: 0.35, gain: 0.07 });
    this.voice({ freq: NOTE[color] * 1.5, delay: 0.06, dur: 0.3, gain: 0.04 });
  }

  /** Closing / going back: a soft falling pair. */
  back() {
    this.voice({ freq: 587.33, dur: 0.14, gain: 0.04 });
    this.voice({ freq: 440, delay: 0.07, dur: 0.2, gain: 0.04 });
  }

  /** Sound switched on: the four domain colours as a rolled chord. */
  chord() {
    (["blue", "red", "yellow", "green"] as const).forEach((c, i) =>
      this.voice({ freq: NOTE[c], delay: i * 0.07, dur: 0.9, gain: 0.05 }),
    );
  }
}
