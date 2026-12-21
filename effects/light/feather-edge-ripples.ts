import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { featherEdgeRipple, featherVane } from '../../shapes/feather-edge-ripples.ts';

type Params =
  | 'count'
  | 'length'
  | 'spread'
  | 'width'
  | 'waves'
  | 'rippleSize'
  | 'run'
  | 'glints'
  | 'depth'
  | 'drift';

/** Seconds: feathers unfold, tiny ripples run down their edges, loose glints lift away, then the fan folds closed. */
const DURATION = 1.55;

/** Silhouette constants shared by the vane and ripple shapes (see shapes/feather-edge-ripples.ts). */
const BEND = 0.16;
const SCALLOP = 0.7;
const BARBS = 14;

/** Shared builder for both the normal and the reduced-motion version. */
function ripplesAlongEdges(fx: Fx<Params>, calm: boolean): void {
  const { count, length, spread, width, waves, rippleSize, run, glints, depth, drift } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(count));
  const L = length * k;
  const hh0 = 0.54 * L;
  const calmScale = calm ? 0.72 : 1;

  // The feather fan opens from its root, holds while ripples and glints run, then folds away to nothing.
  const show = keys([0, 0], [0.10, 1], [0.72, 1], [0.95, 0]);
  const grow = keys([0, 0], [0.13, 0.9], [0.24, 1], [0.62, 1], [0.80, 0.35], [0.93, 0]);

  const rootY = -0.52 * L;
  const tiltAll = fx.rand.range(-0.05, 0.05);
  const basePhase = fx.rand.range(0, 1);
  const nWaves = Math.max(2, Math.round(waves));

  for (let i = 0; i < n; i++) {
    const s = n === 1 ? 0 : (2 * i) / (n - 1) - 1;
    const a = s * spread + tiltAll + fx.rand.range(-0.035, 0.035);
    const lengthScale = (1 - 0.10 * s * s) * fx.rand.range(0.94, 1.045);
    const halfL = hh0 * lengthScale;
    const halfW = halfL * 1.3 * width * (1 - 0.06 * Math.abs(s));

    // Design the fan in 3D: outer feathers and the tips sit further back in z, and the projection shrinks them.
    const zRoot = depth * 0.5 * s * s;
    const zMid = zRoot + depth * 0.2;
    const persp = 1 / (1 + 1.3 * zMid);
    const hh = halfL * persp * calmScale;
    const W = halfW * persp * calmScale;

    const rootX = 0.11 * L * s + fx.rand.range(-0.02, 0.02) * L;
    const dx = Math.sin(a);
    const dy = Math.cos(a);
    const cx = rootX + hh * dx;
    const cy = rootY + hh * dy;

    const bend = BEND + fx.rand.range(-0.05, 0.05);
    const grain = fx.rand.range(0, 1);
    const seed = fx.rand.range(0, 1);

    const pose = { pos: [cx, cy] as [number, number], rot: -a, size: [W, hh] as const };

    // The feather vane itself: the object the ripples run along.
    fx.shape(featherVane, {
      ...pose,
      name: 'feathers',
      color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: show,
      p: { bend, scallop: SCALLOP, barbs: BARBS, grain, sheen: 0.55 + 0.35 * Math.abs(s), open: show },
    });

    // Tiny ripple crests and a fine rim light hugging this feather's margin.
    const phase0 = basePhase * 0.5 + seed * 0.5;
    fx.shape(featherEdgeRipple, {
      ...pose,
      name: 'ripples',
      color: 'core', color2: 'accent', color3: 'primary',
      alpha: show, glow: 0.7,
      p: {
        bend, scallop: SCALLOP, barbs: BARBS, grain,
        waves: nWaves,
        size: rippleSize * (0.92 + 0.16 * s * s),
        width: rippleSize * 0.78 * (0.94 + 0.12 * s * s),
        phase: (u: number) => phase0 + u * run * 1.6,
        grow,
        seed,
        open: show,
      },
    });

    // Loose glints lift from the upper vane in 3D, emitted from a sphere on each feather's plane.
    const emitAt = 0.17 + 0.05 * Math.abs(s) + fx.rand.range(0, 0.04);
    const edgeH = 0.55;
    const tE = (edgeH - 0.11) / 0.875;
    const side = i % 2 === 0 ? -1 : 1;
    const sideUv = side < 0 ? 0 : 1;
    const wE = 0.78 * Math.pow(Math.max(Math.sin(Math.PI * tE), 0), 0.66) * (1 - 0.22 * tE)
      * (1 - 0.06 * SCALLOP) * (0.94 + 0.12 * (1 - sideUv));
    const sxE = bend * Math.sin(Math.PI * edgeH);
    const lateralUv = sxE + side * wE;
    const along = (edgeH * 2 - 1) * hh;
    const ex = cx + along * dx + lateralUv * W * Math.cos(a);
    const ey = cy + along * dy - lateralUv * W * Math.sin(a);
    const ez = zRoot + depth * 0.4 * edgeH;
    const rEmit = Math.max(0.022, 0.16 * hh);
    fx.field({
      name: 'motes', sprite: 'mote', at: emitAt,
      from3d: { shape: 'sphere', at: [ex, ey, ez], r: rEmit },
      count: glints * fx.intensity * (calm ? 0.5 : 1) * (1 - 0.12 * Math.abs(s)),
      life: [0.42, 0.72],
      speed: [0.3 * drift, drift],
      gravity: -0.2, drag: 1.5,
      size: [0.016, 0.038],
      sizeOver: keys([0, 0.35], [0.18, 1], [1, 0.2]),
      alphaOver: keys([0, 0], [0.16, 1], [0.62, 0.85], [1, 0]),
      color: ['core', 'accent', 'core'], glow: 0.6,
    });
  }
  fx.sound('wind', { at: 0.06, volume: 0.2, pitch: 1.35 });
  fx.sound('sparkle', { at: 0.12, volume: 0.32, pitch: 1.18 });
}

