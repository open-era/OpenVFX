import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { mirrorSlab, solarRune } from '../../shapes/solar-rune-mirrors.ts';

type Params = 'bounces' | 'span' | 'mirrorHeight' | 'runeSize' | 'spin' | 'flashSize' | 'beamWidth' | 'sparks' | 'motes';

const DURATION = 1.6;
const T_START = 0.06;
const T_END = 1.28;
const TRAIL = 0.36;

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/** Shared builder for the full and reduced-motion versions: a sun rune bouncing between two standing mirrors. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const { bounces, span, mirrorHeight, runeSize, spin, flashSize, beamWidth, sparks, motes } = fx.p;
  const N = Math.max(2, Math.min(6, Math.round(bounces)));
  const mirrorH = mirrorHeight * k;
  const runeR = runeSize * k;
  const flashR = flashSize * k;
  const beamW = beamWidth * k;
  const halfW = mirrorH * 0.27;
  const flat = fx.look.solid > 0;
  const glow = flat ? 0 : 0.9;
  const spinRate = spin * (calm ? 0.35 : 1);
  const D = fx.duration || DURATION;

  // Seeded layout: which mirror is hit first, the spin phase and the height of every bounce.
  const side0 = fx.rand.sign();
  const startRot = fx.rand.range(0, Math.PI * 2);
  const bouncePts: Vec2[] = [];
  for (let i = 0; i < N; i += 1) {
    const side = (i % 2 === 0 ? 1 : -1) * side0;
    const base = i % 2 === 0 ? 0.63 : 0.5;
    const h = clamp01((base + fx.rand.range(-0.09, 0.09) - 0.34) / 0.44);
    const y = (0.36 + 0.4 * h) * mirrorH;
    bouncePts.push([side * (span - runeR * 0.36), y]);
  }
  const first = bouncePts[0]!;
  const last = bouncePts[N - 1]!;
  const entry: Vec2 = [first[0] * 0.42, 0.08 * mirrorH];
  const exitPt: Vec2 = [last[0] * 0.42, 0.98 * mirrorH];
  const pts: Vec2[] = [entry, ...bouncePts, exitPt];
  const segs = pts.length - 1;

  // Arc length, and segment durations that make the rune travel smoothly from hit to hit.
  const segLen: number[] = [];
  let totalLen = 0;
  for (let j = 0; j < segs; j += 1) {
    const a = pts[j]!;
    const b = pts[j + 1]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    segLen.push(l);
    totalLen += l;
  }
  const cumDist: number[] = [0];
  for (let j = 0; j < segs; j += 1) cumDist.push(cumDist[j]! + segLen[j]!);
  const segW: number[] = [];
  let wsum = 0;
  for (let j = 0; j < segs; j += 1) {
    const w = j === 0 ? 0.78 : j === segs - 1 ? 0.86 : 1;
    segW.push(w);
    wsum += w;
  }
  const cumTime: number[] = [T_START];
  for (let j = 0; j < segs; j += 1) cumTime.push(cumTime[j]! + ((T_END - T_START) * segW[j]!) / wsum);

  const segAt = (t: number): number => {
    let j = 0;
    while (j < segs - 1 && t > cumTime[j + 1]!) j += 1;
    return j;
  };
  const pointAt = (t: number): Vec2 => {
    if (t <= T_START) return pts[0]!;
    if (t >= T_END) return pts[pts.length - 1]!;
    const j = segAt(t);
    const a = pts[j]!;
    const b = pts[j + 1]!;
    const f = clamp01((t - cumTime[j]!) / Math.max(cumTime[j + 1]! - cumTime[j]!, 1e-5));
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  const arcAt = (t: number): number => {
    if (t <= T_START) return 0;
    if (t >= T_END) return 1;
    const j = segAt(t);
    const f = clamp01((t - cumTime[j]!) / Math.max(cumTime[j + 1]! - cumTime[j]!, 1e-5));
    return (cumDist[j]! + segLen[j]! * f) / Math.max(totalLen, 1e-5);
  };
  const polyAt = (s: number): Vec2 => {
    const d = clamp01(s) * totalLen;
    let j = 0;
    while (j < segs - 1 && d > cumDist[j + 1]!) j += 1;
    const a = pts[j]!;
    const b = pts[j + 1]!;
    const f = clamp01((d - cumDist[j]!) / Math.max(segLen[j]!, 1e-5));
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  const bounceAt: number[] = [];
  for (let i = 0; i < N; i += 1) bounceAt.push(cumTime[i + 1]!);

  // ---- 1. Floor contact: ground rings under both mirror feet and one where the rune leaves.
  for (const side of [-1, 1] as const) {
    fx.shape(ring, {
      name: 'floorGlow', space: 'ground', at: 0, dur: 0.46, pos: [side * span, 0],
      size: u => (0.42 + 0.5 * ease.outCubic(u)) * k,
      color: 'primary', color2: 'secondary', alpha: u => 1 - u, glow,
      p: { radius: 0.68, width: u => 0.12 * (1 - 0.75 * u), bloom: 0.5 },
    });
  }
  fx.shape(ring, {
    name: 'floorGlow', space: 'ground', at: T_END, dur: 0.26, pos: [exitPt[0], 0],
    size: u => (0.2 + 0.72 * ease.outCubic(u)) * k,
    color: 'accent', color2: 'primary', alpha: u => 1 - u, glow,
    p: { radius: 0.68, width: u => 0.12 * (1 - 0.8 * u), bloom: 0.5 },
  });

  // ---- 2. Two tall standing mirror pillars in ground space (fx.mesh), with an upright slab fallback.
  const rise = keys([0, 0], [0.09, 1], [0.84, 1], [0.955, 0], [1, 0]);
  for (const side of [-1, 1] as const) {
    const mx = side * span;
    fx.mesh({
      name: 'mirrors', at: 0, dur: D, geometry: 'column', count: 1, pos: [mx, 0, 0],
      size: u => mirrorH * rise(u), variation: 0, rot: 0, spin: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.8, emissive: 0.32, alpha: 1,
      fallback: {
        shape: mirrorSlab,
        spec: {
          at: 0, dur: D,
          pos: (u: number): Vec2 => [mx, mirrorH * 0.5 * rise(u)],
          size: [u => halfW * rise(u), u => mirrorH * 0.5 * rise(u)],
          color: 'secondary', color2: 'primary', color3: 'accent', alpha: 1, glow,
        },
      },
    });
  }

  // ---- 3. Beam: the bouncing light ribbon behind the rune, trailing along the reflected zig-zag.
  const beamWidthCurve = keys([0, 0], [0.07, 1], [0.8, 0.9], [0.9, 0], [1, 0]);
  const trailCurve = keys([0, 1], [0.72, 1], [0.9, 0], [1, 0]);
  fx.ribbon({
    name: 'beam', at: 0, dur: D, segments: 40,
    path: s => polyAt(s),
    head: u => arcAt(u * D),
    tail: u => arcAt(Math.max(0, u * D - TRAIL * trailCurve(u))),
    taper: s => Math.min(1, 0.3 + 0.7 * Math.min(1, s / 0.3)),
    width: u => beamW * beamWidthCurve(u),
    color: ['secondary', 'primary', 'accent'], alpha: 1, glow,
  });

  // ---- 4. Mirror hits: flash burst, expanding ring ripple, point light and a 3D spray of sun sparks.
  const burstSize = keys([0, 0.52], [0.22, 1], [0.72, 0.82], [1, 0]);
  const burstAlpha = keys([0, 1], [0.5, 0.88], [1, 0]);
  const ringWidth = keys([0, 0.12], [0.5, 0.065], [1, 0]);
  const ringAlpha = keys([0, 1], [0.45, 0.8], [1, 0]);
  const perBounce = N > 0 ? Math.max(0, Math.round((sparks * k) / N)) : 0;

  for (let i = 0; i < N; i += 1) {
    const node = bouncePts[i]!;
    const bx = node[0];
    const by = node[1];
    const at = bounceAt[i]!;
    const fDur = Math.max(0.16, Math.min(0.32, D - at - 0.1));

    fx.shape(burst, {
      name: 'flashes', at, dur: fDur, pos: [bx, by],
      size: u => flashR * burstSize(u),
      rot: startRot + i * 0.9,
      color: 'accent', color2: 'core', color3: 'primary',
      alpha: burstAlpha, glow,
      p: { radius: 0.86, spikes: 12, sharp: 1.8, inner: u => 0.14 + 0.45 * u, jitter: 0.3 },
    });
    fx.shape(ring, {
      name: 'flashes', at, dur: fDur, pos: [bx, by],
      size: u => flashR * (0.7 + 0.75 * ease.outCubic(u)),
      color: 'primary', color2: 'accent', alpha: ringAlpha, glow,
      p: { radius: 0.72, width: u => ringWidth(u), bloom: 0.6 },
    });
    fx.light({ name: 'flashes', color: 'accent', at, dur: Math.min(0.24, fDur), intensity: u => 1 - u * u, radius: 2.4 * k, pos: [bx, by] });

    if (perBounce > 0) {
      fx.field({
        name: 'sparks', at, dur: Math.min(0.46, D - at - 0.02), count: perBounce, emit: 0.05,
        sprite: 'spark',
        from3d: { shape: 'sphere', r: 0.07 * k, at: [bx, by, 0] },
        speed: [1.3, 3.3], gravity: 3.2, drag: 1.4,
        life: [0.22, 0.4], size: [0.045, 0.085], aspect: [1.8, 3.4], rot: 'velocity',
        sizeOver: fall(0.3), color: ['core', 'accent', 'primary'], alphaOver: fall(0.25), glow: 0.9,
      });
    }
  }

  // ---- 5. Drifting sun motes filling the space between the mirrors (3D box launch).
  const moteCount = Math.max(0, Math.round(motes * k));
  if (moteCount > 0) {
    fx.field({
      name: 'motes', at: 0, dur: 0.72, count: moteCount, emit: 0.68,
      sprite: 'mote',
      from3d: { shape: 'box', w: span * 1.7, h: mirrorH * 0.9, d: 0.7, at: [0, mirrorH * 0.52, 0] },
      speed: [0.05, 0.3], gravity: -0.16, drag: 0.7, life: [0.42, 0.76],
      size: [0.035, 0.072], sizeOver: fall(0.2), alphaOver: keys([0, 0], [0.18, 1], [0.7, 0.82], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.9,
      flow: { strength: 0.22, z: 0.3, scale: 0.6, scroll: 0.8 },
    });
  }

  // ---- 6. The solar rune itself: a shape riding the bounce path so wind and lift never blow it off.
  const runeSizeCurve = keys([0, 0], [0.045, 1], [0.82, 1], [0.945, 0], [1, 0]);
  fx.shape(solarRune, {
    name: 'rune', at: 0, dur: D,
    pos: u => {
      const pt = pointAt(u * D);
      return [pt[0], pt[1]];
    },
    size: u => runeR * runeSizeCurve(u),
    rot: u => startRot + spinRate * u * D,
    color: 'primary', color2: 'accent', color3: 'core',
    alpha: 1, glow,
  });

  // ---- 7. Sounds and camera feel.
  fx.sound('rise', { volume: 0.65 });
  for (let i = 0; i < N; i += 1) fx.sound('sparkle', { at: bounceAt[i], pitch: 1 + i * 0.06, volume: 0.55 });
  fx.sound('shield', { at: T_END, volume: 0.45 });
  fx.feel({ shake: 0.12, zoom: 0.02 });
}

export default defineEffect({
  id: 'arcane.solar-rune-mirrors',
  title: 'Solar rune mirrors',
  category: 'arcane',
  use: 'Play at the centre of a pair of standing mirrors to send a glowing sun rune ricocheting between them with sparks and flashes at every hit.',
  find: {
    en: [
      'solar rune bouncing between mirrors',
      'sun glyph reflecting between mirrors',
      'solar sigil mirror bounce',
      'rune ricochet between two mirrors',
      'sun rune reflection spell',
      'glowing sun glyph mirror puzzle',
    ],
    zh: ['太阳符文在镜子间弹跳', '太阳图腾镜面反射', '符文在两面镜子之间来回', '日光符文弹射', '镜面太阳符文', '太阳符文反射法术'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  extentMax: 3.8,
  center: [0, 1.1],
  kind: 'glyph',
  objects: ['mirrors'],
  params: {
    bounces: { default: 4, min: 2, max: 6, about: 'Mirror hits the rune makes before it leaves.' },
    span: { default: 1.85, min: 1.25, max: 2.55, about: 'Half the distance between the two mirrors, which widens the arena.' },
    mirrorHeight: { default: 1.8, min: 1.2, max: 2.5, about: 'Height of the standing mirror pillars in units.' },
    runeSize: { default: 0.68, min: 0.42, max: 0.85, about: 'Half-size of the glowing sun rune glyph.' },
    spin: { default: 1.9, min: 0.4, max: 3.4, about: 'How fast the sun rune turns, in radians per second.' },
    flashSize: { default: 0.72, min: 0.42, max: 1.0, about: 'Radius of the flash burst and ripple at each mirror hit.' },
    beamWidth: { default: 0.11, min: 0.055, max: 0.2, about: 'Width of the light ribbon trailing the bouncing rune.' },
    sparks: { default: 18, min: 0, max: 40, about: 'Sun sparks thrown off the mirror hits; 0 for none.' },
    motes: { default: 30, min: 8, max: 60, about: 'Slow drifting sun motes filling the space between the mirrors.' },
  },
  variants: {
    tinySun: {
      about: 'A small fast sun rune darting between narrow mirrors with quick flashes and a thin beam.',
      colors: ['#ff9a2e', '#b3400a', '#fff0c4'],
      params: { bounces: 5, span: 1.45, mirrorHeight: 1.4, runeSize: 0.46, spin: 3.1, flashSize: 0.5, beamWidth: 0.07, sparks: 10, motes: 10 },
      speed: 1.25,
    },
    eclipseSigil: {
      about: 'A large violet-gold eclipse rune making two heavy slow bounces with thick beam and big flashes.',
      colors: ['#8e5bff', '#2a0a55', '#ffe8a3'],
      params: { bounces: 2, span: 2.3, mirrorHeight: 2.3, runeSize: 0.83, spin: 0.7, flashSize: 0.95, beamWidth: 0.18, sparks: 28, motes: 40 },
      speed: 0.85,
    },
    blazeStorm: {
      about: 'A blazing orange sun rune racing through six rapid mirror hits with heavy sparks and thick golden flashes.',
      colors: ['#ff7a18', '#a82000', '#fff1b0'],
      params: { bounces: 6, span: 2.1, mirrorHeight: 1.9, runeSize: 0.56, spin: 3.2, flashSize: 0.84, beamWidth: 0.14, sparks: 40, motes: 54 },
      speed: 1.3,
    },
    quietSigil: {
      about: 'A calm pale-blue sigil making two gentle bounces with no sparks and no motes, for a quiet puzzle room.',
      colors: ['#9fe8ff', '#2a6d9e', '#f2fdff'],
      params: { bounces: 2, span: 1.7, mirrorHeight: 1.7, runeSize: 0.66, spin: 0.6, flashSize: 0.55, beamWidth: 0.07, sparks: 0, motes: 8 },
      parts: { sparks: { off: true }, motes: { off: true } },
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
