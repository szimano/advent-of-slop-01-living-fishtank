// Generative ambient soundtrack: warm pads, a soft bass, sparse chip-style bells with echo,
// and a bed of filtered water noise. Everything is synthesised live with WebAudio.

const mtof = (m: number): number => 440 * 2 ** ((m - 69) / 12);
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;

// D lydian-ish progression: Dmaj9 – Bm9 – Gmaj9(#11) – A9sus4, then a variation.
const CHORDS: readonly (readonly number[])[] = [
  [50, 57, 61, 64, 66],
  [47, 54, 57, 61, 62],
  [43, 50, 54, 57, 61],
  [45, 52, 55, 59, 62],
  [50, 57, 61, 64, 69],
  [42, 54, 57, 61, 64],
  [43, 50, 55, 59, 66],
  [45, 52, 57, 59, 64],
];
const MELODY = [69, 71, 73, 74, 76, 78, 81, 83, 85, 86, 88];

export class Ambient {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private musicTone!: BiquadFilterNode;
  private sfx!: GainNode;
  private reverb!: ConvolverNode;
  private echo!: DelayNode;
  private water!: GainNode;
  private timer = 0;
  private nextChord = 0;
  private chordIndex = 0;
  private nextStep = 0;
  private step = 0;
  private current: readonly number[] = CHORDS[0]!;
  private on = false;
  private night = false;

  get enabled(): boolean {
    return this.on;
  }

