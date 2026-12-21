import { TAU, clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { ring } from '../../shapes/basic.ts';
import { bobbleFigure, dashCowl, joltArcs } from '../../shapes/bobblehead.ts';

type Params = 'amplitude' | 'repeat' | 'gap' | 'frequency' | 'damping' | 'headSize' | 'coils' | 'hop' | 'sparks';

const DASH_W = 0.98;
const DASH_H = 0.68;
const FIG = 1.12;
const ARC_POS: [number, number] = [0.04, 1.5];
const ARC_SIZE = 0.8;
const TILT_LIMIT = 0.6;

/** One builder for both versions: `calm` keeps the two jerks but halves the lean and drops the hop. */
function bobble(fx: Fx<Params>, calm: boolean): void {
  const { amplitude, repeat, gap, frequency, damping, headSize, coils, hop, sparks } = fx.p;
  const n = Math.max(1, Math.round(repeat));
  const D = fx.duration;
  const soft = fx.look.edge > 0.2;
  const t1 = 0.24;
  const lastMax = 1.1;
  const step = n > 1 ? Math.min(gap, (lastMax - t1) / (n - 1)) : 0;
  const jerks: number[] = [];
  for (let i = 0; i < n; i += 1) jerks.push(t1 + i * step);
  const k = Math.sqrt(fx.intensity);
  // Seed reaches the drawing: each play varies the jerk strength slightly.
  const amp = amplitude * (calm ? 0.5 : 1) * (1 + fx.rand.range(-0.07, 0.07));
  const w = TAU * frequency * (calm ? 0.72 : 1);
  const dec = damping * (calm ? 1.3 : 1);
  const tp = Math.atan2(w, dec) / w;
  const hmax = Math.max(1e-4, Math.exp(-dec * tp) * Math.sin(w * tp));

  const tiltAt = (t: number): number => {
    let a = 0;
    for (let i = 0; i < n; i += 1) {
      const s = t - (jerks[i] ?? 0);
      if (s > 0) a += (1 - 0.08 * i) * Math.exp(-dec * s) * Math.sin(w * s) / hmax;
    }
    return Math.max(-TILT_LIMIT, Math.min(TILT_LIMIT, amp * a));
  };
  const hopAt = (t: number): number => {
    if (calm || hop <= 0) return 0;
    let h = 0;
    for (let i = 0; i < n; i += 1) {
      const s = t - (jerks[i] ?? 0);
      if (s > 0) h += Math.exp(-6 * s) * Math.sin(Math.min(Math.PI, 14 * s)) / 0.558;
    }
    return hop * Math.min(1.15, h);
  };
  const bumpAt = (t: number): number => {
    let b = 0;
    for (let i = 0; i < n; i += 1) {
      const s = t - (jerks[i] ?? 0);
      if (s > 0) {
        const x = s / 0.055;
        b += x * Math.exp(1 - x);
      }
    }
    return Math.min(1, b);
  };
  // Pop in over the first 0.22 s and collapse out from 1.58 s, reaching zero at 1.90 s.
  const grow = (t: number): number => {
    const inn = ease.outCubic(clamp01(t / 0.22));
    const out = 1 - ease.inCubic(clamp01((t - (D - 0.42)) / 0.32));
    return Math.max(0, Math.min(inn, out));
  };

  // 1. Dashboard cowl
  fx.shape(dashCowl, {
    name: 'dashboard', dur: D, loop: false,
    pos: (u) => [0, -0.86 * DASH_H * grow(u * D)],
    size: [(u) => DASH_W * grow(u * D), (u) => DASH_H * grow(u * D)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.35 : 0.05,
    p: {
      needle: (u) => Math.max(-1, Math.min(1, tiltAt(u * D) / TILT_LIMIT)),
      bump: (u) => bumpAt(u * D),
      aspect: DASH_W / DASH_H,
    },
  });

  // 2. Bobblehead figure
  fx.shape(bobbleFigure, {
    name: 'bobblehead', dur: D, loop: false,
    pos: (u) => {
      const t = u * D;
      const g = grow(t);
      return [0, 0.9 * FIG * g + hopAt(t) * g];
    },
    size: (u) => FIG * grow(u * D),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.3 : 0.04,
    p: {
      tilt: (u) => tiltAt(u * D),
      coils: Math.round(coils),
      head: headSize,
    },
  });

  // 3. Whip arcs, boing rings and sparks at every jerk
  for (let i = 0; i < n; i += 1) {
    const at = jerks[i] ?? t1;
    fx.shape(joltArcs, {
      name: 'sway', at, dur: 0.34, loop: false,
      pos: ARC_POS,
      size: (u) => ARC_SIZE * Math.min(ease.outCubic(clamp01(u / 0.14)), 1 - ease.inCubic(clamp01((u - 0.58) / 0.42))),
      color: 'core', color2: 'accent', color3: 'primary',
      alpha: soft ? keys([0, 0.07], [0.07, 1], [0.55, 0.75], [1, 0]) : 1,
      glow: soft ? 0.75 : 0.05,
      p: { side: 1, open: ramp(0.05, 1, ease.outCubic), width: ramp(0.062, 0.008, ease.outCubic) },
    });
    fx.shape(ring, {
      name: 'boing', at: at + 0.02, dur: 0.38, loop: false,
      pos: [0, 0.86],
      size: (u) => 0.84 * Math.min(ease.outCubic(clamp01(u / 0.16)), 1 - ease.inCubic(clamp01((u - 0.56) / 0.44))),
      color: 'accent', color2: 'core',
      alpha: soft ? keys([0, 0.06], [0.06, 1], [0.55, 0.7], [1, 0]) : 1,
      glow: soft ? 0.7 : 0.05,
      p: { radius: ramp(0.18, 0.94, ease.outCubic), width: ramp(0.15, 0.025, ease.outCubic), bloom: 0.8 },
    });
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: at + 0.01, count: Math.max(1, Math.round(sparks * fx.intensity)),
      life: [0.26, 0.42],
      from: { shape: 'disc', r: 0.13, at: [0.02, 0.95] },
      dir: 0.75, spread: 1.8,
      speed: [1.8 * k, 3.8 * k], gravity: 4.0, drag: 2.4,
      size: [0.06, 0.11], aspect: [1.7, 2.8],
      sizeOver: keys([0, 0.3], [0.3, 1], [1, 0]),
      alphaOver: fade(0.06, 0.42),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.8 : 0.05,
    });
    fx.sound('pop', { at, volume: 0.34, pitch: 1.0 + 0.12 * i });
  }
}

