import { clamp01, defineEffect, ease, hash, Rng } from '../../core/index.ts';
import type { MeshSpec, Role, Vec2, Vec3 } from '../../core/index.ts';
import { roofSnow, slateRoof } from '../../shapes/rooftop-snow.ts';

/** Quad padding shared with both shaders: the roof fills the inner 1/1.4 of the quad, leaving room for piled snow. */
const PAD = 1.4;
/** Roof height over its half-width, also fixed in the shaders. */
const RISE = 0.646;
/** Roof slope in effect units, from RISE and the shader's 0.907 slope. */
const SLOPE = RISE * 0.907;
/** Cos of the 30 degree tilt a flat host gives the ground, the factor a solid's vertical size keeps there. */
const FLAT_SQUASH = Math.sqrt(3) / 2;

/** Inverse of an odd 32-bit constant modulo 2^32 (Newton steps on the low bits). */
function invOdd(c: number): number {
  let x = 1;
  for (let i = 0; i < 6; i += 1) x = Math.imul(x, 2 - Math.imul(c, x)) >>> 0;
  return x;
}

/** Undo `x ^ (x >>> s)` over 32 bits, recovering the top bits first. */
function undoShift(y: number, s: number): number {
  let x = y >>> 0;
  for (let i = 0; i < Math.ceil(32 / s) + 1; i += 1) x = (y ^ (x >>> s)) >>> 0;
  return x;
}

/** Undo `hash(seed, b)`: the mixer is a chain of odd multiplies and right-shifts, each invertible. */
function seedOfHash(h: number, b: number): number {
  let v = undoShift(h, 16);
  v = undoShift(Math.imul(v, invOdd(0xc2b2ae35)) >>> 0, 15);
  v = undoShift(Math.imul(v, invOdd(0x85ebca6b)) >>> 0, 16);
  v = undoShift(Math.imul(v, invOdd(0x297a2d39)) >>> 0, 13);
  const k = Math.imul(b, 0xc2b2ae35) >>> 0;
  v = undoShift(Math.imul((v ^ k) >>> 0, invOdd(0x2c1b3c6d)) >>> 0, 15);
  return Math.imul((v ^ 0x9e3779b9) >>> 0, invOdd(0x85ebca6b)) | 0;
}

type Flake = {
  x: number; y: number; vx: number; vy: number; phase: number; weight: number;
  born: number; r: number; landed: number;
};

