// The OpenVFX sounds as recipes for the built-in synthesiser (hosts/sound.ts), and the small kit of Web Audio
// nodes they are built from. Kept apart from the synthesiser so each file stays short. Nothing here touches window,
// document or AudioContext until a recipe is built.
import { hash01 } from '../../core/rng.ts';
import type { Expression } from './mix.ts';
import type { SoundName } from '../../core/types.ts';

// ---------------------------------------------------------------- envelope and sweep shapes (time s in seconds)

type Fn = (s: number) => number;

export function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

/** 0 to 1 along a smooth S between a and b seconds. */
function ease(s: number, a: number, b: number): number {
  const x = clamp01((s - a) / (b - a));
  return x * x * (3 - 2 * x);
}

/** 1 until b, then an exponential fall of steepness k that lands on exactly 0 at `end`. */
function fall(s: number, b: number, end: number, k: number): number {
  if (s <= b) return 1;
  if (s >= end) return 0;
  const e = Math.exp(-k);
  return (Math.exp((-k * (s - b)) / (end - b)) - e) / (1 - e);
}

/** A struck sound: smooth rise over `a` seconds, then fall(k) to exactly 0 at `end`. */
function strike(s: number, a: number, end: number, k: number): number {
  return s <= 0 || s >= end ? 0 : ease(s, 0, a) * fall(s, a, end, k);
}

/** A swelled sound: smooth rise to a, level to b, smooth fall to 0 at `end`. */
function swell(s: number, a: number, b: number, end: number): number {
  return s <= 0 || s >= end ? 0 : ease(s, 0, a) * (1 - ease(s, b, end));
}

/** Exponential glide from f0 to f1 over d seconds. bend > 1 makes most of the move early, < 1 late. */
function glide(s: number, d: number, f0: number, f1: number, bend = 1): number {
  const x = 1 - Math.pow(1 - clamp01(s / d), bend);
  return f0 * Math.pow(f1 / f0, x);
}

// ---------------------------------------------------------------- the voice builder

/** Lines are drawn into small buffers at this rate and played into AudioParams: 0.125 ms resolution. */
const CURVE_RATE = 8000;

/**
 * 'once' plays the sound and ends. 'hold' plays up to the recipe's hold point and stays there (rain, a hum).
 * 'repeat' plays the whole sound again every period. Both loop forms are sample-accurate and need no timers.
 */
export type Mode = 'once' | 'hold' | 'repeat';

interface KitSetup {
  ctx: BaseAudioContext;
  t: number;
  pitch: number;
  len: number;
  mode: Mode;
  /** Hold point in seconds ('hold') or period in seconds ('repeat'). */
  mark: number;
  out: AudioNode;
  noise: AudioBuffer;
  motion: Expression;
  detail: boolean;
  curves: Map<number, Float32Array<ArrayBuffer>>;
  stableMix: boolean;
}

/** Builds one voice's nodes. Every frequency given to it is in Hz at pitch 1 and is scaled by the event's pitch. */
export class Kit {
  readonly ctx: BaseAudioContext;
  readonly t: number;
  readonly p: number;
  readonly len: number;
  readonly mode: Mode;
  readonly mark: number;
  readonly out: AudioNode;
  readonly nodes: AudioNode[] = [];
  readonly sources: AudioScheduledSourceNode[] = [];
  private readonly noiseBuf: AudioBuffer;
  readonly motion: Expression;
  readonly detail: boolean;
  private readonly curves: Map<number, Float32Array<ArrayBuffer>>;
  private readonly stableMix: boolean;
  private readonly layers: AudioNode[] = [];
  private noiseCount = 0;
  private readonly noiseTrim: number;

  constructor(o: KitSetup) {
    this.ctx = o.ctx;
    this.t = o.t;
    this.p = o.pitch;
    this.len = o.len;
    this.mode = o.mode;
    this.mark = o.mark;
    this.out = o.out;
    this.noiseBuf = o.noise;
    this.motion = o.motion;
    this.detail = o.detail;
    this.curves = o.curves;
    this.stableMix = o.stableMix;
    this.noiseTrim = Math.min(1, 1 / Math.sqrt(o.pitch));
  }

  private keep<T extends AudioNode>(node: T): T {
    this.nodes.push(node);
    return node;
  }

  private run<T extends AudioScheduledSourceNode>(node: T, offset?: number): T {
    this.keep(node);
    this.sources.push(node);
    if (offset !== undefined && node instanceof AudioBufferSourceNode) node.start(this.t, offset);
    else node.start(this.t);
    if (this.mode === 'once') node.stop(this.t + this.len + 0.05);
    return node;
  }

