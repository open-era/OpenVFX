import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { waxBand, waxGem, waxGleam, waxGroove, waxLip, waxSlab } from '../../shapes/wax-press.ts';

type Param = 'waxSize' | 'ringRadius' | 'hover' | 'press' | 'cut' | 'depth' | 'beads' | 'gloss';

const DURATION = 2.4;
// Ring-space shape quads: half-size in ring radii, enough room for the groove and the squeezed lip.
const QUAD = 1.6;
// Where the groove centre sits inside that quad, in uv (the quad spans -1..1).
const RING = 1 / QUAD;
// Seconds the ring takes to rise and fade out after it meets the wax.
const RISE = 0.62;
// How far one ring radius sinks into the wax at its deepest press.
const SINK = 0.05;
// Projection of the flat 2D view: the floor looked down 30 degrees, away at sin 30, height at cos 30.
const FLAT_Y = 0.5;
const LIFT_Y = 0.8660254;

function pressing(fx: Fx<Param>, calm: boolean): void {
  const { waxSize, ringRadius, hover, press, cut, depth, beads, gloss } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const R = ringRadius * k;
  const quad = R * QUAD;
  const half = Math.max(waxSize * k, R * 2.05);
  const seed = fx.rand.range(1, 60);
  const bezel = fx.rand.angle();
  const t_p = press;
  const g = fx.look.gravity;

  // The ring's arc: pushed down to meet the wax at t_p, then lifted away. It rides the mesh gravity channel so
  // the three floor view and the flat view show the same parabola, and a top-down game keeps it on the wax.
  const z0 = (calm ? hover * 0.22 : hover) * k;
  const zc = -depth * SINK * R;
  const A = (z0 - zc) / (t_p * t_p);
  const arc = Math.abs(g) > 0.04;
  const height = (t: number): number => (arc ? zc + A * (t - t_p) * (t - t_p) : zc);
  const ringDur = t_p + RISE;
  const ringAlpha = (u: number): number => 1 - ease.smooth(clamp01((u * ringDur - (t_p + 0.2)) / (RISE - 0.2)));

  // ---- the soft wax pat lying on the floor (object)
  const waxFade = (u: number): number => 1 - ease.smooth(clamp01((u * DURATION - (DURATION - 0.62)) / 0.54));
  fx.shape(waxSlab, {
    name: 'wax', space: 'ground', dur: DURATION,
    size: half, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: waxFade, p: { seed, lump: 1, gloss },
  });

  // ---- the gold ring lowered onto the wax (object): a torus band and a small domed gem on its shoulder
  const gemR = 0.92 * R;
  const gemSize = 0.15 * R;
  const gemX = Math.cos(bezel) * gemR;
  const gemY = Math.sin(bezel) * gemR;
  const lift = arc ? -2 * A * t_p : 0;
  const pull = arc ? -2 * A / g : 0;
  const ringCol = { color: 'gold', color2: 'secondary', color3: 'core' } as const;
  fx.mesh({
    name: 'ring', geometry: 'ring3', at: 0, dur: ringDur,
    pos: [0, 0, arc ? z0 : zc], lift, gravity: pull, variation: 0, size: R,
    ...ringCol, rim: 0.8, emissive: 0.12, alpha: ringAlpha,
    fallback: {
      shape: waxBand,
      spec: {
        at: 0, dur: ringDur, pos: u => [0, LIFT_Y * height(u * ringDur)], size: [R, R * 0.52],
        ...ringCol, glow: 0.12, alpha: ringAlpha, p: { radius: 0.92, width: 0.16, gloss },
      },
    },
  });
  fx.mesh({
    name: 'ring', geometry: 'dome', at: 0, dur: ringDur,
    pos: [gemX, gemY, (arc ? z0 : zc) + 0.055 * R], lift, gravity: pull, variation: 0, size: gemSize,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.30, alpha: ringAlpha,
    fallback: {
      shape: waxGem,
      spec: {
        at: 0, dur: ringDur,
        pos: u => [gemX, FLAT_Y * gemY + LIFT_Y * (height(u * ringDur) + 0.055 * R)],
        size: [gemSize, gemSize * 0.84],
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0.2, alpha: ringAlpha, p: { gloss },
      },
    },
  });

  // ---- the impression: pressed groove and the squeezed wax lip, growing at contact and lingering after
  const markAt = t_p;
  const markDur = DURATION - markAt;
  const since = (u: number): number => u * markDur;
  const push = (u: number): number => ease.outCubic(clamp01(since(u) / 0.18));
  const raise = (u: number): number => ease.outCubic(clamp01(since(u) / 0.20))
    * (1 - 0.14 * ease.smooth(clamp01((since(u) - 0.55) / 0.9)));
  const markFade = (u: number): number => 1 - ease.smooth(clamp01((markAt + since(u) - (DURATION - 0.62)) / 0.54));
  fx.shape(waxGroove, {
    name: 'impression', space: 'ground', at: markAt, dur: markDur,
    size: quad, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    alpha: markFade, p: { ring: RING, cut: cut / QUAD, press: push, depth, gloss, seed },
  });
  fx.shape(waxLip, {
    name: 'lip', space: 'ground', at: markAt, dur: markDur,
    size: quad, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    alpha: markFade, p: { ring: RING, cut: cut / QUAD, lip: (cut * 0.95) / QUAD, raise, gloss, seed },
  });

  // ---- golden gleam running round the fresh groove as the ring lifts away
  const gleamAt = Math.min(DURATION - 0.7, t_p + 0.22);
  const gleamDur = DURATION - gleamAt;
  const gleamFade = (u: number): number => 1 - ease.smooth(clamp01((gleamAt + u * gleamDur - (DURATION - 0.5)) / 0.42));
  fx.shape(waxGleam, {
    name: 'gleam', space: 'ground', at: gleamAt, dur: gleamDur,
    size: quad, color: 'gold', color2: 'accent', color3: 'core', glow: 0.35,
    alpha: gleamFade,
    p: {
      ring: RING, width: (cut * 0.85) / QUAD, arc: 0.85, gloss,
      sweep: u => bezel + 1.2 + 5.2 * ease.smooth(clamp01((u * gleamDur) / 0.95)),
    },
  });

  // ---- wax beads squeezed out round the lip at the press, born round the ring in space
  const lipOut = R * (1 + cut * 1.45);
  const grain = calm ? 0.55 : 1;
  fx.sprites({
    name: 'beads', space: 'ground', at: Math.max(0, t_p - 0.05), emit: 0.16,
    sprite: 'mote', count: beads * fx.intensity, life: [0.42, 0.86],
    from: { shape: 'ring', r: lipOut },
    speed: [R * 0.45 * grain, R * 1.35 * grain],
    drag: 4.6, size: [R * 0.05, R * 0.105],
    sizeOver: keys([0, 0.3], [0.25, 1], [0.72, 0.88], [1, 0]),
    rot: [0, Math.PI * 2], spin: calm ? 0 : [-1.6, 1.6],
    alphaOver: fade(0.08, 0.5),
    color: ['accent', 'core', 'primary'], glow: 0.16,
  });

  fx.signal('land', t_p);
  fx.sound('whoosh', { at: 0, volume: 0.22, pitch: 0.7 });
  fx.sound('pop', { at: t_p * 0.94, volume: 0.32, pitch: 0.58 });
  fx.sound('hit', { at: t_p, volume: 0.4, pitch: 0.62 });
  fx.sound('chime', { at: t_p + 0.24, volume: 0.2, pitch: 1.16 });
  fx.feel({ at: t_p, shake: 0.055 });
}

