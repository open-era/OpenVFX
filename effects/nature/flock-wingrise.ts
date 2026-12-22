import { defineEffect } from '../../core/index.ts';
import type { Fx, Role } from '../../core/types.ts';
import { clamp01, lerp, TAU } from '../../core/curve.ts';

function sweep(a: number, b: number, u: number) {
  const t = clamp01((u - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function build(fx: Fx) {
  const { count, span, height, birdSize, tail, upstroke, scatter, beats } = fx.p as
    Record<'count' | 'span' | 'height' | 'birdSize' | 'tail' | 'upstroke' | 'scatter' | 'beats', number>;
  const calm = fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const loose = calm ? 0.09 : scatter;
  const ranks = Math.round(count * Math.min(1.15, 0.8 + 0.2 * k));

  // Each gull is a single tapered stroke. Its two elbows beat independently of
  // the much slower shoulder-to-tip wave that travels across the whole flock.
  function bird(name: string, color: Role, x: number, y: number, reach: number, weight: number, zBase: number) {
    const phase = fx.rand.range(0, TAU);
    const rate = fx.rand.range(0.84, 1.14) * (calm ? 0.6 : beats);
    const r = birdSize * weight * fx.rand.range(0.83, 1.16);
    const side = Math.sign(x) || fx.rand.sign();
    const dx = fx.rand.range(-1.5, 1.5);
    const dy = fx.rand.range(-1.65, 1.25);
    const bank = fx.rand.range(-0.24, 0.24);
    const lag = fx.rand.range(0, 0.085);
    const offset = fx.rand.range(-0.045, 0.045);
    const drift = fx.rand.range(0.32, 1.34);
    const dz = Math.sin(phase * 3 + dx * 1.7 + dy) * 1.35;
    const zDrift = Math.cos(phase * 2.1 + drift * 2.3) * 0.75 + 0.2;
    const start = 0.26 + reach * 0.105;
    const end = start + upstroke;
    const leave = 0.71 + lag;
    fx.ribbon({
      name, color, segments: 4, dur: fx.duration, glow: 0.13,
      alpha: u => fx.look.solid > 0 ? (u < leave + 0.17 ? 1 : 0) : 1 - sweep(leave + 0.09, leave + 0.174, u),
      width: u => k * r * 0.84 * sweep(lag, lag + 0.105, u) * (1 - sweep(leave, leave + 0.174, u)),
      taper: s => {
        const a = Math.abs(2 * s - 1);
        return (1 - a * a) * (1 - 0.25 * Math.sin(Math.PI * a));
      },
      path: (s, u) => {
        const arrive = loose * (1 - sweep(lag, 0.275 + lag, u));
        const depart = loose * sweep(leave, 0.995, u);
        const wave = sweep(start, end, u);
        const lift = calm ? 0.8 + 0.2 * wave : wave + 0.045 * Math.sin(Math.PI * wave);
        const sway = Math.sin(phase + u * TAU * (calm ? 0.3 : 1.6));
        const cx = x * (1 - 0.14 * (1 - lift) * reach) + offset + 0.035 * sway
          + arrive * (dx - 0.31 * x) + depart * side * drift;
        const cy = y + reach * lerp(-1.84, height, lift) + 0.15 * (lift - 0.5)
          + (calm ? 0.01 : 0.043) * Math.cos(phase + u * 10) + arrive * dy + depart * (1.34 + dy * 0.53);
        const cz = zBase - reach * lerp(0.45, 1.18, lift) + (calm ? 0.01 : 0.045) * sway
          + arrive * dz + depart * (zDrift + 0.45 * reach);
        const a = s * 2 - 1;
        const b = Math.abs(a);
        const beat = Math.sin(phase + TAU * u * rate);
        const arch = 1.45 * b * (1 - b) + b * (0.18 + (calm ? 0.07 : 0.45) * beat);
        const wingSweep = -0.32 * b * (0.4 + 0.6 * (calm ? 0 : beat));
        return [k * (cx + r * a), k * (cy + r * (arch + a * bank)), k * (cz + r * wingSweep)];
      },
    });
  }

  for (const side of [-1, 1]) {
    // Successively shorter flights make a notched trailing edge on either side.
    for (let row = 3; row >= 0; row--) {
      const n = ranks - row;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.55 + 0.17 * (row % 2)) / ranks;
        const reach = t * (0.46 + 0.54 * t);
        const x = side * (0.185 + span * t);
        const shoulder = Math.sin(t * Math.PI);
        const y = 0.15 + 0.64 * shoulder - row * (0.18 + 0.23 * shoulder);
        const zBase = 0.34 - row * 0.18 + 0.22 * shoulder;
        bird(row === 0 ? 'leadingEdge' : 'flight', row === 0 ? 'accent' : row === 1 ? 'primary' : 'secondary',
          x, y, reach, 0.94 + 0.25 * t, zBase);
      }
    }
    for (let i = 1; i <= 6; i++) {
      const t = i / 6;
      bird('train', 'secondary', side * (0.075 + 0.57 * t * t), -0.55 - tail * t, 0, 1.08 - 0.23 * t, -0.05 - 0.68 * t);
    }
    for (let i = 0; i < 5; i++) {
      bird('breast', 'primary', side * (0.24 - 0.034 * i), 0.16 - 0.22 * i, 0, 1.08, 0.48 - 0.06 * i);
    }
  }
  for (let i = 0; i < 10; i++) {
    bird(i < 5 ? 'breast' : 'train', i < 5 ? 'core' : 'primary', 0, 0.35 - (0.96 + tail) * i / 9, 0, 0.98, 0.56 - 0.125 * i);
  }
  bird('crest', 'primary', 0, 0.59, 0, 0.96, 0.46);
  bird('crest', 'accent', -0.11, 0.82, 0, 1.04, 0.36);
  bird('crest', 'core', 0.08, 1.01, 0, 1.17, 0.28);
  bird('crest', 'primary', 0.18, 0.81, 0, 1.1, 0.36);
  bird('crest', 'accent', 0.5, 0.8, 0, 0.86, 0.22);
  fx.sound('sweep', { at: 0.09, pitch: 1.32, volume: 0.24 });
  fx.sound('whoosh', { at: fx.duration * (0.31 + upstroke * 0.28), pitch: 0.78, volume: 0.48 });
  fx.sound('sweep', { at: fx.duration * 0.76, pitch: 1.58, volume: 0.2 });
}

export default defineEffect({
  id: 'nature.flock-wingrise', category: 'nature', title: 'Flock raising giant wings',
  use: 'Place at the chest of a sky apparition when scattered birds gather into one great bird and lift its wings.',
  find: {
    en: ['bird swarm figure lifting wings', 'flock forming a giant bird', 'murmuration raising wings', 'winged silhouette made of birds'],
    zh: ['鸟群聚成巨鸟展翅', '群鸟组成的身影抬起翅膀', '鸟群升翼', '椋鸟群变形'],
  },
  kind: 'flock', objects: [], events: ['level.complete'], elemental: true,
  timing: 'once', duration: 3, extent: 4.15, extentMax: 5.15,
  params: {
    count: { default: 9, min: 7, max: 11, about: 'Birds along each leading edge, with shorter ranks behind.' },
    span: { default: 3.1, min: 2.35, max: 3.55, about: 'Reach from each shoulder to the outermost flight.' },
    height: { default: 2.48, min: 1.55, max: 3.05, about: 'Height reached by the raised wingtips.' },
    birdSize: { default: 0.266, min: 0.2, max: 0.31, about: 'Half the wingspan of each small bird.' },
    tail: { default: 1.62, min: 1.05, max: 2.24, about: 'Length of the fanned tail below the breast.' },
    upstroke: { default: 0.27, min: 0.17, max: 0.36, about: 'Fraction of the play taken by the upward sweep.' },
    scatter: { default: 0.83, min: 0.32, max: 1.15, about: 'How loosely the birds enter and leave formation.' },
    beats: { default: 7, min: 3, max: 10, about: 'Wingbeats per flight for an individual bird.' },
  },
  variants: {
    royal: { about: 'A towering gold and scarlet herald with a long train for a victory.', colors: ['#ffb643', '#d33855', '#fff290'], params: { height: 3, tail: 2.22, upstroke: 0.33 } },
    swift: { about: 'A small swift flock snaps into flight for a brief cue.', scale: 0.74, speed: 1.45, params: { count: 7, birdSize: 0.24, upstroke: 0.18, tail: 1.1 } },
    horizon: { about: 'A broad pale formation opens low across the horizon.', colors: ['#62e1d2', '#5481d8', '#c2ffea'], params: { span: 3.55, height: 1.58, count: 11, scatter: 0.45 } },
  },
  build, reduced: build,
});
