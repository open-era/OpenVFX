import { clamp01, defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Params = 'span' | 'amplitude' | 'cycles' | 'pluck' | 'springs' | 'width' | 'depth' | 'echo' | 'sparks';

/**
 * A flat audio waveform line resting across the scene. A pluck at `pluck` kicks it into a damped standing wave that
 * winds in depth toward and away from the viewer, while a delayed echo band trails behind in time and depth and a
 * few sparks flick off the plucked point. The spring settles the line back to flat, then every band closes shut.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, amplitude, cycles, pluck, springs, width, depth, echo, sparks } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next() * TAU;
  const skew = fx.rand.next() * TAU;
  const jitter = (fx.rand.next() - 0.5) * 0.06;

  const half = span * k;
  const xOf = (s: number): number => (s * 2 - 1) * half;
  const pluckS = clamp01(pluck + jitter);
  const pluckX = xOf(pluckS);

  const gain = amplitude * k * (calm ? 0.58 : 1);
  const osc = Math.max(1, cycles * (calm ? 0.7 : 1));
  const swings = calm ? Math.min(springs, 1.4) : springs;
  const damp = 1.5 + 0.9 * swings;
  const firstPeak = 1 / (4 * swings);
  const restAt = 0.88;

  // Damped spring response: rises from flat to its first peak, over-swings past the flat line, and settles flat.
  const lift = (u: number): number => {
    if (u <= 0 || u >= restAt) return 0;
    const settle = clamp01((restAt - u) / 0.1);
    return Math.exp(-damp * (u - firstPeak)) * Math.sin(TAU * swings * u) * settle;
  };
  const pin = (s: number): number => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.72);
  const bump = (s: number): number => Math.exp(-(((s - pluckS) / 0.33) ** 2));
  const envS = (s: number): number => pin(s) * bump(s);

  // Flex plane tilted by `depth`: 0 is an upright planar wave, and larger values swing the flex out into depth in
  // quadrature (a helix around the line), so the band winds through space instead of turning like a card.
  const theta = depth * 0.8;
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  const swing = (e: number, a: number): [number, number] => [
    e * ct * Math.sin(a),
    e * st * Math.cos(a),
  ];
  const lag = 0.055;
  const wave = (s: number, u: number): [number, number] => {
    const e = envS(s) * lift(u) * gain;
    const a = TAU * osc * (s - pluckS) + phase + skew * 0.25 + TAU * 0.32 * u;
    return swing(e, a);
  };
  const echoWave = (s: number, u: number): [number, number] => {
    const t = u - lag;
    const e = envS(s) * lift(t) * gain * echo;
    const a = TAU * osc * (s - pluckS) + phase - 0.85 + skew * 0.25 + TAU * 0.32 * t;
    const [y, z] = swing(e, a);
    return [y, z - 0.5 * depth * k];
  };
  const nodeAt = (u: number): [number, number, number] => {
    const [y, z] = wave(pluckS, u);
    return [pluckX, y, z];
  };

  const run = fx.duration * 0.93;
  const close = keys([0, 1], [0.8, 1], [0.94, 0]);
  const closeRing = keys([0, 1], [0.3, 1], [0.43, 0]);
  const wavePulse = (u: number): number => 0.7 + 0.6 * Math.min(1, Math.abs(lift(u)));
  const echoPulse = (u: number): number => 0.7 + 0.5 * Math.min(1, Math.abs(lift(u - lag)));
  const w = width * k;

  // 1. The flat baseline rail the line rests on.
  fx.ribbon({
    name: 'rail', dur: run, segments: 12,
    path: (s) => [xOf(s), 0, 0],
    taper: (s) => Math.min(1, s * 26, (1 - s) * 26),
    width: (u) => w * 0.42 * close(u),
    color: ['secondary', 'primary', 'secondary'],
    glow: soft ? 0.35 : 0.1,
  });

  // 2. The main waveform band, pinned at the ends and winding in depth around the flex axis.
  fx.ribbon({
    name: 'wave', dur: run, segments: 88,
    path: (s, u) => {
      const [y, z] = wave(s, u);
      return [xOf(s), y, z];
    },
    taper: (s) => Math.min(1, s * 30, (1 - s) * 30),
    width: (u) => w * wavePulse(u) * close(u),
    color: ['secondary', 'primary', 'accent', 'core', 'accent', 'primary', 'secondary'],
    glow: soft ? 0.8 : 0.25,
  });

  // 3. Delayed echo band trailing behind the main line in time and depth.
  fx.ribbon({
    name: 'echo', dur: run, segments: 72,
    path: (s, u) => {
      const [y, z] = echoWave(s, u);
      return [xOf(s) * 0.985, y, z];
    },
    taper: (s) => Math.min(1, s * 26, (1 - s) * 26),
    width: (u) => w * 0.56 * echoPulse(u) * close(u),
    color: ['secondary', 'accent', 'secondary'],
    glow: soft ? 0.36 : 0.1,
  });

  // 4. The bright bead riding the plucked point of the line.
  fx.shape(disc, {
    name: 'node', dur: run, pos: nodeAt,
    size: (u) => 0.2 * k * (0.82 + 0.42 * Math.min(1, Math.abs(lift(u)))) * close(u),
    color: 'primary', color2: 'core', glow: soft ? 0.85 : 0.3,
    p: { radius: 0.64, hole: -0.1, bloom: 0.55 },
  });

  // 5. Impact ring opening from the plucked point, riding the bead as it rebounds.
  fx.shape(ring, {
    name: 'pulse', dur: run, pos: nodeAt,
    size: (u) => 0.8 * k * closeRing(u),
    color: 'accent', color2: 'primary', glow: soft ? 0.7 : 0.2,
    p: {
      radius: (u) => 0.14 + 0.5 * ease.outCubic(clamp01(u / 0.34)),
      width: (u) => 0.15 * (1 - clamp01(u / 0.42)) + 0.02,
      bloom: 0.45,
    },
  });

  // 6. Sparks flicked off the plucked point in every direction around the line.
  fx.field({
    name: 'sparks', sprite: 'mote',
    count: Math.round(sparks * fx.intensity * (calm ? 0.4 : 1)),
    emit: 0.05,
    life: [0.3, 0.6],
    from3d: { shape: 'sphere', at: [pluckX, 0, 0], r: 0.14 * k },
    speed: [0.7 * k, 2.3 * k],
    gravity: 1.6,
    drag: 2.4,
    size: [0.05 * k, 0.105 * k],
    sizeOver: fall(0.26),
    alphaOver: fade(0.12, 0.42),
    color: ['core', 'primary', 'accent'],
    glow: 1,
  });

  fx.light({
    name: 'node', dur: run, pos: [pluckX, 0, 0], color: 'primary', radius: 2.4 * k,
    intensity: (u) => 1.1 * (calm ? 0.6 : 1) * Math.abs(lift(u)),
  });

  fx.sound('sweep', { volume: 0.34, pitch: calm ? 0.9 : 1.12 });
  fx.sound('pop', { at: 0.02, volume: 0.22, pitch: calm ? 1 : 1.38 });
  fx.feel({ shake: 0.06, zoom: 0.012 });
}

export default defineEffect({
  id: 'tech.waveform-springback',
  title: 'Waveform springback',
  category: 'tech',
  use: 'Play across an audio line or signal display when a beat plucks the flat waveform and it springs back to rest.',
  find: {
    en: ['flat audio waveform springs back', 'audio waveform line flex', 'flatline spring back', 'oscilloscope pluck', 'sound signal rebound', 'waveform wobble back'],
    zh: ['音频波形回弹', '波形弹簧复位', '平坦声波弹回', '示波器波形回复', '声音波形线'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once',
  duration: 1.35,
  peakAgeSec: 0.16,
  extent: 2.6,
  extentMax: 4,
  kind: 'cord',
  objects: [],
  params: {
    span: { default: 2.4, min: 1.6, max: 3.4, about: 'Half the width of the waveform line in effect units.' },
    amplitude: { default: 0.8, min: 0.35, max: 1.4, about: 'Height of the biggest flex away from the flat line.' },
    cycles: { default: 3, min: 1.5, max: 5.5, about: 'Number of wave crests across the flexing section of the line.' },
    pluck: { default: 0.42, min: 0.15, max: 0.85, about: 'Where along the line the pluck lands, 0 at the left end and 1 at the right.' },
    springs: { default: 2.6, min: 1.2, max: 4.2, about: 'How many times the line swings back and forth before it settles flat.' },
    width: { default: 0.15, min: 0.09, max: 0.24, about: 'Thickness of the waveform line.' },
    depth: { default: 0.75, min: 0, max: 1.4, about: 'How far the flex leans out toward the viewer instead of standing upright; 0 for a planar upright line.' },
    echo: { default: 0.55, min: 0.2, max: 0.95, about: 'Height of the delayed echo band trailing behind the line.' },
    sparks: { default: 32, min: 0, max: 64, about: 'Sparks flicked off the plucked line in 3D; 0 for none.' },
  },
  variants: {
    soft: {
      about: 'A gentle low swing in soft blue that settles slowly.',
      colors: ['#7ad8ff', '#1d5eaa', '#e6fbff'], speed: 0.82, pitch: 0.72,
      params: { amplitude: 0.45, cycles: 2.1, springs: 1.5, depth: 0.45, echo: 0.36, sparks: 12, width: 0.13 },
    },
    bass: {
      about: 'A heavy slow bass wave that swings wide in deep purple.',
      colors: ['#b46bff', '#4a1e9e', '#ff9ecb'], speed: 0.8, pitch: 0.62,
      params: { amplitude: 1.25, cycles: 1.7, springs: 1.9, depth: 1.15, width: 0.2, echo: 0.8, sparks: 36, span: 2.6 },
    },
    chirp: {
      about: 'A quick tight lime chirp that snaps back after a fast flutter.',
      colors: ['#b9ff3c', '#1f7a52', '#f3ffc4'], speed: 1.35, pitch: 1.55,
      params: { amplitude: 0.62, cycles: 5, springs: 3.6, depth: 0.9, echo: 0.42, sparks: 44, width: 0.12 },
    },
    clean: {
      about: 'A bare orange trace with no echo band and no sparks, just the line springing back.',
      colors: ['#ff7a3c', '#8a2230', '#ffe0a8'],
      parts: { sparks: { off: true }, echo: { off: true } },
      params: { amplitude: 0.72, cycles: 3.6, springs: 3, depth: 0.5, width: 0.11 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
