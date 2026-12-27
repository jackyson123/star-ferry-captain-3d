/**
 * All sound is synthesised live with the Web Audio API — no audio files.
 * Ship horn (two-tone), engine hum, harbour ambience, fender bumps, success chimes, crash.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;
  private ready = false;

  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineTarget = { freq: 34, gain: 0 };

  private noiseBuffer: AudioBuffer | null = null;

  get unlocked(): boolean {
    return Boolean(this.ctx);
  }

  /** Create / resume the AudioContext — must be called from a user gesture. */
  unlock(): void {
    if (typeof window === "undefined") return;
    try {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.9;
        this.master.connect(this.ctx.destination);
        this.noiseBuffer = this.makeNoise(this.ctx, 2.2);
        this.startLoops();
        this.ready = true;
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
    } catch {
      // audio is optional — gameplay continues silently
      this.ctx = null;
      this.ready = false;
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.03);
    }
  }

  private makeNoise(ctx: AudioContext, seconds: number): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2 + white * 0.12;
    }
    return buf;
  }

  private startLoops(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noiseBuffer) return;

    // harbour ambience: looping filtered noise with a slow swell
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.value = 0.085;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(filter).connect(g).connect(this.master);
    src.start();
    lfo.start();

    // engine hum: two detuned oscillators through a low-pass
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 230;
    this.engineFilter.Q.value = 1.2;
    this.engineOscA = ctx.createOscillator();
    this.engineOscA.type = "sawtooth";
    this.engineOscA.frequency.value = 34;
    this.engineOscB = ctx.createOscillator();
    this.engineOscB.type = "triangle";
    this.engineOscB.frequency.value = 51;
    this.engineOscA.connect(this.engineFilter);
    this.engineOscB.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain).connect(this.master);
    this.engineOscA.start();
    this.engineOscB.start();
  }

  /** Called every frame with the telegraph notch (0..4 → -1..1 power) and speed. */
  setEngine(power: number, speed: number): void {
    const p = Math.min(1, Math.abs(power));
    const s = Math.min(1, Math.abs(speed) / 2);
    this.engineTarget.freq = 33 + p * 27 + s * 9;
    this.engineTarget.gain = 0.035 + p * 0.075 + s * 0.035;
    if (!this.ctx || !this.engineGain || !this.engineOscA || !this.engineOscB || !this.engineFilter) return;
    const t = this.ctx.currentTime;
    this.engineOscA.frequency.setTargetAtTime(this.engineTarget.freq, t, 0.15);
    this.engineOscB.frequency.setTargetAtTime(this.engineTarget.freq * 1.502, t, 0.15);
    this.engineGain.gain.setTargetAtTime(this.engineTarget.gain, t, 0.2);
    this.engineFilter.frequency.setTargetAtTime(210 + p * 120 + s * 80, t, 0.2);
  }

  private env(gainNode: GainNode, t0: number, peak: number, attack: number, hold: number, release: number): void {
    const g = gainNode.gain;
    g.cancelScheduledValues(t0);
    g.setValueAtTime(0.0001, t0);
    g.linearRampToValueAtTime(peak, t0 + attack);
    g.setValueAtTime(peak, t0 + attack + hold);
    g.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + release);
  }

  /** Classic low two-tone Star Ferry horn. */
  horn(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime;
    const bus = ctx.createGain();
    this.env(bus, t0, 0.34, 0.045, 0.62, 0.28);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1150;
    lp.Q.value = 1.4;
    for (const [freq, type, det] of [
      [138, "sawtooth", 0],
      [174, "sawtooth", 5],
      [69, "square", 0],
    ] as Array<[number, OscillatorType, number]>) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.linearRampToValueAtTime(freq * 0.985, t0 + 0.9);
      osc.detune.value = det;
      const og = ctx.createGain();
      og.gain.value = type === "square" ? 0.34 : 0.42;
      osc.connect(og).connect(lp);
      osc.start(t0);
      osc.stop(t0 + 1.05);
    }
    // gentle growl vibrato
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 24;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 5;
    lfo.connect(lfoGain).connect(lp.frequency);
    lfo.start(t0);
    lfo.stop(t0 + 1.05);
    lp.connect(bus).connect(this.master);
  }

  /** Short UI tick. */
  ui(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, t0);
    osc.frequency.exponentialRampToValueAtTime(620, t0 + 0.07);
    const g = ctx.createGain();
    this.env(g, t0, 0.16, 0.008, 0.01, 0.09);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.14);
  }

  /** Telegraph notch clunk. */
  telegraph(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(210, t0);
    osc.frequency.exponentialRampToValueAtTime(120, t0 + 0.06);
    const g = ctx.createGain();
    this.env(g, t0, 0.1, 0.005, 0.02, 0.07);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.12);
  }

  private noiseBurst(duration: number, freq: number, gain: number, q = 0.8): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = freq;
    bp.Q.value = q;
    const g = ctx.createGain();
    this.env(g, t0, gain, 0.008, duration * 0.2, duration * 0.8);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t0, Math.random());
    src.stop(t0 + duration + 0.05);
  }

  /** Fender thud against the timber pier. intensity 0..1 */
  bump(intensity: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const k = Math.max(0.15, Math.min(1, intensity));
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(130 + k * 40, t0);
    osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.28);
    const g = ctx.createGain();
    this.env(g, t0, 0.35 + k * 0.4, 0.008, 0.03, 0.3);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.4);
    this.noiseBurst(0.22 + k * 0.2, 520 + k * 600, 0.16 + k * 0.25, 0.6);
  }

  /** Success chime — more notes for more stars. */
  chime(stars: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const notes = stars >= 3 ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : stars === 2 ? [523.25, 659.25, 783.99] : [392, 523.25];
    notes.forEach((f, i) => {
      const t0 = ctx.currentTime + i * 0.095;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = f;
      const osc2 = ctx.createOscillator();
      osc2.type = "sine";
      osc2.frequency.value = f * 2;
      const g = ctx.createGain();
      this.env(g, t0, 0.2, 0.01, 0.06, 0.45);
      const g2 = ctx.createGain();
      g2.gain.value = 0.35;
      osc.connect(g);
      osc2.connect(g2).connect(g);
      g.connect(this.master!);
      osc.start(t0);
      osc2.start(t0);
      osc.stop(t0 + 0.6);
      osc2.stop(t0 + 0.6);
    });
  }

  /** Crash: crunch of timber and a falling groan. */
  crash(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(240, t0);
    osc.frequency.exponentialRampToValueAtTime(52, t0 + 0.55);
    const g = ctx.createGain();
    this.env(g, t0, 0.3, 0.01, 0.05, 0.5);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    osc.connect(lp).connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.62);
    this.noiseBurst(0.5, 260, 0.4, 0.4);
  }

  /** Buoy bell clang. */
  buoyBell(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime;
    for (const f of [880, 1318, 1760]) {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = f;
      const g = ctx.createGain();
      this.env(g, t0, 0.14, 0.004, 0.02, 0.55);
      osc.connect(g).connect(this.master);
      osc.start(t0);
      osc.stop(t0 + 0.62);
    }
  }

  /** Friendly two-toot reply from a vessel that yields to our horn. */
  courtesy(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime;
    for (const [start, dur, freq] of [
      [0, 0.14, 247],
      [0.2, 0.24, 294],
    ] as Array<[number, number, number]>) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, t0 + start);
      osc.frequency.linearRampToValueAtTime(freq * 0.97, t0 + start + dur);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1100;
      const g = ctx.createGain();
      this.env(g, t0 + start, 0.2, 0.02, dur * 0.6, dur * 0.5);
      osc.connect(lp).connect(g).connect(this.master);
      osc.start(t0 + start);
      osc.stop(t0 + start + dur + 0.2);
    }
  }

  /** Bright chime when flying through a harbour channel gate (pitch climbs with the combo). */
  gate(combo: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime;
    const base = 523.25 * Math.pow(1.1225, Math.min(8, Math.max(0, combo - 1)));
    [1, 1.5].forEach((mul, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(base * mul, t0 + i * 0.05);
      osc.frequency.exponentialRampToValueAtTime(base * mul * 1.04, t0 + i * 0.05 + 0.12);
      const g = ctx.createGain();
      this.env(g, t0 + i * 0.05, i === 0 ? 0.2 : 0.11, 0.006, 0.04, 0.3);
      osc.connect(g).connect(this.master!);
      osc.start(t0 + i * 0.05);
      osc.stop(t0 + i * 0.05 + 0.4);
    });
  }

  /** Sudden wind gust: a rising whoosh of filtered noise. */
  gust(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master || !this.noiseBuffer) return;
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(320, t0);
    bp.frequency.exponentialRampToValueAtTime(1400, t0 + 0.5);
    bp.frequency.exponentialRampToValueAtTime(520, t0 + 1.6);
    const g = ctx.createGain();
    this.env(g, t0, 0.26, 0.25, 0.5, 0.9);
    src.connect(bp).connect(g).connect(this.master);
    src.start(t0, Math.random());
    src.stop(t0 + 1.8);
  }

  /** Marine police launch siren: quick high-low two-tone blip. */
  siren(): void {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime;
    for (let i = 0; i < 4; i += 1) {
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(i % 2 === 0 ? 740 : 980, t0 + i * 0.16);
      const g = ctx.createGain();
      this.env(g, t0 + i * 0.16, 0.085, 0.008, 0.09, 0.04);
      osc.connect(g).connect(this.master);
      osc.start(t0 + i * 0.16);
      osc.stop(t0 + i * 0.16 + 0.17);
    }
  }

  /** Short fanfare when the first shuttle leg is docked. */
  legFanfare(): void {
    this.chime(2);
  }

  dispose(): void {
    try {
      this.engineOscA?.stop();
      this.engineOscB?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.master = null;
    this.ready = false;
  }

  get isReady(): boolean {
    return this.ready;
  }
}