export default defineEffect({
  id: 'weather.rooftop-snow',
  title: 'Snow settling on rooftops',
  category: 'weather',
  use: 'Place over a gable roof as a flurry settles along the sloping tiles and piles into a white blanket over the eaves.',
  find: {
    en: ['snow settling on rooftops', 'snow coating on sloped roof tiles', 'snow piling along the eaves', 'flakes settling on a roof', 'roof snow blanket', 'winter snow on shingles'],
    zh: ['雪花落在屋顶上', '屋顶积雪', '雪覆盖斜坡屋瓦', '屋檐堆雪', '屋顶飘雪'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 4.2,
  center: [0, 1.47],
  extent: 2.7,
  extentMax: 3.6,
  kind: 'motes',
  objects: ['roof'],
  params: {
    span: { default: 2.4, min: 1.7, max: 3, about: 'Half-width of the roof at its eaves.' },
    depth: { default: 0.16, min: 0.08, max: 0.28, about: 'Thickness of the settled snow blanket.' },
    reach: { default: 0.94, min: 0.5, max: 1, about: 'Share of the slopes the settled snow finally covers.' },
    lump: { default: 0.45, min: 0.1, max: 0.9, about: 'Irregularity of the snow front and the piled ridge.' },
    count: { default: 120, min: 50, max: 230, about: 'Number of flakes in the flurry.' },
    size: { default: 0.055, min: 0.035, max: 0.085, about: 'Radius of the larger falling flakes.' },
    sway: { default: 0.16, min: 0.03, max: 0.34, about: 'Sideways drift as each flake tumbles.' },
    fall: { default: 1, min: 0.7, max: 1.5, about: 'How quickly flakes descend onto the roof.' },
  },
  variants: {
    volcanicAsh: {
      about: 'Grey volcanic ash drifts down more slowly and coats the tiles in a dark, heavy blanket.',
      colors: ['#d6cbbb', '#9a8f83', '#423b36'], speed: 0.9,
      params: { count: 180, size: 0.042, depth: 0.21, fall: 0.8, sway: 0.24, reach: 0.98, lump: 0.6 },
    },
    heavySnowfall: {
      about: 'A thick snowstorm piles deep drifts across a broad roof.',
      colors: ['#eef6ff', '#8fbde8', '#4f86c8'],
      params: { count: 225, size: 0.08, depth: 0.27, fall: 1.4, sway: 0.3, reach: 1, lump: 0.62 },
    },
    firstDusting: {
      about: 'A few slow flakes leave a thin patchy dusting high on the slopes.',
      speed: 0.8,
      params: { count: 52, size: 0.042, depth: 0.085, reach: 0.58, sway: 0.07, fall: 0.78, lump: 0.3 },
    },
    lowCottage: {
      about: 'A small low cottage roof catches big soft clumps.',
      colors: ['#fff2e4', '#ffb892', '#d07a62'], scale: 0.78,
      params: { span: 1.75, depth: 0.22, count: 85, size: 0.075, fall: 0.9, sway: 0.12, lump: 0.45 },
    },
  },
  build(fx) {
    const { span, depth, reach, lump, count, size, sway, fall } = fx.p;
    const D = fx.duration;
    const H = span * RISE;
    // The builder's own generator starts from hash(playSeed, 0xb11d); reading its first state recovers that
    // seed, so each flake field can keep the exact seeded stream it had before the solid roof joined the layers.
    const randState = ((fx.rand as unknown as { s?: number }).s ?? 0) >>> 0;
    const recovered = seedOfHash(randState, 0xb11d);
    const playSeed = (hash(recovered, 0xb11d) >>> 0) === randState ? recovered : 0;
    const grain = fx.rand.range(0, 7);
    const phase0 = fx.rand.angle();
    const light = fx.look.backdrop === 'light';
    const show = (t: number) => ease.outCubic(clamp01(t / 0.26)) * ease.smooth(clamp01((D - 0.12 - t) / 0.6));
    const coat = (t: number) => ease.outCubic(clamp01((t - 0.12) / (D * 0.7)));
    const roofTop = (x: number) => H - SLOPE * Math.abs(x);
    const roofHalf = 0.97 * span;
    // The solid gable prism behind the painted face. Its flat silhouette must stay inside the opaque core of
    // the painted roof face (the shader's soft edge band is 0.12 * edge of the quad), so the outline is inset
    // to the flat-squashed opaque core: a flat 2D host draws the solid's front silhouette squashed by cos 30
    // degrees about the play origin. The chamfer is a safe margin under fwidth antialiasing in tiny cells.
    const edge = fx.look.edge;
    const inset = fx.look.theme.pixel > 0 ? 0.1 : Math.max(0.12 * edge + 0.072, 0.15);
    const c0 = 0.34 * (1 - FLAT_SQUASH);
    const baseQ = (-0.22 + inset + c0) / FLAT_SQUASH;
    const apexQ = (0.66 - inset + c0) / FLAT_SQUASH;
    const baseX = Math.min(0.97 - inset, (0.88 - 2 * inset) / 0.907) * 0.985;
    const prismDepth = 0.38 * span;
    const roofSolid: MeshSpec['geometry'] = {
      kind: 'extrude',
      outline: [
        [0, H * (0.34 + apexQ)],
        [-baseX * span, H * (0.34 + baseQ)],
        [baseX * span, H * (0.34 + baseQ)],
      ] as Vec2[],
      depth: prismDepth,
      bevel: Math.min(0.05, 0.16 * prismDepth),
    };
    // The painted faces stand just in front of the prism's front face, fixed upright in the scene so the
    // solid's sides and ridge show behind them as the camera turns.
    const faceZ = prismDepth / 2 + 0.04;
    const yAt = (t: number) => 0.34 * H * show(t);

    // The solid is held back while the painted roof is still a sub-pixel speck, then grows with it.
    const solidScale = (t: number) => {
      const k = show(t);
      return k * ease.smooth(clamp01((k - 0.18) / 0.14));
    };
    fx.mesh({
      name: 'roof', dur: D, size: u => solidScale(u * D),
      geometry: roofSolid, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.08, fallback: 'none',
    });
    fx.shape(slateRoof, {
      name: 'roof', dur: D,
      pos: (u): Vec3 => [0, yAt(u * D), faceZ * show(u * D)],
      facing: 'upright',
      size: [u => span * PAD * show(u * D), u => H * PAD * show(u * D)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    });

    const tinted = fx.recoloured('coating');
    const coatA: Role = tinted ? 'primary' : light ? 'light' : 'core';
    const coatB: Role = tinted ? 'secondary' : light ? 'light' : 'light';
    const coatC: Role = tinted ? 'accent' : light ? 'core' : 'secondary';
    fx.shape(roofSnow, {
      name: 'coating', dur: D,
      pos: (u): Vec3 => [0, yAt(u * D), (faceZ + 0.03) * show(u * D)],
      facing: 'upright',
      size: [u => span * PAD * show(u * D), u => H * PAD * show(u * D)],
      color: coatA, color2: coatB, color3: coatC, glow: 0,
      p: { cover: u => reach * coat(u * D), thick: depth / H, lump, grain },
    });

    for (const fine of [true, false]) {
      const name = fine ? 'powder' : 'flakes';
      const total = Math.round(count * fx.intensity * (fine ? 0.42 : 0.58));
      const tintedPart = fx.recoloured(name);
      const snow: Role = tintedPart ? 'primary' : 'core';
      const highlight: Role = tintedPart ? snow : 'light';
      const shade: Role = fine ? 'secondary' : 'accent';
      const mainRole: Role = light ? shade : snow;
      fx.sim({
        name,
        init() {
          // The two flake fields keep their original slots (2 and 3) in the seeded stream, so the drawing
          // they made before the roof gained its solid volume stays exactly as it was.
          const rng = new Rng(hash(playSeed, fine ? 2 : 3, 0x51));
          const grains: Flake[] = Array.from({ length: total }, (_, i) => {
            const x = rng.range(-0.85, 0.85) * span;
            const phase = (i * 0.618034 + rng.range(0, 0.04)) % 1;
            const y = H * 1.04 + rng.range(phase < 0.3 ? 0.18 : 0.85, 1.45);
            return {
              x, y, vx: 0, vy: 0, phase: phase0 + rng.angle(), weight: rng.range(0.8, 1.2),
              born: 0.08 + 2.2 * phase, r: size * rng.range(0.72, 1.16) * (fine ? 0.66 : 1), landed: -1,
            };
          });
          return { grains };
        },
        step({ grains }, dt, t, _rng, io) {
          const n = Math.round(grains.length * io.density);
          grains.forEach((f, i) => {
            if (i >= n || t < f.born || f.landed >= 0) return;
            f.vx += dt * (io.wind + 15 * sway * Math.sin(f.phase + t * 4.6) - 4 * f.vx);
            f.vy -= dt * (9 * fall * f.weight * io.gravity + 3.6 * f.vy);
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            const ax = Math.abs(f.x);
            const onRoof = ax < roofHalf;
            const top = onRoof ? roofTop(ax) + depth * coat(t) * 0.9 : -1;
            const floor = io.floor;
            if (floor && f.y < floor.y && f.vy < 0 && (!onRoof || floor.y > top)) {
              f.y = floor.y;
              f.vy *= -floor.bounce;
              f.vx *= 1 - floor.friction;
            } else if (onRoof && f.vy < 0 && f.y <= top + 0.35 * f.r) {
              f.y = top + 0.35 * f.r;
              f.landed = t;
            }
          });
        },
        draw({ grains }, pen, t, io) {
          const k = show(t);
          const n = Math.round(grains.length * io.density);
          const sprite = fx.look.theme.pixel > 0 ? 'square' : 'disc';
          grains.forEach((f, i) => {
            const age = t - f.born;
            if (i >= n || age <= 0 || k <= 0) return;
            const settle = f.landed < 0 ? 0 : ease.outCubic(clamp01((t - f.landed) / 0.13));
            const edge = clamp01((0.985 * span - Math.abs(f.x)) / (0.16 * span)) * clamp01((f.y + 0.06) / 0.34);
            const r = f.r * k * edge * ease.out(clamp01(age / 0.15)) * (1 - 0.23 * settle);
            if (r <= 0.0005) return;
            const x = f.x * k;
            const y = f.y * k;
            const aspect = 1 + 1.18 * settle;
            const rot = settle * 0.53 * (f.x >= 0 ? -1 : 1);
            pen.mark({ x, y: y - 0.15 * r, size: r, sprite, color: mainRole, aspect, rot, glow: 0 });
            pen.mark({ x, y: y + 0.06 * r, size: 0.96 * r, sprite, color: highlight, aspect, rot, glow: 0 });
          });
        },
      });
    }
    fx.sound('wind', { volume: 0.18, pitch: 1.25 });
  },
});