  /** Must be called from a user gesture the first time. */
  start(): void {
    if (this.ctx === null) this.build();
    const ctx = this.ctx!;
    void ctx.resume();
    this.on = true;
    const t = ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0.9, t + 3);
    if (this.timer === 0) {
      this.nextChord = t + 0.1;
      this.nextStep = t + 2.5;
      this.timer = window.setInterval(() => this.schedule(), 120);
    }
  }

  stop(): void {
    if (this.ctx === null) return;
    this.on = false;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0, t + 0.8);
    window.clearInterval(this.timer);
    this.timer = 0;
    const ctx = this.ctx;
    window.setTimeout(() => { if (!this.on) void ctx.suspend(); }, 1000);
  }

  setNight(night: boolean): void {
    this.night = night;
    if (this.ctx === null) return;
    const t = this.ctx.currentTime;
    this.musicTone.frequency.setTargetAtTime(night ? 1300 : 5200, t, 1.5);
  }

  // ---------- sound effects ----------
  drop(): void {
    this.blip(mtof(pick([81, 83, 86, 88])), 0.22, 'triangle', 0.05, 0.6);
  }

  eat(): void {
    this.blip(mtof(pick(MELODY) + 12), 0.08, 'sine', 0.025, 1.5);
  }

  bubble(): void {
    if (!this.on || this.ctx === null) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    const f = 300 + Math.random() * 500;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 2.6, t + 0.07);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.02, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 0.12);
  }

  chest(): void {
    if (!this.on || this.ctx === null) return;
    const notes = [74, 78, 81, 85, 88];
    notes.forEach((n, i) => {
      window.setTimeout(() => this.blip(mtof(n), 0.5, 'square', 0.022, 0), i * 110);
    });
  }

  // ---------- internals ----------
  private build(): void {
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    this.master.connect(comp).connect(ctx.destination);

    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(5.5);
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    this.reverb.connect(wet).connect(this.master);

    this.echo = ctx.createDelay(2);
    this.echo.delayTime.value = 0.72;
    const fb = ctx.createGain();
    fb.gain.value = 0.42;
    const echoTone = ctx.createBiquadFilter();
    echoTone.type = 'lowpass';
    echoTone.frequency.value = 2400;
    this.echo.connect(echoTone).connect(fb).connect(this.echo);
    const echoOut = ctx.createGain();
    echoOut.gain.value = 0.5;
    echoTone.connect(echoOut);
    echoOut.connect(this.master);
    echoOut.connect(this.reverb);

    this.musicTone = ctx.createBiquadFilter();
    this.musicTone.type = 'lowpass';
    this.musicTone.frequency.value = this.night ? 1300 : 5200;
    this.music = ctx.createGain();
    this.music.gain.value = 0.8;
    this.music.connect(this.musicTone);
    this.musicTone.connect(this.master);
    this.musicTone.connect(this.reverb);

    this.sfx = ctx.createGain();
    this.sfx.gain.value = 1;
    this.sfx.connect(this.master);
    this.sfx.connect(this.reverb);

    // water: looping pink-ish noise through a slowly breathing band-pass
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b = 0;
      for (let i = 0; i < len; i++) {
        b = 0.97 * b + 0.03 * (Math.random() * 2 - 1);
        d[i] = b * 3;
      }
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 520;
    bp.Q.value = 0.6;
    this.water = ctx.createGain();
    this.water.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = 0.025;
    lfo.connect(lfoAmt).connect(this.water.gain);
    const lfo2 = ctx.createOscillator();
    lfo2.frequency.value = 0.043;
    const lfo2Amt = ctx.createGain();
    lfo2Amt.gain.value = 220;
    lfo2.connect(lfo2Amt).connect(bp.frequency);
    noise.connect(bp).connect(this.water).connect(this.master);
    this.water.connect(this.reverb);
    noise.start();
    lfo.start();
    lfo2.start();
  }

  private impulse(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const k = i / len;
        lp = lp * 0.6 + (Math.random() * 2 - 1) * 0.4;
        d[i] = lp * (1 - k) ** 2.6;
      }
    }
    return buf;
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (ctx === null || !this.on) return;
    const ahead = ctx.currentTime + 0.6;
    const chordLen = 9.6;
    while (this.nextChord < ahead) {
      this.current = CHORDS[this.chordIndex % CHORDS.length]!;
      this.pad(this.current, this.nextChord, chordLen);
      this.bass(this.current[0]! - 12, this.nextChord, chordLen);
      if (this.chordIndex % 4 === 3) this.arp(this.current, this.nextChord + chordLen * 0.5);
      this.chordIndex++;
      this.nextChord += chordLen;
    }
    const stepLen = 0.6;
    while (this.nextStep < ahead) {
      const density = this.night ? 0.16 : 0.27;
      const strong = this.step % 4 === 0;
      if (Math.random() < (strong ? density * 1.6 : density)) {
        const tones = this.current.map((n) => n + 12).filter((n) => n >= 66);
        const pool = [...MELODY, ...tones, ...tones];
        this.bell(mtof(pick(pool)), this.nextStep + (Math.random() - 0.5) * 0.03);
      }
      this.step++;
      this.nextStep += stepLen;
    }
  }

  private pad(notes: readonly number[], t: number, len: number): void {
    const ctx = this.ctx!;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.8;
    filter.frequency.setValueAtTime(380, t);
    filter.frequency.linearRampToValueAtTime(1100, t + len * 0.5);
    filter.frequency.linearRampToValueAtTime(520, t + len + 4);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.06, t + 3.5);
    env.gain.setValueAtTime(0.06, t + len);
    env.gain.linearRampToValueAtTime(0, t + len + 5);
    filter.connect(env).connect(this.music);
    for (const n of notes) {
      for (const det of [-9, 7]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = mtof(n);
        o.detune.value = det + (Math.random() - 0.5) * 4;
        const g = ctx.createGain();
        g.gain.value = 0.35 / notes.length;
        o.connect(g).connect(filter);
        o.start(t);
        o.stop(t + len + 5.2);
      }
    }
  }

  private bass(n: number, t: number, len: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = mtof(n);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16, t + 2.5);
    g.gain.setValueAtTime(0.16, t + len - 0.5);
    g.gain.linearRampToValueAtTime(0, t + len + 2);
    o.connect(g).connect(this.music);
    o.start(t);
    o.stop(t + len + 2.2);
  }

  private bell(freq: number, t: number): void {
    const ctx = this.ctx!;
    // soft square (the 8-bit nod) plus a sine shimmer an octave up
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(2600, t);
    f.frequency.exponentialRampToValueAtTime(700, t + 1.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    const sq = ctx.createOscillator();
    sq.type = 'square';
    sq.frequency.value = freq;
    const si = ctx.createOscillator();
    si.type = 'sine';
    si.frequency.value = freq * 2;
    const sg = ctx.createGain();
    sg.gain.value = 0.6;
    sq.connect(f);
    si.connect(sg).connect(f);
    f.connect(g);
    g.connect(this.music);
    g.connect(this.echo);
    sq.start(t);
    si.start(t);
    sq.stop(t + 2);
    si.stop(t + 2);
  }

  private arp(notes: readonly number[], t: number): void {
    const seq = [...notes.slice(1), notes[1]! + 12, notes[2]! + 12];
    seq.forEach((n, i) => this.bellAt(mtof(n + 12), t + i * 0.15));
  }

  private bellAt(freq: number, t: number): void {
    this.bell(freq, t);
  }

  private blip(freq: number, dur: number, type: OscillatorType, vol: number, slide: number): void {
    if (!this.on || this.ctx === null) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide > 0) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}