  /**
   * A value over time, as an audio signal to connect into an AudioParam. Once: the function over the sound's length.
   * Hold: the function up to the hold point, then its value there for ever. Repeat: the function, looped every period.
   */
  line(fn: Fn): AudioBufferSourceNode {
    const { len, mode, mark } = this;
    const held = Math.max(1, Math.round(mark * CURVE_RATE));
    const n = mode === 'hold' ? held + 16 : mode === 'repeat' ? Math.max(2, Math.round(mark * CURVE_RATE)) : Math.ceil(len * CURVE_RATE) + 1;
    const buf = this.ctx.createBuffer(1, n, CURVE_RATE);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i += 1) {
      const s = (mode === 'hold' ? Math.min(i, held) : i) / CURVE_RATE;
      d[i] = fn(Math.min(s, len));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    if (mode !== 'once') {
      src.loop = true;
      if (mode === 'hold') {
        src.loopStart = held / CURVE_RATE;
        src.loopEnd = n / CURVE_RATE;
      }
    }
    return this.run(src);
  }

  /** One-shots need no looping control source. Schedule the same 8 kHz envelope on the parameter. */
  private automate(param: AudioParam, fn: Fn, seconds: number): void {
    const n = Math.max(1, Math.ceil(seconds * CURVE_RATE));
    const values = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) values[i] = fn(seconds * i / n);
    param.setValueCurveAtTime(values, this.t, seconds);
  }

  /** Set an AudioParam to a constant, or drive it with a line. */
  set(param: AudioParam, v: number | Fn, scale = 1): void {
    if (typeof v === 'number') {
      param.value = v * scale;
      return;
    }
    if (this.mode === 'once') {
      this.automate(param, (s) => v(s) * scale, this.len);
      return;
    }
    param.value = 0;
    this.line(scale === 1 ? v : (s) => v(s) * scale).connect(param);
  }

  osc(type: OscillatorType, f: number | Fn): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type;
    this.set(o.frequency, f, this.p);
    return this.run(o);
  }

  /** The shared noise buffer, entered at a point fixed by the event id so repeats differ but replays match. */
  private source(): AudioBufferSourceNode {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const offset = hash01(this.motion.seed, this.noiseCount) * this.noiseBuf.duration;
    this.noiseCount += 1;
    return this.run(src, offset);
  }

  /**
   * White noise for filtering. Above pitch 1 it is scaled by 1 / sqrt(pitch): the filters move with the pitch, and a
   * band of noise an octave up is twice as wide, so without this a high-pitched whoosh would be 3 dB louder. Not
   * boosted below pitch 1, where high-passed layers already gain level.
   */
  noise(): AudioNode {
    const g = this.keep(this.ctx.createGain());
    g.gain.value = this.noiseTrim;
    return this.source().connect(g);
  }

  /**
   * Sparse random clicks, about `perSecond` of them, of random height: the shared noise through a threshold.
   * Through a resonant filter they become raindrops, sparks or debris.
   */
  crackle(perSecond: number): AudioNode {
    const pass = Math.min(0.5, perSecond / this.ctx.sampleRate);
    const key = Math.round(pass * 1e7);
    let curve = this.curves.get(key);
    if (!curve) {
      const size = 16385;
      curve = new Float32Array(size);
      const edge = 1 - pass;
      for (let i = 0; i < size; i += 1) {
        const x = (i / (size - 1)) * 2 - 1;
        const over = Math.max(0, Math.abs(x) - edge) / pass;
        curve[i] = Math.sign(x) * over * over;
      }
      this.curves.set(key, curve);
    }
    const shaper = this.keep(this.ctx.createWaveShaper());
    shaper.curve = curve;
    const g = this.keep(this.ctx.createGain());
    g.gain.value = this.noiseTrim;
    return this.source().connect(shaper).connect(g);
  }

  filter(type: BiquadFilterType, f: number | Fn, q = 0.707): BiquadFilterNode {
    const b = this.keep(this.ctx.createBiquadFilter());
    b.type = type;
    this.set(b.frequency, f, this.p * this.motion.filter);
    b.Q.value = q;
    return b;
  }

  amp(g: number | Fn): GainNode {
    const n = this.keep(this.ctx.createGain());
    this.set(n.gain, g);
    return n;
  }

  /** A sine LFO of `hz` (not pitch-scaled) and `depth`, added to a param: vibrato on detune, a swirl on a filter. */
  wobble(param: AudioParam, hz: number | Fn, depth: number): void {
    const o = this.ctx.createOscillator();
    this.set(o.frequency, hz);
    this.run(o);
    const g = this.keep(this.ctx.createGain());
    g.gain.value = depth;
    o.connect(g).connect(param);
  }

  /** Tremolo: a gain that swings between 1 - 2 * depth and 1 at `hz`. */
  trem(hz: number | Fn, depth: number): GainNode {
    const g = this.keep(this.ctx.createGain());
    g.gain.value = 1 - depth;
    this.wobble(g.gain, hz, depth);
    return g;
  }

  /** A short strike of band-limited noise. For a swell it marks the passing edge, not the start. */
  edge(hz: number, level: number, at = 0.002): void {
    const offset = at * this.motion.timing;
    const amp = this.keep(this.ctx.createGain());
    const env = (s: number): number => level * this.motion.edge * strike(s - offset, 0.003, 0.021, 4);
    if (this.mode === 'repeat') this.set(amp.gain, env);
    else this.automate(amp.gain, env, offset + 0.022);
    this.chain(this.noise(), this.filter('bandpass', hz * this.motion.edge, 1.15), amp);
  }

  /** A delayed resonant return: positive Hz rings, negative Hz selects a band of air instead. */
  tail(hz: number, level: number, at: number, rise = 0.018): void {
    if (!this.detail) return;
    const offset = at * this.motion.timing;
    const amp = this.amp((s) => level * this.motion.decay * strike(s - offset, rise, this.len - offset, 2.8));
    if (hz > 0) this.chain(this.osc('sine', hz), amp);
    else this.chain(this.noise(), this.filter('bandpass', -hz, 1.6), this.filter('lowpass', -hz * 1.8), amp);
  }

  /** Connect nodes in series and the last one into the voice. */
  chain(...nodes: AudioNode[]): void {
    let prev: AudioNode | null = null;
    for (const node of nodes) {
      if (prev) prev.connect(node);
      prev = node;
    }
    if (prev) {
      if (this.stableMix) this.layers.push(prev);
      else prev.connect(this.out);
    }
  }

  /** Finish the voice, using a fixed two-input tree when repeatable summation is requested. */
  finish(): void {
    if (!this.stableMix) return;
    let level = this.layers;
    while (level.length > 1) {
      const next: AudioNode[] = [];
      for (let i = 0; i < level.length; i += 2) {
        const first = level[i];
        const second = level[i + 1];
        if (!second) {
          if (first) next.push(first);
          continue;
        }
        const sum = this.keep(this.ctx.createGain());
        sum.gain.value = 1;
        first?.connect(sum);
        second.connect(sum);
        next.push(sum);
      }
      level = next;
    }
    level[0]?.connect(this.out);
  }
}

