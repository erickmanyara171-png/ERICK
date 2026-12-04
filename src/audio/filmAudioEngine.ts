import type { AmbienceType, DialogueBeat, ScoreMood, SfxCue } from "../data/filmScript";

/**
 * Real-time Cinema Audio Engine:
 * - Plays expressive Gemini 3.8 Flash TTS WAV dialogue (with smooth Web Speech fallback)
 * - Generates an emotional multi-layered cinematic score (felt piano, warm strings, kalimba motif)
 * - Synthesizes natural environmental ambience (courtyard breeze, classroom murmur, applause swells)
 * - Ducks background score automatically during dialogue like a theatrical mix.
 */
export class FilmAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private scoreGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private dialogueGain: GainNode | null = null;

  private activeSource: AudioBufferSourceNode | null = null;
  private audioBufferCache = new Map<string, AudioBuffer>();
  private rawBase64Cache = new Map<string, string>();
  private inFlightFetches = new Map<string, Promise<string | null>>();

  private isPlaying = false;
  private currentMood: ScoreMood = "gentle";
  private currentAmbience: AmbienceType = "courtyard";
  private scoreInterval: number | null = null;
  private ambienceNode: AudioNode | null = null;
  private scoreStep = 0;

  private scoreVolume = 0.72;
  private dialogueVolume = 1.0;
  private ambienceVolume = 0.55;
  private isMuted = false;
  private ttsAvailable = true;

  public init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.isMuted ? 0 : 0.92;
    this.masterGain.connect(this.ctx.destination);

    this.scoreGain = this.ctx.createGain();
    this.scoreGain.gain.value = this.scoreVolume * 0.24;
    this.scoreGain.connect(this.masterGain);

    this.ambienceGain = this.ctx.createGain();
    this.ambienceGain.gain.value = this.ambienceVolume * 0.14;
    this.ambienceGain.connect(this.masterGain);

    this.dialogueGain = this.ctx.createGain();
    this.dialogueGain.gain.value = this.dialogueVolume;
    this.dialogueGain.connect(this.masterGain);
  }

  public setVolumes(opts: {
    muted?: boolean;
    dialogue?: number;
    score?: number;
    ambience?: number;
  }) {
    if (typeof opts.muted === "boolean") this.isMuted = opts.muted;
    if (typeof opts.dialogue === "number") this.dialogueVolume = opts.dialogue;
    if (typeof opts.score === "number") this.scoreVolume = opts.score;
    if (typeof opts.ambience === "number") this.ambienceVolume = opts.ambience;

    if (!this.ctx || !this.masterGain || !this.scoreGain || !this.ambienceGain || !this.dialogueGain) {
      return;
    }
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.isMuted ? 0 : 0.92, now, 0.06);
    this.dialogueGain.gain.setTargetAtTime(this.dialogueVolume, now, 0.06);
    this.scoreGain.gain.setTargetAtTime(this.scoreVolume * 0.24, now, 0.12);
    this.ambienceGain.gain.setTargetAtTime(this.ambienceVolume * 0.14, now, 0.12);
  }

  public startPlayback(mood: ScoreMood, ambience: AmbienceType) {
    this.init();
    this.isPlaying = true;
    this.currentMood = mood;
    this.currentAmbience = ambience;
    this.startScoreLoop();
    this.startAmbienceLoop();
  }

  public pausePlayback() {
    this.isPlaying = false;
    this.stopCurrentDialogue();
    if (this.scoreInterval !== null) {
      window.clearInterval(this.scoreInterval);
      this.scoreInterval = null;
    }
    this.stopAmbienceLoop();
  }

  public updateSceneAudio(mood: ScoreMood, ambience: AmbienceType) {
    if (this.currentMood !== mood) {
      this.currentMood = mood;
      this.scoreStep = 0;
    }
    if (this.currentAmbience !== ambience) {
      this.currentAmbience = ambience;
      if (this.isPlaying) {
        this.startAmbienceLoop();
      }
    }
  }

  public stopCurrentDialogue() {
    if (this.activeSource) {
      try {
        this.activeSource.stop();
      } catch {
        // ignore if already stopped
      }
      this.activeSource.disconnect();
      this.activeSource = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    this.restoreScoreFromDuck();
  }

  public async prefetchLine(beat: DialogueBeat): Promise<void> {
    if (!this.ttsAvailable) return;
    if (this.audioBufferCache.has(beat.id) || this.rawBase64Cache.has(beat.id)) return;
    await this.fetchTtsBase64(beat);
  }

  public async playDialogueLine(beat: DialogueBeat): Promise<void> {
    this.init();
    this.stopCurrentDialogue();
    if (!this.isPlaying) return;

    this.duckScore();

    // 1. Check decoded Web Audio buffer cache
    let decoded = this.audioBufferCache.get(beat.id);
    if (!decoded && this.ttsAvailable) {
      const b64 = this.rawBase64Cache.get(beat.id) ?? (await this.fetchTtsBase64(beat));
      if (b64 && this.ctx) {
        try {
          const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
          decoded = await this.ctx.decodeAudioData(bytes.buffer.slice(0));
          this.audioBufferCache.set(beat.id, decoded);
        } catch {
          decoded = undefined;
        }
      }
    }

    if (!this.isPlaying) return;

    if (decoded && this.ctx && this.dialogueGain) {
      const src = this.ctx.createBufferSource();
      src.buffer = decoded;
      src.connect(this.dialogueGain);
      src.onended = () => {
        if (this.activeSource === src) {
          this.activeSource = null;
          this.restoreScoreFromDuck();
        }
      };
      this.activeSource = src;
      src.start(0);
      return;
    }

    // 2. Clean browser Web Speech fallback if server TTS is unavailable or throttled
    this.playSpeechSynthesisFallback(beat);
  }

  private async fetchTtsBase64(beat: DialogueBeat): Promise<string | null> {
    const existing = this.inFlightFetches.get(beat.id);
    if (existing) return existing;

    const task = (async () => {
      try {
        const res = await fetch("/api/tts/line", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lineId: beat.id,
            speaker: beat.speaker,
            voiceName: beat.voiceName,
            style: beat.voiceStyle,
            text: beat.ttsText,
          }),
        });
        if (!res.ok) {
          if (res.status === 503 || res.status === 403) {
            this.ttsAvailable = false;
          }
          return null;
        }
        const data = (await res.json()) as { audioBase64?: string };
        if (data.audioBase64) {
          this.rawBase64Cache.set(beat.id, data.audioBase64);
          return data.audioBase64;
        }
        return null;
      } catch {
        return null;
      } finally {
        this.inFlightFetches.delete(beat.id);
      }
    })();

    this.inFlightFetches.set(beat.id, task);
    return task;
  }

  private playSpeechSynthesisFallback(beat: DialogueBeat) {
    if (!("speechSynthesis" in window) || this.isMuted || this.dialogueVolume <= 0.05) {
      window.setTimeout(() => this.restoreScoreFromDuck(), beat.duration * 1000);
      return;
    }
    const utter = new SpeechSynthesisUtterance(beat.subtitleText);
    utter.rate = beat.speaker === "Grace" ? 0.91 : beat.speaker === "Teacher Mary" ? 0.93 : 0.97;
    utter.pitch =
      beat.speaker === "Grace"
        ? 1.08
        : beat.speaker === "Vanessa"
        ? 1.12
        : beat.speaker === "Teacher Mary"
        ? 0.96
        : 0.88;
    utter.volume = Math.min(1, this.dialogueVolume);
    utter.onend = () => this.restoreScoreFromDuck();
    utter.onerror = () => this.restoreScoreFromDuck();
    window.speechSynthesis.speak(utter);
  }

  private duckScore() {
    if (!this.ctx || !this.scoreGain) return;
    this.scoreGain.gain.setTargetAtTime(this.scoreVolume * 0.13, this.ctx.currentTime, 0.25);
  }

  private restoreScoreFromDuck() {
    if (!this.ctx || !this.scoreGain) return;
    this.scoreGain.gain.setTargetAtTime(this.scoreVolume * 0.24, this.ctx.currentTime, 0.5);
  }

  public triggerSfx(cue: SfxCue) {
    this.init();
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;

    if (cue === "bell") {
      // School brass bell chime
      [880, 1318.5, 1760].forEach((freq, idx) => {
        if (!this.ctx || !this.masterGain) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = idx === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.06 / (idx + 1), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 1.85);
      });
    } else if (cue === "paper-tear") {
      // Crisp filtered noise burst emulating torn notebook paper
      const len = Math.floor(this.ctx.sampleRate * 0.75);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = i < len * 0.15 ? i / (len * 0.15) : 1 - (i - len * 0.15) / (len * 0.85);
        const grain = Math.sin(i * 0.045) > 0 ? 1 : 0.4;
        data[i] = (Math.random() * 2 - 1) * env * grain;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(2800, now);
      filter.Q.setValueAtTime(1.8, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.75);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
    } else if (cue === "applause-burst") {
      // Warm organic crowd applause swell
      const duration = 5.5;
      const len = Math.floor(this.ctx.sampleRate * duration);
      const buf = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const chData = buf.getChannelData(ch);
        for (let i = 0; i < len; i++) {
          const t = i / len;
          const swell = Math.sin(Math.PI * Math.min(1, t * 1.15));
          const clapMod = 0.55 + 0.45 * Math.sin(i * 0.009 + ch * 1.7) * Math.cos(i * 0.014);
          chData[i] = (Math.random() * 2 - 1) * swell * clapMod * 0.45;
        }
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1350, now);
      filter.Q.setValueAtTime(0.65, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.22 * this.ambienceVolume, now + 0.9);
      gain.gain.exponentialRampToValueAtTime(0.005, now + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
    }
  }

  private startScoreLoop() {
    if (this.scoreInterval !== null) {
      window.clearInterval(this.scoreInterval);
    }
    this.playScoreStep();
    this.scoreInterval = window.setInterval(() => {
      if (this.isPlaying) {
        this.playScoreStep();
      }
    }, 900);
  }

  private playScoreStep() {
    if (!this.ctx || !this.scoreGain) return;
    const now = this.ctx.currentTime;

    // Harmonic palettes per dramatic mood (frequencies in Hz)
    const palettes: Record<ScoreMood, { roots: number[]; melody: number[]; pad: boolean }> = {
      gentle: {
        // Warm D major / Bm felt piano + kalimba motif
        roots: [146.83, 123.47, 196.0, 164.81],
        melody: [587.33, 659.25, 739.99, 880.0, 739.99, 659.25, 587.33, 440.0],
        pad: true,
      },
      tense: {
        // Muted F# minor tension
        roots: [185.0, 164.81, 146.83, 138.59],
        melody: [369.99, 440.0, 392.0, 329.63],
        pad: true,
      },
      dark: {
        // Low cello drone & sparse minor intervals for notebook betrayal
        roots: [98.0, 92.5, 87.31, 82.41],
        melody: [293.66, 277.18, 261.63, 246.94],
        pad: true,
      },
      sorrow: {
        // Tender weeping B minor piano
        roots: [123.47, 98.0, 146.83, 110.0],
        melody: [493.88, 587.33, 440.0, 369.99, 493.88, 523.25],
        pad: true,
      },
      triumph: {
        // Rising D major / A / G cinematic swell
        roots: [146.83, 110.0, 196.0, 146.83],
        melody: [587.33, 739.99, 880.0, 1174.66, 880.0, 739.99],
        pad: true,
      },
      grace: {
        // Luminous golden finale chord progression
        roots: [146.83, 196.0, 220.0, 146.83],
        melody: [587.33, 659.25, 739.99, 880.0, 1174.66, 880.0],
        pad: true,
      },
    };

    const pal = palettes[this.currentMood];
    const step = this.scoreStep++;

    // Felt piano melody note
    const noteFreq = pal.melody[step % pal.melody.length];
    this.triggerFeltPiano(noteFreq, now, this.currentMood === "dark" ? 1.5 : 1.9, 0.24);

    // Subtle African kalimba harmonic pluck on off-beats in gentle & grace moods
    if ((this.currentMood === "gentle" || this.currentMood === "grace") && step % 2 === 1) {
      this.triggerKalimba(noteFreq * 0.5, now + 0.45, 0.12);
    }

    // Warm string pad every 4 beats
    if (pal.pad && step % 4 === 0) {
      const rootFreq = pal.roots[Math.floor(step / 4) % pal.roots.length];
      this.triggerWarmStringPad(rootFreq, now, 3.8, 0.22);
      this.triggerWarmStringPad(rootFreq * 1.5, now, 3.8, 0.14);
    }
  }

  private triggerFeltPiano(freq: number, start: number, dur: number, peak: number) {
    if (!this.ctx || !this.scoreGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1100, start);
    filter.frequency.exponentialRampToValueAtTime(340, start + dur);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.scoreGain);

    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private triggerKalimba(freq: number, start: number, peak: number) {
    if (!this.ctx || !this.scoreGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.75);
    osc.connect(gain);
    gain.connect(this.scoreGain);
    osc.start(start);
    osc.stop(start + 0.8);
  }

  private triggerWarmStringPad(freq: number, start: number, dur: number, peak: number) {
    if (!this.ctx || !this.scoreGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, start);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(480, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 1.1);
    gain.gain.linearRampToValueAtTime(peak * 0.65, start + dur - 0.8);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.scoreGain);

    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  private startAmbienceLoop() {
    this.stopAmbienceLoop();
    if (!this.ctx || !this.ambienceGain) return;

    const len = this.ctx.sampleRate * 3;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink/brown noise air bed
      data[i] = (lastOut + 0.025 * white) / 1.025;
      lastOut = data[i];
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value =
      this.currentAmbience === "courtyard"
        ? 420
        : this.currentAmbience === "hall-applause" || this.currentAmbience === "compound-applause"
        ? 720
        : 260;
    filter.Q.value = 0.7;

    src.connect(filter);
    filter.connect(this.ambienceGain);
    src.start(0);
    this.ambienceNode = src;
  }

  private stopAmbienceLoop() {
    if (this.ambienceNode) {
      try {
        (this.ambienceNode as AudioBufferSourceNode).stop();
      } catch {
        // ignore
      }
      this.ambienceNode.disconnect();
      this.ambienceNode = null;
    }
  }

  public dispose() {
    this.pausePlayback();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
