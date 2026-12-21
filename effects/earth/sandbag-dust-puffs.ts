import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';
import { sandbagBarricade } from '../../shapes/earth-sandbag-dust-puffs.ts';

type Control = 'bags' | 'clouds' | 'puffSize' | 'rise' | 'drift' | 'vent' | 'spread' | 'grain';

const BAG_PITCH = 0.58;
const BAG_H = BAG_PITCH * 0.52;
const ROW_STEP = BAG_H * 0.98;
const WALL_BASE = 0.02;
const WALL_Y = WALL_BASE + ROW_STEP + BAG_H * 0.5;
const SEAM_Y = [0.18, 0.34, 0.62, 0.24] as const;

function make(fx: Fx<Control>, calm: boolean): void {
  const { bags, clouds, puffSize, rise, drift, vent, spread, grain } = fx.p as Record<Control, number>;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  const calmK = calm ? 0.45 : 1;
  const bagCount = Math.round(bags);
  const cloudCount = Math.round(clouds);
  const wallHalf = bagCount * BAG_PITCH * 0.5;
  const quad = wallHalf / 0.915;
  const puff = puffSize * k;
  const carry = drift * calmK * k;
  const lift = rise * calmK * k;
  const reach = Math.max(0.12, wallHalf - BAG_PITCH * 0.7);

  // 1. The stacked sandbag barricade. Hand-laid shake comes from PLAY, so the wall holds still across periods.
  fx.shape(sandbagBarricade, {
    name: 'sandbags', pos: [0, WALL_Y], size: quad,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { bags: bagCount },
    close: { size: keys([0, 1], [0.14, 1], [0.44, 0]) },
  });

  // 2. Rolling dust clouds squeezing out from between the sacks, staggered around the loop.
  const alphaPeak = flat ? 1 : 0.84;
  const puffAlpha = keys([0, 0], [0.07, 0.55], [0.2, 1], [0.62, 0.88], [0.9, 0.5], [1, 0]);
  const puffClose = keys([0, 1], [0.12, 1], [0.45, 0]);
  for (let i = 0; i < cloudCount; ++i) {
    const start = cloudCount > 1 ? (i * 0.42) / cloudCount : 0;
    const lifeFrac = 0.68;
    const tOf = (u: number) => Math.max(0, Math.min(1, (u - start) / lifeFrac));
    const across = (i + 0.5) / cloudCount - 0.5;
    const x0 = across * wallHalf * 1.55 + fx.rand.range(-0.05, 0.05);
    const y0 = (SEAM_Y[i % 4] ?? 0.18) + fx.rand.range(-0.02, 0.02);
    const lean = fx.rand.range(-0.12, 0.12);
    const wobble = fx.rand.range(0.55, 1.05);
    const tilt = fx.rand.range(-0.34, 0.34);
    const spin = tilt < 0 ? -1 : 1;
    const light = fx.rand.range(1.75, 2.45);
    const scale = fx.rand.range(0.86, 1.12);
    fx.shape(billow, {
      name: 'puffs', dur: fx.duration,
      pos: u => {
        const t = tOf(u);
        return [
          x0 + carry * ease.outCubic(t) + lean * Math.sin(t * 2.3),
          y0 + lift * ease.out(t) + 0.055 * Math.sin(t * 3.2 + wobble),
        ];
      },
      size: u => {
        const t = tOf(u);
        return puff * scale * (0.22 + 0.78 * ease.outCubic(t)) * (0.9 + 0.1 * Math.sin(t * 2.5 + wobble));
      },
      rot: u => tilt + (calm ? 0.1 : 0.4) * tOf(u) * spin,
      color: 'core', color2: 'primary', color3: 'secondary', glow: soft ? 0.26 : 0,
      alpha: u => alphaPeak * puffAlpha(tOf(u)),
      p: { age: u => { const t = tOf(u); return 0.06 + 0.94 * t * t; }, light },
      close: { size: puffClose },
    });
  }

  // 3. Fine airborne dust veiling off the base seams and drifting right.
  fx.sprites({
    name: 'haze', sprite: 'puff',
    rate: vent * 0.8 * fx.intensity, life: [0.5, 1],
    from: { shape: 'line', from: [-reach, 0.12], to: [reach, 0.24] },
    dir: 0.14, spread: spread * 1.15,
    speed: [0.24 * k * calmK, 0.66 * k * calmK],
    gravity: -0.34 * calmK * k, drag: 0.9,
    size: [0.12 * k, 0.24 * k],
    sizeOver: keys([0, 0.32], [0.2, 0.74], [0.56, 1], [0.86, 0.92], [1, 0]),
    aspect: [1.05, 1.55], rot: [-0.5, 0.5], spin: [-0.45, 0.45],
    color: ['core', 'primary', 'secondary'], alpha: 0.82,
    alphaOver: keys([0, 0], [0.12, 0.7], [0.46, 0.62], [1, 0]),
    glow: soft ? 0.16 : 0.05,
    close: { size: keys([0, 1], [0.18, 1], [0.46, 0]) },
  });

  // 4. Loose grit shaken out of the row gaps, arcing down to settle at the foot of the wall.
  fx.sprites({
    name: 'grit', sprite: 'mote',
    rate: vent * 1.5 * fx.intensity, life: [0.5, 1],
    from: { shape: 'box', w: reach * 2, h: 0.34, at: [0, 0.34] },
    dir: 0.16, spread: spread * 1.35,
    speed: [0.28 * k * calmK, 0.88 * k * calmK],
    gravity: 0.95 * (calm ? 0.75 : 1) * k, drag: 1.0,
    size: [grain * k * 0.5, grain * k],
    aspect: [1, 1.5], rot: [-0.6, 0.6], spin: [-2.2, 2.2],
    sizeOver: keys([0, 0.5], [0.16, 1], [0.66, 0.9], [1, 0.25]),
    color: ['core', 'primary', 'secondary'],
    alphaOver: keys([0, 0], [0.06, 1], [0.56, 0.86], [1, 0]),
    glow: soft ? 0.1 : 0,
    close: { size: keys([0, 1], [0.18, 1], [0.46, 0]) },
  });

  fx.sound('wind', { loop: true, volume: 0.24, pitch: 0.82 });
}

