import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { paintCloud, paintPool } from '../../shapes/paint-mist-plate.ts';

type P = 'radius' | 'rise' | 'swirl' | 'density' | 'puffs' | 'puffSize' | 'droplets' | 'dropSize' | 'bands';

const PERIOD = 4;
const RELEASE = 0.8;
const UP = Math.PI / 2;
const PLATE_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0], [0.58, 0], [0.62, 0.012], [0.80, 0.05], [0.97, 0.09], [1.02, 0.125], [1.03, 0.17], [1.0, 0.205],
  [0.94, 0.222], [0.88, 0.228], [0.72, 0.232], [0.45, 0.236], [0, 0.238],
];

/** Shared builder for the full-motion and reduced-motion plays; `calm` slows the swirl and calms the mist. */
function paintMist(calm: boolean) {
  return function build(fx: Fx<P>): void {
    const { radius, rise, swirl, density, puffs, puffSize, droplets, dropSize, bands } = fx.p as Record<P, number>;
    const k = Math.sqrt(fx.intensity);
    const R = radius * k;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const motion = calm ? 0.3 : 1;
    const phase = fx.rand.next();
    const phase2 = fx.rand.next();
    const bandCount = Math.max(2, Math.min(5, Math.round(bands)));

    // Contact mark on the floor: the wet paint puddle and its satellite droplets under the plate.
    fx.shape(paintPool, {
      name: 'paintPool', space: 'ground', pos: [0, 0], size: [1.62 * R, 1.36 * R],
      color: 'accent', color2: 'secondary', color3: 'primary', glow: soft ? 0.12 : 0,
      p: { spread: 0.75 + 0.3 * swirl, phase, thin: 1 },
      close: { size: keys([0, 1], [0.5, 0.86], [1, 0]), p: { thin: keys([0, 1], [0.5, 0.88], [1, 0]) } },
    });

    // Volumetric body of paint mist around the plate, with the billowing wreath as its flat fallback.
    const cloudW = 1.9 * R;
    const cloudH = (0.72 + 0.14 * rise) * R;
    fx.volume({
      name: 'paintCloud', material: 'smoke', fallback: paintCloud,
      pos: [0, cloudH * 0.56, 0], size: [cloudW, cloudH], thickness: 1.05,
      density: 1.0 + 0.45 * density, turbulence: (0.75 + 0.5 * swirl) * (calm ? 0.55 : 1), flow: 0.4 * motion,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.14 : 0,
      p: { swirl: swirl * (calm ? 0.55 : 1), density: 0.55 + 0.45 * density, phase, thin: 1 },
      close: { size: keys([0, 1], [0.5, 0.84], [1, 0]), p: { thin: keys([0, 1], [0.55, 0.88], [1, 0]) } },
    });

    // Billowing paint mist puffs rising and curling in a cone around and above the plate.
    const coneH = (0.85 + 0.3 * rise) * R;
    const coneR = (0.92 + 0.14 * swirl) * R;
    fx.field({
      name: 'paintPuffs', sprite: 'puff',
      rate: puffs * fx.intensity * (0.7 + 0.3 * density),
      life: [1, 2],
      from3d: { shape: 'cone', at: [0, 0.14 * R, 0], h: coneH, r: coneR },
      dir: UP, spread: 1.35,
      speed: [0.06 * motion, 0.36 * motion * (0.7 + 0.3 * swirl)],
      gravity: -0.22 * motion, drag: 1.15,
      flow: { strength: 0.2 * swirl * motion, scale: 0.85, scroll: 0.45 * motion, z: 0.14 * swirl * motion },
      size: [puffSize * 0.55 * R, puffSize * 1.15 * R],
      sizeOver: keys([0, 0.3], [0.16, 0.82], [0.66, 1.08], [1, 1.16]),
      alpha: soft ? 0.62 : 1,
      alphaOver: keys([0, 0], [0.14, 1], [0.68, 0.82], [1, 0]),
      color: ['secondary', 'primary', 'accent', 'core'],
      glow: soft ? 0.15 : 0,
      close: { size: keys([0, 1], [0.42, 0.72], [1, 0]) },
    });

    // The plate itself: a lathe-turned solid dish with a painted rim ring that catches the light.
    fx.mesh({
      name: 'plate', geometry: { kind: 'lathe', profile: PLATE_PROFILE, segments: 24 }, size: R,
      color: 'core', color2: 'secondary', color3: 'accent', rim: 0.38, emissive: 0.02, fallback: 'none',
      close: { size: keys([0, 1], [0.5, 0.86], [1, 0]) },
    });
    fx.mesh({
      name: 'plate', geometry: 'ring3', size: 0.99 * R, pos: [0, 0, 0.155 * R],
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.45, emissive: 0.1, fallback: 'none',
      close: { size: keys([0, 1], [0.5, 0.86], [1, 0]) },
    });

    // Painted swirl bands: vertical hoops set at angles around the plate in 3D, each turning once per loop.
    for (let i = 0; i < bandCount; i++) {
      const g = i / Math.max(1, bandCount - 1);
      const a0 = phase2 * TAU + i * (TAU / bandCount);
      const dir = i % 2 === 0 ? 1 : -1;
      const rho = phase2 * TAU + i * 0.92;
      const Rx = (1.16 + 0.13 * g) * R * (0.92 + 0.12 * swirl);
      const Rv = (0.22 + 0.055 * g) * R * (0.74 + 0.26 * rise);
      const yc = (0.34 + 0.10 * i) * R * (0.78 + 0.22 * rise);
      const w0 = (0.145 + 0.05 * (i % 2)) * R * (0.8 + 0.2 * density) * (flat ? 1 : 1.1);
      const phi = phase2 * TAU + i * 1.7;
      fx.ribbon({
        name: 'paintSwirl', segments: 34,
        path: (s, u) => {
          const ang = a0 + TAU * (s + dir * u);
          const wave = Math.sin(2 * ang + phi);
          const reach = Rx * (1 + 0.07 * wave);
          const x = reach * Math.cos(ang) * Math.cos(rho);
          const y = yc + Rv * Math.sin(ang + 0.28 * swirl * wave) + 0.04 * R * Math.sin(3 * ang + phi);
          const z = reach * Math.cos(ang) * Math.sin(rho) + (0.18 + 0.08 * g) * R * swirl * wave;
          return [x, y, z];
        },
        width: u => w0 * (0.74 + 0.26 * Math.sin(TAU * (u + g * 0.4) + phi)),
        taper: s => 0.36 + 0.64 * (0.5 + 0.5 * Math.sin(TAU * s + phi)),
        color: ['secondary', 'primary', 'accent', 'primary', 'secondary'],
        alpha: 1, glow: soft ? 0.4 : 0,
        close: { size: keys([0, 1], [0.45, 0.78], [0.88, 0], [1, 0]), alpha: keys([0, 1], [0.45, 0.86], [0.88, 0], [1, 0]) },
      });
    }

    // Paint droplets flung up and out from around the plate rim, falling under real gravity.
    fx.field({
      name: 'paintDrops', sprite: 'mote',
      rate: droplets * fx.intensity,
      life: [0.7, 1],
      from3d: { shape: 'box', w: 2.0 * R, h: 0.22 * R, d: 1.7 * R, at: [0, 0.27 * R, 0] },
      dir: UP, spread: 1.7,
      speed: [1.1 * motion, 2.5 * motion * (0.75 + 0.25 * swirl)],
      gravity: 4.8, drag: 0.4,
      size: [dropSize * 0.55 * R, dropSize * R],
      sizeOver: keys([0, 1], [0.25, 1], [0.86, 0.85], [1, 0.3]),
      alpha: soft ? 0.95 : 1,
      alphaOver: keys([0, 0], [0.08, 1], [0.82, 0.92], [1, 0]),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.55 : 0,
      close: { size: keys([0, 1], [0.35, 0], [1, 0]) },
    });

    fx.sound('wind', { loop: true, volume: 0.17, pitch: 0.74 });
  };
}