export default defineEffect({
  id: 'vehicle.bobblehead-jerks-twice',
  title: 'Dashboard bobblehead jerks twice',
  category: 'vehicle',
  use: 'Play on a vehicle dashboard when it hits a bump and its spring bobblehead jerks its head twice.',
  find: {
    en: ['dashboard bobblehead jerks twice', 'bobblehead on a spring', 'car dashboard ornament', 'double head jerk', 'dashboard toy nod'],
    zh: ['仪表盘摇头娃娃', '摇头娃娃弹两下', '弹簧摆头', '车内摆件'],
  },
  events: ['land', 'land.heavy'],
  timing: 'once',
  duration: 2,
  extent: 1.7,
  extentMax: 2,
  center: [0, 0.4],
  kind: 'jolt',
  objects: ['dashboard', 'bobblehead'],
  params: {
    amplitude: { default: 0.42, min: 0.22, max: 0.58, about: 'Peak lean of the head in radians for each jerk.' },
    repeat: { default: 2, min: 1, max: 4, about: 'Number of head jerks; 2 is the double snap.' },
    gap: { default: 0.46, min: 0.3, max: 0.62, about: 'Seconds between successive jerks.' },
    frequency: { default: 2.6, min: 1.7, max: 3.4, about: 'Spring bounces per second after a jerk.' },
    damping: { default: 4.4, min: 2.8, max: 6.5, about: 'How quickly the spring wobble settles.' },
    headSize: { default: 0.36, min: 0.27, max: 0.45, about: 'Radius of the bobblehead in the figure frame.' },
    coils: { default: 4, min: 2, max: 6, about: 'Number of turns in the spring neck, rounded.' },
    hop: { default: 0.08, min: 0, max: 0.18, about: 'How far the whole figure bounces up on each jerk; 0 for none.' },
    sparks: { default: 9, min: 4, max: 18, about: 'Sparks flung off the spring at each jerk.' },
  },
  variants: {
    rapidTriple: {
      about: 'A hurried triple rattle with a tighter, stiffer spring.',
      speed: 1.15,
      params: { repeat: 3, gap: 0.31, frequency: 3.1, damping: 5.2, amplitude: 0.5 },
    },
    heavyHead: {
      about: 'An oversized head lolls on a long, slow spring with lazy deep bobs.',
      colors: ['#ffb347', '#6b3410', '#ffe4ad'],
      speed: 0.85,
      params: { headSize: 0.45, coils: 6, frequency: 1.8, damping: 3.0, amplitude: 0.56, hop: 0.04 },
    },
    lowRider: {
      about: 'A compact stiff spring with a big hop and a burst of sparks.',
      colors: ['#45d7ff', '#12346f', '#e6f9ff'],
      params: { headSize: 0.29, coils: 2, frequency: 3.3, damping: 6.2, hop: 0.18, sparks: 17, amplitude: 0.3 },
    },
  },
  build(fx) {
    bobble(fx, false);
  },
  reduced(fx) {
    bobble(fx, true);
  },
});