export default defineEffect({
  id: 'earth.sandbag-dust-puffs',
  title: 'Dust puffs from sandbags',
  category: 'earth',
  kind: 'vapour',
  objects: ['sandbags'],
  elemental: true,
  use: 'Loop this on a stacked sandbag barricade to show dry dust and grit leaking from between the sacks and drifting off in the breeze.',
  find: {
    en: ['looping dust puffs from sandbags', 'dust leaking from sandbags', 'sandbag barricade puffing dust', 'burlap sacks venting dust', 'drifting dust from a sandbag wall'],
    zh: ['沙袋缝隙漏出的尘土', '沙袋墙扬起灰尘', '循环沙袋尘烟', '沙袋堆冒灰', '沙袋阵尘土飘散'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  center: [0, 0.75],
  extent: 2.5,
  extentMax: 3.5,
  params: {
    bags: { default: 5, min: 4, max: 7, about: 'Sandbags across the bottom course; the barricade grows wider with more.' },
    clouds: { default: 3, min: 2, max: 4, about: 'Rolling dust puffs escaping between the sacks each loop.' },
    puffSize: { default: 0.88, min: 0.55, max: 1.15, about: 'Half-size of a full-blown rolling dust puff in world units.' },
    rise: { default: 0.85, min: 0.3, max: 1.15, about: 'How far a rolling puff lifts above the seam it leaks from.' },
    drift: { default: 0.95, min: 0.3, max: 1.4, about: 'How far the breeze carries a puff sideways to the right.' },
    vent: { default: 16, min: 6, max: 30, about: 'Small dust puffs and sand grains escaping the seams per second.' },
    spread: { default: 0.5, min: 0.18, max: 0.95, about: 'Fan angle of the venting dust in radians.' },
    grain: { default: 0.06, min: 0.045, max: 0.095, about: 'Half-size of a loose sand grain.' },
  },
  variants: {
    breezy: {
      about: 'A stiff wind tears smaller quick puffs far to the right and rattles fine grit from every seam.',
      params: { drift: 1.2, rise: 0.55, puffSize: 0.66, vent: 26, spread: 0.34, grain: 0.05 },
    },
    heavy: {
      about: 'A wide low wall of big burlap sacks breathes slow heavy dust clouds with little travel.',
      params: { bags: 7, clouds: 4, puffSize: 1.12, rise: 0.95, drift: 0.46, vent: 10, spread: 0.78 },
    },
    ochreStorm: {
      about: 'A sun-baked ochre barricade throws tall fast amber dust in a hot desert wind.',
      colors: ['#e0a458', '#7c4b2a', '#ffe7ad'],
      params: { drift: 1.35, rise: 1.1, puffSize: 1.02, vent: 24, spread: 0.85, grain: 0.085 },
    },
    squat: {
      about: 'A compact low four-bag post leaks a few small puffs close to the ground.',
      scale: 0.78,
      params: { bags: 4, clouds: 2, puffSize: 0.6, rise: 0.42, drift: 0.45, vent: 9, grain: 0.048 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