export default defineEffect({
  id: 'light.feather-edge-ripples',
  title: 'Feather edge ripples',
  category: 'light',
  use: 'Centre on a feathered wing, fan or cloak to run tiny wavelets of light along the edges of its feathers.',
  find: {
    en: [
      'tiny ripples along feather edges',
      'feather edge ripple shimmer',
      'tiny wavelets on feather rim',
      'light rippling along plumage edges',
    ],
    zh: ['羽毛边缘的细小涟漪', '羽缘微波', '羽毛边沿细纹闪光', '羽边涟漪'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 0.95,
  extentMax: 1.35,
  kind: 'rim',
  objects: ['feathers'],
  params: {
    count: { default: 4, min: 3, max: 5, about: 'Feathers in the fan, rounded to a whole number.' },
    length: { default: 1.02, min: 0.74, max: 1.32, about: 'Visible length of the tallest feather in game units.' },
    spread: { default: 0.84, min: 0.45, max: 1.05, about: 'Angle in radians from the middle to either edge of the fan.' },
    width: { default: 0.32, min: 0.22, max: 0.42, about: 'Width of a feather relative to its length.' },
    waves: { default: 9, min: 5, max: 12, about: 'Number of tiny ripple cells along each feather edge, rounded.' },
    rippleSize: { default: 0.12, min: 0.06, max: 0.18, about: 'Radius of each tiny ripple relative to a feather half-length.' },
    run: { default: 1.05, min: 0.5, max: 1.8, about: 'How many ripple waves travel from quill to tip during the play.' },
    glints: { default: 6, min: 3, max: 12, about: 'Tiny motes that lift off each feather.' },
    depth: { default: 0.32, min: 0.06, max: 0.58, about: 'How far the fan cups backward in 3D game units.' },
    drift: { default: 0.26, min: 0.08, max: 0.46, about: 'Speed at which loose motes drift off the feathers.' },
  },
  variants: {
    golden: {
      about: 'A broad warm gold fan with five feathers and slow rolling ripples.',
      colors: ['#ffc857', '#8a4b12', '#fff3b0', '#fffbe6'],
      params: { count: 5, spread: 0.9, run: 0.7, waves: 9 },
    },
    gale: {
      about: 'A quick gust of smaller, closer ripples with many bright motes blowing off the edges.',
      params: { run: 1.7, waves: 11, rippleSize: 0.085, glints: 12, drift: 0.44, spread: 0.96 },
    },
    hush: {
      about: 'Three close, slow feathers with a few large calm ripples and almost no motes.',
      params: { count: 3, spread: 0.52, run: 0.52, waves: 5, rippleSize: 0.17, glints: 4, drift: 0.1, width: 0.4 },
    },
  },
  build(fx) {
    ripplesAlongEdges(fx, false);
  },
  reduced(fx) {
    ripplesAlongEdges(fx, true);
  },
});