export default defineEffect({
  id: 'ambient.paint-mist-plate',
  title: 'Paint mist around a plate',
  category: 'ambient',
  use: 'Place on a plate resting on a table or floor when colourful paint mist should churn and splash around it.',
  find: {
    en: ['paint mist around plate', 'colourful paint fog swirling around a plate', 'dye mist wreathing a dish', 'paint vapour curling around a plate', 'painted plate with mist'],
    zh: ['盘子周围的彩绘薄雾', '颜料雾环绕盘子', '彩色漆雾缠绕盘子', '雾中彩盘'],
  },
  events: ['weather.fog'],
  timing: 'loop', duration: PERIOD, release: RELEASE,
  extent: 2.05, extentMax: 2.9, center: [0, 0.55],
  kind: 'vapour', objects: ['plate'],
  params: {
    radius: { default: 1, min: 0.78, max: 1.28, about: 'Size of the plate and the span of the mist around it.' },
    rise: { default: 1, min: 0.55, max: 1.6, about: 'How high the paint mist and swirl bands climb above the plate.' },
    swirl: { default: 1, min: 0.45, max: 1.65, about: 'Twist and turbulence of the paint mist and bands.' },
    density: { default: 1, min: 0.6, max: 1.5, about: 'Thickness and opacity of the paint mist.' },
    puffs: { default: 34, min: 12, max: 68, about: 'Paint mist puffs emitted per second.' },
    puffSize: { default: 0.38, min: 0.24, max: 0.54, about: 'Half-width of the largest paint mist puffs.' },
    droplets: { default: 14, min: 4, max: 32, about: 'Paint droplets flung per second.' },
    dropSize: { default: 0.07, min: 0.045, max: 0.11, about: 'Half-width of the largest paint droplets.' },
    bands: { default: 3, min: 2, max: 5, about: 'Number of painted swirl bands around the plate.' },
  },
  variants: {
    oilSlick: {
      about: 'Bold rainbow paint mist with extra swirl bands for a vivid oil-slick plate.',
      colors: ['#ff2d95', '#6b2dff', '#3cf0ff', '#fff7c2'],
      params: { swirl: 1.5, bands: 4, density: 1.2, droplets: 22, dropSize: 0.085 },
    },
    pastelBloom: {
      about: 'Soft pastel paint mist drifts gently around the plate with only a few splashes.',
      colors: ['#ff9ecf', '#b28dff', '#ffd36b', '#fff5fb'],
      params: { swirl: 0.6, density: 0.82, puffSize: 0.44, droplets: 6, bands: 2, rise: 1.15 },
      speed: 0.75,
    },
    splashy: {
      about: 'Thick bright paint splatters heavily and flings big droplets around the plate.',
      colors: ['#ff7a1a', '#c1124b', '#ffd23f', '#fff6e0'],
      params: { droplets: 30, dropSize: 0.105, density: 1.35, swirl: 1.35, bands: 5, puffSize: 0.42 },
      speed: 1.15,
    },
  },
  build: paintMist(false),
  reduced: paintMist(true),
});
