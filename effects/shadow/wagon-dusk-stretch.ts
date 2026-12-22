import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { duskYard, wagonGeometry, wagonShadow, wagonSideShape } from '../../shapes/wagon-dusk-stretch.ts';

type Param = 'length' | 'settle' | 'slant' | 'wagon' | 'dusk' | 'yard' | 'wagons' | 'motes';

// Local half-length of the wagon solid in wagon-height units (see the model in shapes/wagon-dusk-stretch.ts).
const WAGON_HALF_X = 1.169;
// Flat hosts stand ground meshes up by 30 degrees; the flat wagon's cutout adopts the same foreshortening.
const VSQUASH = 0.866;
// Across-ground compression of the cast silhouette in wagon-height units.
const SHADOW_SY = 0.95;
// Where the big wagon is parked on the yard.
const PARK_X = -0.95;

/** Bounds of the cast silhouette in wagon-height units around the parking point, for its stretched layer quad. */
function shadowQuad(length: number, slant: number, soft: number) {
  const c = Math.cos(slant), s = Math.sin(slant);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const x of [-1.20, 1.20]) {
    for (const z of [0, 1.02]) {
      const a = x + length * z;
      const b = -SHADOW_SY * z;
      const qx = a * c - b * s;
      const qy = a * s + b * c;
      x0 = Math.min(x0, qx); x1 = Math.max(x1, qx);
      y0 = Math.min(y0, qy); y1 = Math.max(y1, qy);
    }
  }
  const pad = 0.14 + 0.2 * soft;
  x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, hw: (x1 - x0) / 2, hh: (y1 - y0) / 2 };
}

function duskStretch(fx: Fx<Param>, calm: boolean) {
  const p = fx.p as Record<Param, number>;
  const { length, settle, slant, wagon, dusk, yard, wagons, motes } = p;
  const dur = fx.duration;

  // Whole-scene reveal and close: the yard, shadows and wagons grow in together and shrink out together.
  const env = (u: number) => ease.outCubic(clamp01(u / 0.10)) * ease.smooth(clamp01((0.975 - u) / 0.16));
  const sink = (u: number) => ease.inOut(clamp01((u - 0.06) / (calm ? 0.7 : settle)));
  const stretchStart = 0.55 + 0.38 * length;
  const stretchEnd = 0.85 + 1.25 * length;
  const stretchAt = (u: number) => stretchStart + (stretchEnd - stretchStart) * sink(u);
  const duskAt = (u: number) => (0.08 + 0.92 * sink(u)) * dusk;
  const slantAt = (u: number) => slant * (calm ? 0.82 : 0.6 + 0.4 * sink(u));
  const softAt = 0.016 + 0.018 * dusk;

  // The sunlit yard: a rutted patch of dirt that cools as the last light leaves it.
  fx.shape(duskYard, {
    name: 'yard', space: 'ground', dur,
    pos: u => [-0.25 * env(u), -0.10 * env(u)],
    size: [u => 2.45 * yard * env(u), u => 1.42 * yard * env(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { radius: 0.80, dusk: duskAt },
  });

  const count = Math.max(1, Math.min(2, Math.round(wagons)));
  for (let i = 0; i < count; i++) {
    // One large covered wagon, and with wagons = 2 a smaller cart parked just behind it on the same track.
    const size = i === 0 ? wagon : wagon * 0.56;
    const baseX = i === 0 ? PARK_X : PARK_X - (WAGON_HALF_X * wagon + 0.20 * wagon + WAGON_HALF_X * size);
    const quad = shadowQuad(stretchEnd, slant, softAt);

    // Cast shadow on the floor: the wagon's spoked wheels and arched load stretched across the yard.
    fx.shape(wagonShadow, {
      name: 'shadow', space: 'ground', dur,
      pos: u => [(baseX + quad.cx * size) * env(u), quad.cy * size * env(u)],
      size: [u => quad.hw * size * env(u), u => quad.hh * size * env(u)],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: {
        size: u => size * env(u), bx: quad.cx, by: quad.cy,
        stretch: stretchAt, sy: SHADOW_SY, slant: slantAt, soft: softAt, dusk: duskAt,
      },
    });

    // The wagon itself: a solid 3D model on the floor, with a matching side-view cutout for flat hosts.
    fx.mesh({
      name: 'wagon', dur, geometry: wagonGeometry, variation: 0,
      pos: u => [baseX * env(u), 0, 0],
      size: u => size * env(u),
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.3, emissive: 0.03,
      fallback: {
        shape: wagonSideShape,
        spec: {
          name: 'wagon', dur,
          pos: u => [baseX * env(u), 0.5 * VSQUASH * size * env(u)],
          size: [u => 1.20 * size * env(u), u => 0.5 * VSQUASH * size * env(u)],
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
          p: { size: u => size * env(u), vsquash: VSQUASH, dusk: duskAt },
        },
      },
    });
  }

  // Dust motes catching the last warm light over the yard, drifting upward in the still air.
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.10 * dur, emit: 0.56 * dur,
    count: Math.round(motes) * fx.intensity, life: [0.55, calm ? 0.85 : 1.0],
    from3d: { shape: 'box', at: [-0.55, 0.52, 0.0], w: 3.2 * yard, h: 0.86, d: 1.1 },
    dir: -0.4, spread: 2.4, tilt: 0.2, speed: calm ? [0.03, 0.12] : [0.05, 0.22],
    gravity: calm ? -0.04 : -0.09, drag: 1.1, spin: calm ? [-0.4, 0.4] : [-0.9, 0.9],
    size: [(0.036 + 0.012 * wagon), (0.074 + 0.018 * wagon)],
    sizeOver: u => (1 - u) * Math.min(1, 7 * u), alphaOver: u => Math.min(1, 9 * u) * (1 - u),
    color: ['core', 'primary', 'accent'], glow: 0.75,
  });

  fx.sound('sweep', { at: 0.35, volume: 0.24, pitch: 0.62 });
  fx.sound('wind', { at: 0.05, volume: calm ? 0.08 : 0.12, pitch: 0.5 });
}

