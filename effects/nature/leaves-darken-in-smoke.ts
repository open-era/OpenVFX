import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { leafCluster, sootStain } from '../../shapes/leaves-darken-in-smoke.ts';

type Params =
  | 'height' | 'breadth' | 'smoke' | 'billow' | 'rise' | 'curl'
  | 'engulf' | 'darken' | 'shed' | 'ash' | 'leafSize';

const DUR = 3.4;
const smooth = (t: number): number => ease.smooth(clamp01(t));

/** One builder for the full and reduced-motion versions; `calm` eases the drift and swirl of the smoke. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { height, breadth, smoke, billow, rise, curl, engulf, darken, shed, ash, leafSize } = fx.p as
    Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const hk = height * k;
  const sw = breadth;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const motion = calm ? 0.42 : 1;
  const seed = fx.rand.range(1, 77);
  const open = (u: number): number => smooth(u / 0.07) * smooth((0.98 - u) / 0.15);
  const settle = (u: number): number => 0.14 * u + 0.86 * smooth(u / 0.55);

  // ---- 1. The standing leafy bough: three clusters at different depths so it has real thickness in space.
  const clusters = [
    { x: 0, z: 0.06, s: 1, stagger: 0, seedOff: 0, tilt: 0.02 },
    { x: -0.48 * sw, z: -0.55, s: 0.82, stagger: 0.035, seedOff: 11.3, tilt: -0.15 },
    { x: 0.50 * sw, z: 0.56, s: 0.88, stagger: -0.03, seedOff: 23.7, tilt: 0.15 },
  ];
  for (const c of clusters) {
    const hh = hk * 0.54 * c.s;
    const base = 0.12 + c.stagger;
    const span = Math.max(0.15, engulf);
    const darkI = (u: number): number => clamp01(darken * smooth((u - base) / span));
    const droopI = (u: number): number => 0.9 * darkI(u);
    const sootI = (u: number): number => 0.92 * darkI(u);
    const litI = (u: number): number => 1 - 0.45 * darkI(u);
    const sizeI = (u: number): number => hh * open(u);
    fx.shape(leafCluster, {
      name: 'bough', at: 0, dur: DUR, pos: [c.x * k, hh * 0.92, c.z * k], facing: 'upright',
      rot: c.tilt + fx.rand.range(-0.04, 0.04),
      size: [u => sizeI(u) * 0.94 * sw, sizeI],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { seed: seed + c.seedOff, darken: darkI, droop: droopI, soot: sootI, lit: litI },
      glow: soft ? 0.06 : 0,
    });
  }

  // ---- 2. Soot settling on the floor beneath the bough: contact shadow with darkened fallen leaves.
  const growG = (u: number): number => 0.5 + 0.5 * smooth(u / 0.55);
  const showG = (u: number): number => smooth(u / 0.14) * smooth((0.9 - u) / 0.2);
  fx.shape(sootStain, {
    name: 'floorSoot', space: 'ground', at: 0.06, dur: DUR,
    size: [u => 0.94 * sw * k * growG(u) * showG(u), u => 0.7 * sw * k * growG(u) * showG(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: {
      seed: seed + 5.7,
      grow: u => 0.62 + 0.38 * growG(u),
      fade: 1,
      leaves: Math.max(2, Math.min(6, Math.round(2 + shed * 0.24))),
    },
  });

  // ---- 3. Rolling smoke around the bough in 3D: emitted in a volume, curling upward and drifting through the leaves.
  fx.field({
    name: 'smoke', sprite: 'puff',
    count: Math.max(3, Math.round(smoke * fx.intensity)),
    at: 0.04, emit: 1.12, life: [1.45, 2.0],
    from: { shape: 'box', w: 1.75 * sw * k, h: 1.15 * hk, at: [0, hk * 0.58] },
    from3d: { shape: 'box', w: 1.75 * sw * k, h: 1.15 * hk, d: 1.25 * sw * k, at: [0, hk * 0.58, 0] },
    dir: Math.PI / 2, spread: 2.9,
    speed: [0.18 * k * motion, 0.68 * k * motion],
    gravity: -0.4 * rise * k, drag: 1.2,
    flow: { strength: 0.36 * curl * motion * k, z: 0.22 * curl * motion, scale: 0.62, scroll: 0.75 * motion },
    spin: [-0.8 * motion, 0.8 * motion],
    size: [billow * 0.55 * k, billow * k],
    sizeOver: keys([0, 0.34], [0.22, 1.0], [0.6, 1.2], [0.86, 0.74], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.86], [0.88, 0.3], [1, 0]),
    alpha: flat ? 0.85 : 0.5,
    color: ['secondary', 'accent', 'primary'], glow: 0,
  });

  // ---- 4. Wisps of smoke winding around the bough as bands in space: [x, y, z] paths that spiral as they climb.
  const wisp = (phase: number, radius: number, sweep: number, at: number, dirSign: number): void => {
    const path = (s: number, u: number): [number, number, number] => {
      const th = phase + dirSign * sweep * s + 0.35 * Math.sin(Math.PI * s);
      const r = radius * sw * k * (0.40 + 0.60 * Math.sin(Math.PI * clamp01(s * 0.9 + 0.05)));
      const y = 0.12 * hk + Math.pow(s, 0.88) * (hk * 1.04) + u * 0.2 * k + 0.07 * Math.sin(s * 7 + phase);
      return [Math.cos(th) * r, y, Math.sin(th) * r * 0.8];
    };
    fx.ribbon({
      name: 'smoke', at, dur: DUR * 0.88, segments: 28,
      tail: u => 0.94 * ease.inOut(clamp01((u - 0.08) / 0.78)),
      head: u => ease.out(clamp01(u / 0.5)),
      path,
      width: u => 0.46 * k * sw * Math.min(1, u * 7) * (1 - ease.smooth(clamp01((u - 0.64) / 0.36))),
      taper: s => 0.18 + Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(s))), 0.62),
      color: dirSign > 0 ? ['secondary', 'accent', 'primary'] : ['primary', 'secondary', 'accent'],
      alpha: flat ? 1 : 0.7, glow: 0,
    });
  };
  const ph1 = fx.rand.range(0, TAU);
  const ph2 = ph1 + Math.PI * 0.8 + fx.rand.range(-0.3, 0.3);
  wisp(ph1, 0.66, 5.2, 0.08, 1);
  wisp(ph2, 0.58, 4.4, 0.22, -1);

  // ---- 5. Loose leaves shaken off the bough: born through a sphere in 3D, tumbling down and darkening as they fall.
  fx.sprites({
    name: 'looseLeaves', sprite: 'petal',
    count: Math.max(2, Math.round(shed * fx.intensity)),
    at: 0.3, emit: 1.05, life: [1.2, 1.82],
    from: { shape: 'disc', r: 0.46 * sw * k, at: [0, hk * 0.68] },
    flight: {
      from3d: { shape: 'sphere', at: [0, hk * 0.68, 0], r: 0.62 * sw * k },
      tilt: 0.38, dragZ: 1.05, flowZ: 0.24 * motion,
    },
    dir: Math.PI / 2, spread: 2.7,
    speed: [0.35 * k * motion, 1.0 * k * motion],
    gravity: 2.3, drag: 1.15,
    wobble: { amp: 0.055 * motion, freq: 4.6 },
    size: [leafSize * 0.72 * k, leafSize * k], aspect: [1.5, 1.95],
    rot: [0, TAU], spin: [-3.6 * motion, 3.6 * motion],
    depthOffset: p => (p.r[3] - 0.5) * 0.85 * p.u,
    sizeOver: keys([0, 1], [0.14, 1], [0.72, 0.86], [0.95, 0], [1, 0]),
    alphaOver: fade(0.08, 0.28),
    color: ['primary', 'accent', 'secondary'], glow: soft ? 0.08 : 0,
  });

  // ---- 6. Fine soot flecks drifting through the smoke in 3D.
  fx.field({
    name: 'ashMotes', sprite: 'mote',
    count: Math.max(2, Math.round(ash * fx.intensity)),
    at: 0.12, emit: 1.6, life: [0.7, 1.3],
    from: { shape: 'box', w: 1.45 * sw * k, h: 1.15 * hk, at: [0, hk * 0.6] },
    from3d: { shape: 'box', w: 1.45 * sw * k, h: 1.15 * hk, d: 1.05 * sw * k, at: [0, hk * 0.6, 0] },
    speed: [0.06 * k, 0.34 * k * motion],
    gravity: 0.42, drag: 0.8, gravityZ: 0.06, dragZ: 0.9,
    flow: { strength: 0.16 * curl * motion, z: 0.1 * curl * motion, scale: 0.6, scroll: 0.7 * motion },
    size: [0.042 * k, 0.082 * k],
    sizeOver: keys([0, 0.35], [0.2, 1], [0.7, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.72, 0.8], [1, 0]),
    spin: [-2.4 * motion, 2.4 * motion],
    color: ['accent', 'primary', 'secondary'], glow: soft ? 0.22 : 0,
  });

  fx.sound('wind', { volume: 0.28, pitch: 0.68 });
  fx.sound('hiss', { at: DUR * 0.16, volume: 0.2, pitch: 0.62 });
  fx.sound('whoosh', { at: DUR * 0.2, volume: 0.14, pitch: 0.52 });
}

const build = (fx: Fx<Params>) => compose(fx, false);
const reduced = (fx: Fx<Params>) => compose(fx, true);

export default defineEffect({
  id: 'nature.leaves-darken-in-smoke',
  title: 'Leaves darkening in smoke',
  category: 'nature',
  use: 'Place at ground level around a leafy shrub or branch when a rolling cloud of smoke washes over it and blackens the leaves.',
  find: {
    en: ['green leaves darkening in smoke', 'leaves blackening in smoke', 'smoke smothers green leaves', 'soot-covered leaves darkening', 'tarnishing foliage in smoke'],
    zh: ['绿叶在烟雾中变暗', '烟雾熏黑绿叶', '浓烟笼罩树叶变黑', '烟气中的叶子发黑', '烟尘染暗枝叶'],
  },
  events: ['spawn'],
  timing: 'once', duration: DUR,
  center: [0, 1.05], extent: 2.75, extentMax: 3.9,
  kind: 'vapour', objects: [],
  elemental: true,
  params: {
    height: { default: 1.85, min: 1.35, max: 2.25, about: 'Height of the tallest leafy bough.' },
    breadth: { default: 1, min: 0.75, max: 1.35, about: 'How wide the bough and the smoke cloud spread around the stem.' },
    smoke: { default: 26, min: 10, max: 44, about: 'Number of smoke puffs rolling through the leaves.' },
    billow: { default: 0.36, min: 0.24, max: 0.46, about: 'Size of each smoke puff in units.' },
    rise: { default: 0.72, min: 0.25, max: 1.1, about: 'How strongly the smoke lifts as it billows.' },
    curl: { default: 0.7, min: 0.2, max: 1.2, about: 'How much the smoke curls and eddies around the leaves.' },
    engulf: { default: 0.56, min: 0.3, max: 0.8, about: 'Share of the play the smoke takes to blacken the leaves.' },
    darken: { default: 0.9, min: 0.35, max: 1, about: 'How deeply the leaves darken under the soot.' },
    shed: { default: 10, min: 3, max: 16, about: 'Number of loose leaves shaken off the bough.' },
    ash: { default: 26, min: 8, max: 44, about: 'Number of soot flecks drifting through the smoke.' },
    leafSize: { default: 0.18, min: 0.12, max: 0.24, about: 'Size of each loose falling leaf.' },
  },
  variants: {
    springGreen: {
      about: 'Fresh green leaves shed in thin dark wisps that only lightly tarnish them.',
      colors: ['#5fc94a', '#175c3d', '#e2f78a', '#f7ffe0'],
      params: { darken: 0.55, engulf: 0.72, smoke: 14, billow: 0.3, rise: 0.45, curl: 0.4, shed: 8 },
    },
    sootGale: {
      about: 'A fast, heavy black gale smothers and chars the leaves in a thick cloud.',
      colors: ['#8f96a8', '#0d1016', '#c7d0e0', '#f2f6ff'], speed: 1.12,
      params: { smoke: 42, billow: 0.46, rise: 0.95, curl: 1.15, engulf: 0.32, darken: 1, shed: 15, ash: 42 },
    },
    slowTarnish: {
      about: 'A slow, thin low smoke lightly browns the leaves while a few drift down.',
      speed: 0.82,
      params: { smoke: 11, billow: 0.26, rise: 0.3, curl: 0.32, engulf: 0.78, darken: 0.45, shed: 5, ash: 10 },
    },
    smallSprig: {
      about: 'A small potted sprig is swallowed by a tight puff of smoke and stains quickly.',
      scale: 0.64, params: { height: 1.35, breadth: 0.8, smoke: 10, billow: 0.24, shed: 4, ash: 10, darken: 0.75 },
    },
  },
  build, reduced,
});
