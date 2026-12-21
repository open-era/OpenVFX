import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { causticWeb, poolWash, tadpoleDart } from '../../shapes/tadpole-caustic-web.ts';

type Params = 'radius' | 'tadpoles' | 'tadpoleSize' | 'dart' | 'flash' | 'cells' | 'webSpeed' | 'thickness' | 'warp' | 'ripples';

/** Four seconds: 60 drawings in toon (15 fps) and 48 in pixel (12 fps), so stepped loops never stutter. */
const PERIOD = 4;
/** Seconds the gentle shrink takes after stop(). */
const RELEASE = 0.9;

/**
 * Shared builder for normal and calm playback. In the calm version the web holds still, the
 * tadpoles swim steadily instead of bursting, and fewer flashes and ripples are drawn.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const S = p.radius * k;
  const flat = fx.look.solid > 0;
  const cycles = calm ? 0 : Math.round(p.webSpeed);
  const dart = calm ? 0.24 : p.dart;
  const flashBoost = calm ? 0.4 : 1;
  const seedPhase = fx.rand.range(0, TAU);
  const spin = fx.rand.range(-0.5, 0.5);

  // ---- The pool floor: ambient wash of refracted light, laid flat in the world.
  fx.shape(poolWash, {
    name: 'pool', space: 'ground', dur: PERIOD, size: S,
    color: flat ? 'accent' : 'primary', color2: flat ? 'accent' : 'secondary', glow: 0.35,
    p: { radius: 0.84, cycles, phase: seedPhase, ripples: calm ? Math.min(1, p.ripples) : p.ripples },
    close: { size: keys([0, 1], [0.88, 0]) },
  });

  // ---- The caustic web: bright filaments and focal knots rippling across the floor.
  fx.shape(causticWeb, {
    name: 'web', space: 'ground', dur: PERIOD, size: S,
    color: 'core', color2: 'primary', color3: flat ? 'secondary' : 'accent', glow: 0.9,
    p: { cells: p.cells, cycles, width: p.thickness, warp: p.warp, spin, radius: 0.88, phase: seedPhase * 0.63 },
    close: { size: keys([0, 1], [0.9, 0]) },
  });

  // ---- Tadpoles: each hovers with a wiggling tail, then bursts forward in a dart and flashes.
  const nTad = Math.max(1, Math.round(p.tadpoles * k * (calm ? 0.7 : 1)));
  const baseSize = p.tadpoleSize * k;
  for (let i = 0; i < nTad; i++) {
    const m = 2 + (i % 3);
    const dir = i % 2 === 0 ? 1 : -1;
    const theta = fx.rand.next() * TAU;
    const off = fx.rand.next();
    const off2 = fx.rand.next();
    const rc = Math.sqrt(fx.rand.next()) * S * 0.42;
    const ca = fx.rand.next() * TAU;
    const cx = Math.cos(ca) * rc;
    const cy = Math.sin(ca) * rc;
    const rr = S * fx.rand.range(0.075, 0.15);
    const wamp = fx.rand.range(0.4, 1.1);
    const sz = baseSize * fx.rand.range(0.82, 1.16);
    const ph0 = fx.rand.next() * TAU;
    const amp = dart / m;
    const phi = (u: number): number => theta + dir * (TAU * u + amp * Math.sin(TAU * m * (u - off)));
    const dphi = (u: number): number => dir * TAU * (1 + dart * Math.cos(TAU * m * (u - off)));
    const rad = (u: number): number => rr * (1 + 0.22 * wamp * Math.sin(TAU * 2 * (u - off2)));
    const drad = (u: number): number => rr * 0.22 * wamp * TAU * 2 * Math.cos(TAU * 2 * (u - off2));
    const pos = (u: number): Vec2 => {
      const a = phi(u);
      const r = rad(u);
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    };
    const head = (u: number): number => {
      const a = phi(u);
      const r = rad(u);
      const da = dphi(u);
      const dr = drad(u);
      return Math.atan2(dr * Math.sin(a) + r * Math.cos(a) * da, dr * Math.cos(a) - r * Math.sin(a) * da);
    };
    const fast = (u: number): number => {
      const c = 0.5 + 0.5 * Math.cos(TAU * m * (u - off));
      return c * c;
    };
    fx.shape(tadpoleDart, {
      name: 'tadpoles', space: 'ground', dur: PERIOD,
      pos, rot: head,
      size: (u: number) => sz * (1 + 0.22 * fast(u)),
      color: 'core', color2: 'secondary', color3: flat ? 'secondary' : 'accent', glow: 0.3,
      p: {
        phase: (u: number) => ph0 + dir * TAU * 6 * u,
        wag: (u: number) => 0.46 + 0.36 * fast(u),
        flash: (u: number) => 0.32 + 0.68 * flashBoost * fast(u),
        wave: 7,
      },
      close: { size: keys([0, 1], [0.9, 0]) },
    });
  }

  // ---- Flashes of light twinkling through the water above the floor (a 3D volume of glints).
  fx.field({
    name: 'flashes', space: 'ground', sprite: 'flare',
    rate: p.flash * fx.intensity * (calm ? 0.55 : 1), life: [0.25, 0.5],
    from3d: { shape: 'box', w: S * 1.3, h: S * 1.3, d: 0.7, at: [0, 0, 0.45] },
    speed: [0.02, 0.14], drag: 3,
    size: [0.06, 0.13],
    sizeOver: keys([0, 0], [0.45, 1], [0.75, 0.9], [1, 0.15]),
    alphaOver: keys([0, 0], [0.18, 1], [0.55, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 1,
    close: { size: keys([0, 1], [1, 0]) },
  });

  fx.sound('water', { loop: true, volume: 0.22, pitch: 0.82 });
  fx.sound('bubble', { at: 0.7, volume: 0.16, pitch: 1.2 });
  fx.sound('sparkle', { at: 2.1, volume: 0.14, pitch: 1.1 });
}

export default defineEffect({
  id: 'water.tadpole-caustic-darts',
  title: 'Tadpoles flashing through pool caustics',
  category: 'water',
  use: 'Place on a sunlit patch of shallow pool floor: a rippling caustic light web covers the bottom while small tadpoles dart through it in bright flashes.',
  find: {
    en: ['tadpoles flashing through pool caustics', 'tadpoles darting in sunlit pool', 'darting tadpoles under caustics', 'pond tadpoles sunlight web', 'shallow pool tadpole flashes'],
    zh: ['蝌蚪穿过池底焦散', '蝌蚪游动', '阳光池水焦散', '池塘蝌蚪', '水底光网'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0.3,
  release: RELEASE,
  extent: 2.2,
  extentMax: 3.5,
  kind: 'flock',
  objects: [],
  elemental: true,
  params: {
    radius: { default: 2.2, min: 1.5, max: 3.4, about: 'Half-size of the sunlit patch of pool floor, in units.' },
    tadpoles: { default: 8, min: 4, max: 12, about: 'Number of tadpoles darting across the pool; rounded to a whole number.' },
    tadpoleSize: { default: 0.46, min: 0.26, max: 0.6, about: 'Half-length of a tadpole in units.' },
    dart: { default: 0.72, min: 0.2, max: 0.95, about: 'How sharply each tadpole hovers and then bursts forward: 0.2 a steady swim, 0.95 a sudden dash.' },
    flash: { default: 14, min: 0, max: 34, about: 'Light flashes twinkling in the water column per second; 0 for none.' },
    cells: { default: 3, min: 1.6, max: 5.5, about: 'Density of caustic cells across the pool: low values draw wide cells, high values a fine web.' },
    webSpeed: { default: 1, min: 0, max: 3, about: 'Caustic flow cycles per loop; 0 holds the web still. Rounded to a whole number so the loop stays seamless.' },
    thickness: { default: 1, min: 0.5, max: 2, about: 'Width of the bright caustic lines: 0.5 fine threads, 2 bold luminous bands.' },
    warp: { default: 1, min: 0, max: 2.2, about: 'How strongly the caustic cells bend and stretch as the water moves; 0 keeps crisp geometric cells.' },
    ripples: { default: 2, min: 0, max: 4, about: 'Rings of light rippling across the pool floor; 0 for none. Rounded to a whole number.' },
  },
  variants: {
    sunlit: {
      about: 'Warm golden afternoon sun: bright amber caustics with quick darts and many flashing glints.',
      colors: ['#ffd45e', '#ff9b2f', '#fff6c9'],
      params: { flash: 26, dart: 0.85, cells: 2.6, webSpeed: 2 },
    },
    moonlit: {
      about: 'Cold night water: deep blue slow caustics with a few large, sleepy tadpoles.',
      colors: ['#4fa8ff', '#1b3a9e', '#bfe9ff'],
      params: { flash: 5, tadpoles: 5, tadpoleSize: 0.52, dart: 0.35, webSpeed: 1 },
      speed: 0.7,
    },
    frenzy: {
      about: 'Feeding time: a crowded pool of small tadpoles dashing through a tight bright web.',
      colors: ['#ff7ad9', '#7a2bd6', '#fff0fb'],
      params: { tadpoles: 12, tadpoleSize: 0.26, dart: 0.95, flash: 32, cells: 4.6 },
      speed: 1.2,
    },
    still: {
      about: 'A quiet pond surface: no ripples or flashing glints, just tadpoles drifting through a steady web.',
      params: { flash: 0, ripples: 0, dart: 0.3, webSpeed: 0, cells: 2.4 },
      parts: { flashes: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