export default defineEffect({
  id: 'earth.golden-ring-wax-press',
  title: 'Golden ring pressed into wax',
  category: 'earth',
  use: 'Play on soft wax when a gold ring is pushed down and lifted away, leaving its pressed circular impression with a squeezed wax lip.',
  find: {
    en: ['golden ring pressed into wax', 'gold ring imprint in wax', 'ring pressed into sealing wax', 'gold band stamping wax', 'wax impression of a ring'],
    zh: ['金戒指压入蜡中', '金环压在软蜡上', '蜡上的戒指压痕', '金戒印入封蜡'],
  },
  events: ['hit.light', 'spawn'],
  timing: 'once', duration: DURATION, extent: 1.35, extentMax: 1.65,
  kind: 'deform', objects: ['wax', 'ring'],
  params: {
    waxSize: { default: 1.45, min: 1.28, max: 1.85, about: 'Half-size of the wax pat in units.' },
    ringRadius: { default: 0.62, min: 0.46, max: 0.78, about: 'Outside radius of the gold ring in units.' },
    hover: { default: 0.86, min: 0.42, max: 1.25, about: 'How high the ring starts above the wax before it is pushed down, in units.' },
    press: { default: 0.72, min: 0.45, max: 1.02, about: 'Seconds until the ring meets the wax.' },
    cut: { default: 0.18, min: 0.1, max: 0.24, about: 'Width of the pressed groove as a share of the ring radius.' },
    depth: { default: 0.55, min: 0.25, max: 0.85, about: 'How deeply the ring sinks and how dark the groove shading is.' },
    beads: { default: 20, min: 8, max: 40, about: 'Number of wax beads squeezed out around the ring.' },
    gloss: { default: 0.75, min: 0.25, max: 1, about: 'Strength of the wet sheen on the wax, groove and band.' },
  },
  variants: {
    signet: {
      about: 'A thick red sealing-wax pat takes a heavy gold band with a red gem and a wide squeezed lip.',
      colors: ['#c8392c', '#5a1420', '#ff9d70'],
      parts: { ring: { colors: ['#ffcf4a', '#7a3d0a', '#ff4d3a', '#fff0a8'] } },
      params: { depth: 0.8, cut: 0.2, beads: 32, press: 0.86, gloss: 0.9, hover: 1 },
      speed: 0.9,
    },
    ivory: {
      about: 'A pale candle-wax disc receives a fine quick gold ring with a light glint and only a few beads.',
      colors: ['#e0bb74', '#8f6534', '#fff1c8'],
      parts: { ring: { colors: ['#ffd86a', '#a8560e', '#ff7a5a', '#fff6b8'] } },
      params: { waxSize: 1.34, ringRadius: 0.52, cut: 0.12, depth: 0.42, beads: 12, gloss: 0.95, press: 0.56 },
      speed: 1.12,
    },
    mini: {
      about: 'A compact fast stamp: a small wax dot, a small ring lowered a short way and a few beads.',
      params: { waxSize: 1.28, ringRadius: 0.46, hover: 0.48, press: 0.45, cut: 0.14, depth: 0.5, beads: 8, gloss: 0.7 },
    },
    deepSeal: {
      about: 'A broad slow press sinks a wide band deep into a large wax pat, raising a tall lip and many beads.',
      params: { waxSize: 1.8, ringRadius: 0.74, cut: 0.24, depth: 0.85, beads: 38, press: 0.95, hover: 1.1, gloss: 0.8 },
      speed: 0.88,
    },
  },
  build(fx) {
    pressing(fx, false);
  },
  reduced(fx) {
    pressing(fx, true);
  },
});
