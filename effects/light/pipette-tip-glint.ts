import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { pipetteTips } from '../../shapes/pipette-tips.ts';
import { pipetteTipSide } from '../../shapes/pipette-tip-side.ts';

type Control = 'count' | 'radius' | 'length' | 'girth' | 'bore' | 'travel' | 'breadth' | 'ray';

function reflection(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { count, radius, length, girth, bore, travel, breadth, ray } = fx.p as Record<Control, number>;
    const n = Math.round(count);
    const spacing = 1.86 / n;
    const phase = fx.rand.angle();
    const reach = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => reach * ease.outCubic(clamp01(u / 0.15)) * ease.smooth(clamp01((0.96 - u) / 0.18));
    const start = 0.47 - 0.5 * travel;
    const scan = (u: number) => {
      const t = clamp01((u - start) / travel);
      return (n - 1 + 2.4 * breadth) * (t * 0.65 + ease.smooth(t) * 0.35) - 1.2 * breadth;
    };
    const profile = { count: n, spacing, length, girth, bore, phase };
    const light = { ...profile, scan, breadth, calm: calm ? 1 : 0,
      power: calm ? (u: number) => 0.62 * Math.sin(Math.PI * u) : 1 };
    const mid = 0.5 * (n - 1);
    fx.shape(pipetteTips, {
      name: 'tips', facing: 'upright', pos: [0, 0, 0] as Vec3,
      size, p: profile, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    });
    // Cross a tightly-framed orthogonal YZ plane through every tip so each nozzle becomes a true 3D fluted cone.
    const tipR = Math.min(0.16, spacing * girth);
    const sideHalfW = tipR * 1.35;
    for (let i = 0; i < n; i++) {
      fx.shape(pipetteTipSide, {
        name: 'tips', facing: [1, 0, 0] as Vec3,
        pos: (u): Vec3 => [(i - mid) * spacing * size(u), 0, 0],
        size: [(u) => size(u) * sideHalfW, size] as const,
        p: { halfW: sideHalfW, length, r: tipR, bore, phase: phase + i * 5.3 },
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      });
    }
    fx.shape(pipetteTips, {
      name: 'reflection', facing: 'upright', pos: (u): Vec3 => [0, 0, 0.03 * size(u)],
      size, p: { ...light, layer: 1 },
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.28,
    });
    fx.shape(pipetteTips, {
      name: 'glints', facing: 'upright', pos: (u): Vec3 => [0, 0, 0.06 * size(u)],
      size, p: { ...light, layer: 2, ray },
      color: fx.recoloured('glints', true) ? 'primary' : 'core', color2: 'primary', glow: 0.68,
    });
    fx.sound('sweep', { at: fx.duration * (start + 0.12 * travel), volume: 0.16, pitch: 1.65 });
  };
}

export default defineEffect({
  id: 'light.pipette-tip-glint', title: 'Glint across pipette tips', category: 'light',
  use: 'Center on a row of pipette tips when a lab tool is ready, or hide the tips to play the glint over a rack.',
  find: {
    en: ['glint sweeping along pipette tips', 'light catching pipette nozzles', 'multichannel pipette tip shimmer', 'lab dispenser rack gleam'],
    zh: ['一排移液枪吸头依次闪光', '移液器尖端扫光', '实验室多道移液器反光', '移液管尖端光泽'],
  },
  events: ['ui.select', 'pickup.item'], timing: 'once', duration: 1.6, extent: 2.2, extentMax: 3,
  kind: 'sweep', objects: ['tips'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 8, about: 'Number of tips sharing the sweep.' },
    radius: { default: 2.2, min: 1.5, max: 3, about: 'Half-size of the rack and its reflections in world units.' },
    length: { default: 0.56, min: 0.39, max: 0.66, about: 'Distance from the middle of the rack to the outlets as a fraction of radius.' },
    girth: { default: 0.32, min: 0.22, max: 0.39, about: 'Socket radius as a fraction of the spacing between tips.' },
    bore: { default: 0.16, min: 0.09, max: 0.32, about: 'Width of the narrow outlet relative to the socket.' },
    travel: { default: 0.76, min: 0.5, max: 0.86, about: 'Fraction of the play spent crossing the row.' },
    breadth: { default: 1.05, min: 0.72, max: 1.65, about: 'How far the reflection spreads onto neighboring tips.' },
    ray: { default: 0.23, min: 0.13, max: 0.29, about: 'Length of the vertical glint rays relative to the rack radius.' },
  },
  variants: {
    micro: { about: 'Eight fine tips catch a crisp blue inspection light in quick succession.',
      colors: ['#77cff5', '#24528d', '#94ffff', '#f5ffff'], params: { count: 8, length: 0.43, breadth: 0.8, travel: 0.61, ray: 0.16 } },
    wideBore: { about: 'Three broad sample tips take a slow pass of warm light.',
      colors: ['#ecac47', '#7d4337', '#ffdf98', '#fffbe2'], params: { count: 3, bore: 0.32, girth: 0.38, length: 0.64, travel: 0.86 } },
    sterile: { about: 'A broad mint reflection lights up adjacent long tips without sharp stars.',
      colors: ['#69e9c5', '#1e595d', '#cbfff1'], params: { length: 0.65, breadth: 1.6, girth: 0.24 }, parts: { glints: { off: true } } },
  },
  build: reflection(false), reduced: reflection(true),
});