export default defineEffect({
  id: 'shadow.wagon-dusk-stretch',
  title: 'Wagon shadows stretching at dusk',
  category: 'shadow',
  use: 'Place on a rutted yard or road at dusk for a parked covered wagon whose spoked-wheel shadow lengthens across the ground as the sun sinks.',
  find: {
    en: ['wagon shadows stretching at dusk', 'covered wagon long shadow at sunset', 'wagon and wheels cast shadow evening', 'dusty yard dusk wagon silhouette', 'lengthening wagon shadow'],
    zh: ['黄昏时拉长的马车影子', '日落时马车和车轮的长影', '暮色中马车的投影', '黄昏马车长影', '夕阳下的马车影子'],
  },
  events: ['level.start'],
  timing: 'once', duration: 4.2, center: [-0.34, -0.06], extent: 2.5, extentMax: 3.9,
  kind: 'shadow', objects: ['yard', 'wagon'], elemental: true,
  params: {
    length: { default: 1, min: 0.55, max: 1.22, about: 'How far the cast shadows stretch across the yard by the end.' },
    settle: { default: 0.78, min: 0.45, max: 0.95, about: 'Share of the play the sun takes to sink and lengthen the shadows.' },
    slant: { default: 0.12, min: 0, max: 0.32, about: 'Angle the long shadows swing away from the wagon in radians; 0 keeps them straight across.' },
    wagon: { default: 1, min: 0.82, max: 1.15, about: 'Height of the wagon above the yard, and so the size of its shadow.' },
    dusk: { default: 0.85, min: 0.25, max: 1, about: 'How far the light cools and the shadow softens toward violet dusk.' },
    yard: { default: 1, min: 0.82, max: 1.18, about: 'Radius of the sunlit patch of yard around the wagons.' },
    wagons: { default: 1, min: 1, max: 2, about: 'Number of wagons parked on the yard: one lone wagon or two with a small cart beside it.' },
    motes: { default: 26, min: 0, max: 54, about: 'Dust motes drifting in the last light; 0 for none.' },
  },
  variants: {
    blueHour: {
      about: 'A lone wagon stands under cold blue twilight while its thin long shadow reaches almost across the yard.',
      colors: ['#5d86e8', '#2a2f6b', '#ffe3ad'], speed: 0.78,
      params: { length: 1.2, dusk: 1, slant: 0.2, motes: 10, wagon: 0.94 },
    },
    harvest: {
      about: 'A warm amber dusk lights a big wagon and a small cart beside it as their long shadows sweep over golden dirt.',
      colors: ['#f0a13e', '#7a3d26', '#fff0a8'], speed: 1.12,
      params: { wagons: 2, length: 1.12, wagon: 1.08, yard: 1.12, motes: 38, dusk: 0.7 },
    },
    quickDusk: {
      about: 'A small lone wagon on a bare stretch of road drops its short purple shadow quickly as night comes in.',
      colors: ['#c96ef0', '#3c2a63', '#ffd9a0'], speed: 1.65,
      params: { length: 0.72, settle: 0.5, wagon: 0.84, slant: 0.3, motes: 12, yard: 0.86, dusk: 1 },
    },
  },
  build(fx) { duskStretch(fx, false); },
  reduced(fx) { duskStretch(fx, true); },
});