// ---------------------------------------------------------------- sound recipes

export interface Recipe {
  /** One-shot length in seconds: every envelope reaches exactly 0 by then. */
  len: number;
  /** Voice gain at volume 1, set by measurement (tools/sound-check.mjs) so peaks stay under full scale. */
  level: number;
  /** Looping form: hold at this many seconds in, or repeat every this many seconds. Exactly one is set. */
  hold?: number;
  every?: number;
  build(k: Kit): void;
}

export const RECIPES: Record<SoundName, Recipe> = {
  // A punch landing: a dropping thump, a knock and a band of noise for the slap.
  hit: {
    len: 0.18, level: 0.43, every: 0.3,
    build(k) {
      k.edge(3900, 0.72);
      k.tail(-730, 0.56, 0.024);
      if (k.detail) k.chain(k.osc('sine', 820), k.amp((s) => 0.14 * strike(s - 0.012, 0.004, 0.08, 3)));
      k.chain(k.osc('triangle', (s) => glide(s, 0.06, 240, 105, 1.5)), k.amp((s) => strike(s, 0.008, 0.18, 6)));
      k.chain(k.osc('sine', (s) => glide(s, 0.05, 520, 140, 2)), k.amp((s) => 0.5 * strike(s, 0.008, 0.08, 5)));
      k.chain(k.noise(), k.filter('bandpass', (s) => glide(s, 0.08, 3000, 900), 0.8), k.amp((s) => 0.9 * strike(s, 0.008, 0.12, 8)));
    },
  },

  // A big blow: sub drop, body and a low crunch.
  heavy: {
    len: 0.5, level: 0.5, every: 0.7,
    build(k) {
      k.edge(1800, 0.52);
      k.tail(-410, 0.85, 0.045);
      if (k.detail) k.chain(k.osc('sine', 385), k.amp((s) => 0.18 * strike(s - 0.018, 0.005, 0.16, 4)));
      k.chain(k.osc('sine', (s) => glide(s, 0.25, 123, 42, 2.4)), k.amp((s) => k.motion.weight * strike(s, 0.012, 0.5, 3.2)));
      k.chain(k.osc('triangle', (s) => glide(s, 0.12, 330, 80, 1.5)), k.amp((s) => 0.45 * strike(s, 0.008, 0.25, 6)));
      k.chain(k.noise(), k.filter('lowpass', (s) => glide(s, 0.3, 2000, 220, 1.5), 1), k.amp((s) => 0.8 * strike(s, 0.008, 0.4, 6)));
    },
  },

  // A boom that falls to a rumble, with debris crackling in it.
  explosion: {
    len: 1.7, level: 0.5, every: 2.6,
    build(k) {
      k.edge(3400, 0.73);
      k.tail(-360, 1.05, 0.14, 0.09);
      k.chain(k.osc('sine', (s) => glide(s, 0.6, 94, 32, 2)), k.amp((s) => 0.94 * k.motion.weight * strike(s, 0.016, 1.35, 3.6)));
      k.chain(k.noise(), k.filter('lowpass', (s) => glide(s, 1.2, 2600, 150, 2), 0.8), k.filter('lowpass', (s) => glide(s, 1.2, 3200, 400, 2), 0.5), k.amp((s) => strike(s, 0.008, 1.7, 3.6)));
      if (k.detail) k.chain(k.crackle(220), k.filter('bandpass', 900, 1), k.filter('lowpass', 2000, 0.7), k.amp((s) => 1.7 * strike(s, 0.055, 1.35, 2.7)));
    },
  },

  // An electric discharge: a buzzing square, a falling arc and bright crackle. Held, it is a live wire.
  zap: {
    len: 0.3, level: 0.69, hold: 0.06,
    build(k) {
      k.edge(6300, 0.6);
      k.tail(-1350, 0.42, 0.022);
      const buzz = k.osc('square', (s) => glide(s, 0.3, 140, 90));
      k.chain(buzz, k.filter('highpass', 1500, 0.7), k.trem(60, 0.4), k.amp((s) => 0.6 * strike(s, 0.008, 0.3, 3)));
      k.chain(k.osc('sawtooth', (s) => glide(s, 0.2, 3200, 900, 1.5)), k.filter('highpass', 1200, 0.7), k.amp((s) => 0.4 * strike(s, 0.008, 0.2, 4)));
      k.chain(k.crackle(1200), k.filter('highpass', 2500, 0.7), k.amp((s) => strike(s, 0.008, 0.3, 2.5)));
      k.chain(k.noise(), k.filter('highpass', 5000, 0.7), k.amp((s) => 0.3 * strike(s, 0.008, 0.2, 5)));
    },
  },

  // A crack, then a long low rumble that rolls.
  thunder: {
    len: 1.8, level: 1.04, every: 3.4,
    build(k) {
      k.edge(3000, 0.64);
      k.tail(-570, 0.42, 0.21, 0.05);
      k.chain(k.noise(), k.filter('bandpass', 1600, 0.7), k.filter('lowpass', 2800, 0.7), k.amp((s) => 0.35 * strike(s, 0.008, 0.3, 7)));
      if (k.detail) k.chain(k.crackle(300), k.filter('bandpass', 1100, 1), k.filter('lowpass', 2200, 0.7), k.amp((s) => 0.85 * strike(s, 0.02, 0.6, 4)));
      const roll = (s: number): number => strike(s, 0.06, 1.8, 2.6) * (0.78 + 0.22 * Math.sin(17 * s + 0.6) * Math.sin(5.3 * s + 0.2));
      k.chain(k.noise(), k.filter('lowpass', 280, 0.9), k.filter('lowpass', 420, 0.7), k.amp(roll));
      k.chain(k.osc('sine', (s) => glide(s, 1.5, 55, 35)), k.amp((s) => 0.5 * k.motion.weight * strike(s, 0.03, 1.6, 2.5)));
    },
  },

  // Air rushing past: band-passed noise that swells and sweeps up then down. Held, it is wind.
  whoosh: {
    len: 0.45, level: 1.04, hold: 0.18,
    build(k) {
      k.edge(4250, 0.23, 0.145);
      k.tail(-850, 0.52, 0.13, 0.09);
      if (k.detail) k.chain(k.noise(), k.filter('bandpass', (s) => glide(s, 0.34, 5500, 1200), 3), k.amp((s) => 0.32 * swell(s, 0.1, 0.12, 0.32)));
      const bp = k.filter('bandpass', (s) => 380 + 1500 * swell(s, 0.18, 0.18, 0.45), 1.4);
      k.wobble(bp.detune, 0.5, 250);
      k.chain(k.noise(), bp, k.filter('lowpass', 2600, 0.7), k.amp((s) => swell(s, 0.17, 0.19, 0.45)));
      k.chain(k.noise(), k.filter('lowpass', 600, 0.7), k.amp((s) => 0.35 * swell(s, 0.17, 0.19, 0.45)));
    },
  },

  // A blade: a fast, high, falling swish with a faint metallic ring.
  slash: {
    len: 0.24, level: 0.83, every: 0.4,
    build(k) {
      k.edge(4800, 0.42);
      k.tail(-1050, 0.4, 0.025);
      k.chain(k.noise(), k.filter('bandpass', (s) => glide(s, 0.16, 7500, 2000, 1.2), 2.2), k.amp((s) => strike(s, 0.012, 0.24, 5)));
      k.chain(k.noise(), k.filter('highpass', 6000, 0.7), k.amp((s) => 0.35 * strike(s, 0.008, 0.1, 5)));
      k.chain(k.osc('sine', 3170), k.amp((s) => 0.1 * strike(s, 0.01, 0.24, 4)));
      if (k.detail) k.chain(k.osc('sine', 4790), k.amp((s) => 0.07 * strike(s, 0.01, 0.2, 4)));
    },
  },

  // A shot leaving: a falling square "pew" with a puff of air.
  shoot: {
    len: 0.2, level: 0.63, every: 0.22,
    build(k) {
      k.edge(3300, 0.42);
      k.tail(-680, 0.44, 0.038);
      k.chain(k.osc('square', (s) => glide(s, 0.18, 1400, 170, 1.4)), k.filter('lowpass', 5000, 0.7), k.amp((s) => 0.5 * strike(s, 0.008, 0.2, 3.5)));
      k.chain(k.osc('sine', (s) => glide(s, 0.18, 2800, 340, 1.4)), k.amp((s) => 0.35 * strike(s, 0.008, 0.18, 4)));
      k.chain(k.noise(), k.filter('bandpass', 2400, 0.9), k.amp((s) => 0.5 * strike(s, 0.008, 0.06, 4)));
    },
  },

  // A coin: two bright square notes, B5 then E6.
  coin: {
    len: 0.4, level: 0.32, every: 0.55,
    build(k) {
      k.edge(6100, 0.42);
      k.tail(3968, 0.21, 0.074, 0.006);
      const note = (s: number): number => (s < 0.075 ? 987.77 : 1318.51);
      const env = (s: number): number =>
        (s < 0.075 ? ease(s, 0, 0.008) * (1 - (0.25 * s) / 0.075) : 0.75 + 0.25 * ease(s, 0.075, 0.081)) * fall(s, 0.09, 0.4, 3.5);
      k.chain(k.osc('square', note), k.filter('lowpass', 7000, 0.7), k.amp((s) => 0.5 * env(s)));
      if (k.detail) k.chain(k.osc('sine', (s) => note(s) * 2), k.amp((s) => 0.2 * env(s)));
    },
  },

  // Glitter: quick bell pings climbing a pentatonic scale.
  sparkle: {
    len: 0.7, level: 0.69, every: 0.9,
    build(k) {
      k.edge(5200, 0.13);
      k.tail(1174.66, 0.12, 0.055);
      const notes = [1567.98, 1760, 1975.53, 2349.32, 2637.02, 3135.96];
      const step = 0.075;
      const at = (s: number): number => Math.min(notes.length - 1, Math.floor(s / step));
      const f = (s: number): number => notes[at(s)] ?? 1567.98;
      const env = (s: number): number => {
        const i = at(s);
        const x = s - i * step;
        const end = i === notes.length - 1 ? 0.7 - i * step : step;
        return ease(x, 0, 0.008) * fall(x, 0.008, end, 4) * (1 - 0.06 * i);
      };
      k.chain(k.osc('sine', f), k.amp((s) => 0.6 * env(s)));
      k.chain(k.osc('sine', (s) => f(s) * 2.76), k.amp((s) => 0.15 * env(s)));
      k.chain(k.noise(), k.filter('highpass', 7000, 0.7), k.amp((s) => 0.05 * swell(s, 0.1, 0.4, 0.7)));
    },
  },

  // Healing: a soft major chord that builds upward note by note and glows. Held, it is a regeneration aura.
  heal: {
    len: 1.0, level: 0.46, hold: 0.55,
    build(k) {
      k.edge(1250, 0.12, 0.03);
      k.tail(264.2, 0.23, 0.045, 0.12);
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((f, i) => {
        const at = i * 0.09;
        const o = k.osc('sine', (s) => f * (1 + 0.02 * ease(s, 0, 1)));
        k.wobble(o.detune, 5.5, 7);
        k.chain(o, k.amp((s) => 0.3 * ease(s, at, at + 0.06) * (1 - ease(s, 0.6, 1))));
      });
      if (k.detail) k.chain(k.osc('triangle', 2093), k.amp((s) => 0.05 * ease(s, 0.27, 0.4) * (1 - ease(s, 0.6, 1))));
    },
  },

  // A force field going up: detuned saws through a resonant sweep, with a shimmering top. Held, it hums.
  shield: {
    len: 0.6, level: 0.9, hold: 0.2,
    build(k) {
      k.edge(3800, 0.24);
      k.tail(392, 0.17, 0.045);
      const bp = k.filter('bandpass', (s) => 500 + 1500 * swell(s, 0.12, 0.12, 0.6), 4);
      k.osc('sawtooth', 196).connect(bp);
      k.osc('sawtooth', 197.6).connect(bp);
      k.chain(bp, k.amp((s) => swell(s, 0.03, 0.15, 0.6)));
      const top = k.osc('sine', 784);
      k.wobble(top.detune, 9, 25);
      k.chain(top, k.amp((s) => 0.25 * swell(s, 0.03, 0.15, 0.6)));
    },
  },

  // A rift: a low drone through a swirling filter over a sub, with two bands of air swirling against each other.
  // Held, it stays open. (No detuned pairs: their slow beating would pump the level of the held loop.)
  portal: {
    len: 1.1, level: 0.61, hold: 0.45,
    build(k) {
      k.edge(1600, 0.16, 0.12);
      k.tail(-2600, 0.23, 0.19, 0.15);
      const env = (s: number): number => swell(s, 0.35, 0.6, 1.1);
      const drone = k.osc('sawtooth', 110);
      k.wobble(drone.detune, 0.3, 15);
      const lp = k.filter('lowpass', 700, 1.2);
      k.wobble(lp.detune, 0.7, 300);
      k.chain(drone, lp, k.amp((s) => 0.5 * env(s)));
      k.chain(k.osc('sine', 55), k.amp((s) => 0.3 * k.motion.weight * env(s)));
      for (const way of [1, -1]) {
        const air = k.filter('bandpass', 1200, 4);
        k.wobble(air.detune, 0.45, 700 * way);
        k.chain(k.noise(), air, k.amp((s) => 0.35 * env(s)));
      }
    },
  },

  // Rain: a hiss with drops ticking through it. Held, it keeps raining.
  rain: {
    len: 0.9, level: 1.59, hold: 0.3,
    build(k) {
      k.edge(2700, 0.12, 0.065);
      k.tail(-520, 0.35, 0.045, 0.21);
      const env = (s: number): number => swell(s, 0.15, 0.6, 0.9);
      k.chain(k.noise(), k.filter('highpass', 1800, 0.6), k.filter('lowpass', 8000, 0.6), k.amp((s) => 0.18 * env(s)));
      k.chain(k.crackle(60), k.filter('bandpass', 3400, 2.5), k.amp((s) => env(s)));
      if (k.detail) k.chain(k.crackle(35), k.filter('bandpass', 1500, 4), k.amp((s) => 0.8 * env(s)));
    },
  },

  // Power rising: a saw gliding up with an opening filter and a noise riser.
  rise: {
    len: 0.85, level: 0.68, every: 1.1,
    build(k) {
      k.edge(3800, 0.19, 0.66);
      k.tail(-1200, 0.28, 0.37, 0.23);
      const o = k.osc('sawtooth', (s) => glide(s, 0.8, 180, 1150, 0.8));
      k.wobble(o.detune, 7, 12);
      const env = (s: number): number => ease(s, 0, 0.6) * (1 - ease(s, 0.72, 0.85));
      k.chain(o, k.filter('lowpass', (s) => glide(s, 0.8, 600, 4500, 0.8), 2), k.amp((s) => 0.55 * env(s)));
      k.chain(k.noise(), k.filter('bandpass', (s) => glide(s, 0.8, 500, 6000), 2.5), k.amp((s) => 0.5 * env(s)));
    },
  },

  // A bubble popping: a quick upward blip and a tiny click.
  pop: {
    len: 0.1, level: 0.42, every: 0.3,
    build(k) {
      k.edge(4200, 0.3);
      k.tail(1870, 0.21, 0.016, 0.004);
      k.chain(k.osc('sine', (s) => glide(s, 0.03, 380, 1250)), k.amp((s) => strike(s, 0.008, 0.1, 5)));
      k.chain(k.noise(), k.filter('bandpass', 3500, 1.2), k.amp((s) => 0.4 * strike(s, 0.008, 0.04, 4)));
    },
  },

  // Energy building: a buzzing tone climbing, a filter opening and a tremolo speeding up. Held, it waits charged.
  charge: {
    len: 0.95, level: 0.7, hold: 0.8,
    build(k) {
      k.edge(3100, 0.23, 0.05);
      k.tail(-1250, 0.38, 0.19, 0.4);
      const f = (s: number): number => glide(s, 0.8, 110, 560);
      const lp = k.filter('lowpass', (s) => glide(s, 0.8, 300, 3200), 5);
      k.osc('sawtooth', f).connect(lp);
      k.osc('square', (s) => f(s) * 0.5).connect(k.amp(0.4)).connect(lp);
      const env = (s: number): number => (0.15 + 0.85 * ease(s, 0, 0.8)) * ease(s, 0, 0.02) * (1 - ease(s, 0.82, 0.95));
      k.chain(lp, k.trem((s) => glide(s, 0.8, 5, 22), 0.35), k.amp((s) => 0.6 * env(s)));
      k.chain(k.noise(), k.filter('bandpass', (s) => f(s) * 6, 8), k.amp((s) => 0.25 * env(s)));
    },
  },

  // A wide resonant sweep for wipes and transitions.
  sweep: {
    len: 0.6, level: 1.15, every: 0.8,
    build(k) {
      k.edge(3600, 0.2, 0.27);
      k.tail(-850, 0.36, 0.16, 0.13);
      const env = (s: number): number => swell(s, 0.25, 0.32, 0.6);
      k.chain(k.noise(), k.filter('bandpass', (s) => glide(s, 0.55, 220, 4200), 5), k.amp(env));
      k.chain(k.noise(), k.filter('lowpass', (s) => glide(s, 0.55, 300, 2500), 0.7), k.amp((s) => 0.4 * env(s)));
      k.chain(k.osc('sine', (s) => glide(s, 0.55, 160, 640)), k.amp((s) => 0.18 * env(s)));
    },
  },

  // One struck bell: the inharmonic partial dies first, leaving the fundamental ringing.
  chime: {
    len: 0.82, level: 0.4, every: 1,
    build(k) {
      k.edge(4600, 0.24);
      k.tail(1320, 0.24, 0.024);
      k.chain(k.osc('sine', 880), k.amp((s) => 0.85 * strike(s, 0.009, k.len, 3.8)));
      k.chain(k.osc('sine', 2372), k.amp((s) => 0.4 * strike(s, 0.008, 0.36, 4)));
    },
  },

  // Three springy steps up to an octave, the last note held a little longer.
  pickup: {
    len: 0.32, level: 0.43, every: 0.46,
    build(k) {
      k.edge(3200, 0.28);
      k.tail(2093, 0.22, 0.13);
      for (const [at, hz] of [[0, 523], [0.058, 784], [0.116, 1046]] as const) {
        const t = at * k.motion.timing;
        k.chain(k.osc('triangle', hz), k.amp((s) => strike(s - t, 0.009, at ? 0.18 : 0.11, 4)));
      }
    },
  },

  // A high chord blooming into a flutter rather than a sequence of struck notes.
  shimmer: {
    len: 0.74, level: 0.34, every: 0.88,
    build(k) {
      k.edge(6100, 0.14, 0.12);
      k.tail(-5500, 0.38, 0.08, 0.24);
      const flutter = k.trem(9, 0.24);
      for (const hz of [1568, 1976, 2350, 2362]) k.osc('sine', hz).connect(flutter);
      k.chain(flutter, k.amp((s) => 0.42 * swell(s, 0.16, 0.26, k.len)));
    },
  },

  // Switch down and spring back: two dry knocks at different pitches.
  click: {
    len: 0.12, level: 0.52, every: 0.25,
    build(k) {
      k.edge(3700, 0.64);
      k.tail(1180, 0.19, 0.029, 0.004);
      k.chain(k.osc('triangle', 780), k.amp((s) => strike(s, 0.007, 0.045, 5)));
      k.chain(k.osc('triangle', 460), k.amp((s) => 0.66 * strike(s - 0.026, 0.006, 0.064, 5)));
    },
  },

  // A thin, single metal tooth with a short bright ring.
  tick: {
    len: 0.105, level: 0.45, every: 0.5,
    build(k) {
      k.edge(6600, 0.38);
      k.tail(4110, 0.23, 0.008, 0.004);
      k.chain(k.osc('sine', 2680), k.amp((s) => strike(s, 0.008, k.len, 7)));
    },
  },

  // Heel first, then a quieter scuff as the sole rolls onto the ground.
  step: {
    len: 0.26, level: 0.5, every: 0.44,
    build(k) {
      k.edge(1250, 0.54);
      k.tail(-830, 0.55, 0.076, 0.035);
      k.chain(k.osc('triangle', (s) => glide(s, 0.085, 148, 74, 2)), k.amp((s) => 0.86 * k.motion.weight * strike(s, 0.011, 0.16, 5)));
      k.chain(k.noise(), k.filter('bandpass', 1750, 0.95), k.amp((s) => 0.63 * strike(s - 0.053, 0.035, 0.19, 3)));
    },
  },

  // A hollow bass drum with a long low resonance and no scattering debris.
  boom: {
    len: 0.86, level: 0.5, every: 1.6,
    build(k) {
      k.edge(760, 0.43);
      k.tail(88, 0.26, 0.086, 0.055);
      k.chain(k.osc('sine', (s) => glide(s, 0.14, 158, 54, 3)), k.amp((s) => k.motion.weight * strike(s, 0.014, k.len, 3.7)));
      k.chain(k.osc('sine', 116), k.amp((s) => 0.38 * strike(s, 0.012, 0.32, 4)));
    },
  },

  // Water breaking outward: a low slap, a fan of spray and separate flecks falling back.
  splash: {
    len: 0.56, level: 0.63, every: 2,
    build(k) {
      k.edge(2300, 0.45);
      k.tail(-960, 0.68, 0.091, 0.12);
      k.chain(k.noise(), k.filter('lowpass', 940), k.amp((s) => 1.5 * strike(s, 0.014, 0.22, 4)));
      k.chain(k.noise(), k.filter('bandpass', (s) => glide(s, 0.38, 4800, 1300), 1.1), k.amp((s) => 0.9 * strike(s, 0.054, k.len, 3.8)));
      k.chain(k.crackle(170), k.filter('bandpass', 3600, 3), k.amp((s) => 1.4 * strike(s - 0.09, 0.09, 0.47, 2)));
    },
  },

  // Two round gulps, each rising as it breaks the surface.
  bubble: {
    len: 0.29, level: 0.4, every: 0.43,
    build(k) {
      k.edge(1680, 0.18, 0.032);
      k.tail(1060, 0.18, 0.135);
      k.chain(k.osc('sine', (s) => glide(s, 0.095, 215, 580, 0.68)), k.amp((s) => strike(s, 0.028, 0.14, 2.5)));
      k.chain(k.osc('sine', (s) => glide(s - 0.112, 0.08, 350, 960)), k.amp((s) => 0.74 * strike(s - 0.112, 0.021, 0.17, 3)));
    },
  },

  // One drop into a hollow vessel, with a high ping bending down to the rim tone.
  drip: {
    len: 0.24, level: 0.38, every: 0.69,
    build(k) {
      k.edge(5100, 0.32);
      k.tail(720, 0.38, 0.025);
      k.chain(k.osc('sine', (s) => glide(s, 0.059, 2180, 1020, 2)), k.amp((s) => strike(s, 0.008, k.len, 5.5)));
    },
  },

  // Running water: a broad rush with two narrow ripples moving through it.
  water: {
    len: 0.86, level: 0.78, hold: 0.29,
    build(k) {
      k.edge(2800, 0.15, 0.085);
      k.tail(-840, 0.48, 0.048, 0.21);
      const env = (s: number): number => swell(s, 0.12, 0.54, k.len);
      k.chain(k.noise(), k.filter('bandpass', 2050, 0.8), k.amp((s) => 0.65 * env(s)));
      for (const [hz, rate] of [[670, 3.7], [1170, 5.3]] as const) {
        const ripple = k.filter('bandpass', hz, 6);
        k.wobble(ripple.detune, rate, 520);
        k.chain(k.noise(), ripple, k.amp(env));
      }
    },
  },

  // A steady motor fundamental with a gently pulsing upper winding.
  hum: {
    len: 0.78, level: 0.32, hold: 0.25,
    build(k) {
      k.tail(330, 0.17, 0.06, 0.12);
      const env = (s: number): number => swell(s, 0.105, 0.53, k.len);
      k.chain(k.osc('sine', 110), k.amp((s) => 0.8 * k.motion.weight * env(s)));
      k.chain(k.osc('triangle', 220), k.trem(4, 0.22), k.amp((s) => 0.42 * k.motion.edge * env(s)));
    },
  },

  // Soft gust with a wandering narrow whistle over a low bed of air.
  wind: {
    len: 0.98, level: 0.86, hold: 0.36,
    build(k) {
      k.tail(-1050, 0.39, 0.12, 0.23);
      const env = (s: number): number => swell(s, 0.29, 0.48, k.len);
      const whistle = k.filter('bandpass', 720, 7);
      k.wobble(whistle.detune, 0.53, 420);
      k.chain(k.noise(), k.filter('lowpass', 960), k.amp((s) => env(s)));
      k.chain(k.noise(), whistle, k.amp((s) => 1.15 * k.motion.edge * env(s)));
    },
  },

  // Pressurised air venting: a bright jet that narrows and dies away.
  hiss: {
    len: 0.43, level: 0.48, hold: 0.09,
    build(k) {
      k.edge(7200, 0.32, 0.016);
      k.tail(-4700, 0.41, 0.055, 0.06);
      k.chain(k.noise(), k.filter('highpass', 4200), k.filter('lowpass', (s) => glide(s, k.len, 11300, 5200)),
        k.amp((s) => swell(s, 0.027, 0.108, k.len)));
    },
  },

  // A low fluttering flame with bright, irregular snaps over it.
  fire: {
    len: 0.88, level: 0.88, hold: 0.32,
    build(k) {
      k.tail(-420, 0.48, 0.08, 0.17);
      const env = (s: number): number => swell(s, 0.09, 0.55, k.len);
      k.chain(k.noise(), k.filter('lowpass', 870), k.trem(13, 0.19), k.amp((s) => 1.08 * env(s)));
      k.chain(k.crackle(95), k.filter('bandpass', 3100, 1.3), k.amp((s) => 1.55 * k.motion.edge * env(s)));
      if (k.detail) k.chain(k.crackle(34), k.filter('bandpass', 1200, 2), k.amp((s) => 2 * env(s)));
    },
  },
};

/** A sound's one-shot length in seconds, and how its looping form loops: held steady, or repeated every `period` seconds. */
export function describeSound(name: SoundName): { length: number; loop: 'hold' | 'repeat'; period: number | null } {
  const r = RECIPES[name];
  if (r.hold !== undefined) return { length: r.len, loop: 'hold', period: null };
  return { length: r.len, loop: 'repeat', period: Math.max(r.len, r.every ?? r.len) };
}
