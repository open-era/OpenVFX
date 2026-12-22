import { defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { barkDarkening } from '../../shapes/bark-darkening.ts';

type Params = 'radius' | 'width' | 'ridges' | 'darkness' | 'creepTime' | 'edgeNoise' | 'patchiness' | 'flakes';

const DURATION = 2.4;

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, width, ridges, darkness, creepTime, edgeNoise, patchiness, flakes } = fx.p;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);

  // Crisp appear, steady hold while the bark slowly darkens, clean shrink-out before u = 1.
  const grow = keys([0, 0.36], [0.05, 0.92], [0.1, 1], [0.85, 1], [0.905, 0.58], [0.94, 0.24], [0.965, 0]);
  const size = (u: number): number => radius * grow(u) * k;
  const rot = (fx.rand.next() - 0.5) * 0.12;
  const patch = { size, rot, dur: DURATION, glow: 0 };

  // Brief hold on fresh pale bark, then steady slow darkening crawl from base to crown.
  const startSec = 0.24;
  const frontCurve = (u: number): number => {
    const t = (u * DURATION - startSec) / creepTime;
    if (t <= 0) return 0.02;
    if (t >= 1) return 1.12;
    return 0.02 + 1.1 * lerp(t, ease.inOut(t), 0.35);
  };

  // Dry sunlit ridge sheen narrows as the darkening front overtakes the upper bark.
  const sheenCurve = (u: number): number => {
    const f = frontCurve(u);
    return Math.max(0.32, 1.02 - 0.64 * Math.min(1, Math.max(0, (f - 0.02) / 1.05)));
  };

  const shared = {
    width,
    ridges,
    darkness,
    edgeNoise,
    patchiness,
    front: frontCurve,
  };

  // 1. Furrowed tree trunk bark section (object part; visibly darkens behind the creeping front).
  fx.shape(barkDarkening, {
    ...patch,
    name: 'trunk',
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    p: { ...shared, coat: 0 },
  });

  // 2. Creeping darkening stain film and mottled weathered blotches spreading across the bark.
  fx.shape(barkDarkening, {
    ...patch,
    name: 'stain',
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    p: { ...shared, coat: 1 },
  });

  // 3. Deepening vertical bark fissures and creeping dark crevices racing slightly ahead of the stain.
  fx.shape(barkDarkening, {
    ...patch,
    name: 'fissures',
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    p: { ...shared, coat: 2 },
  });

  // 4. Sunlit dry bark ridge highlights ahead of the front that shrink away as darkness climbs.
  const sheenMain: Role = fx.recoloured('sheen', true) ? 'primary' : 'core';
  fx.shape(barkDarkening, {
    ...patch,
    name: 'sheen',
    color: sheenMain,
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.24 : 0.04,
    p: { ...shared, sheen: sheenCurve, coat: 3 },
  });

  // 5. Dry weathered bark flakes loosening and tumbling downward under gravity as the bark darkens.
  const flakeCount = flakes > 0 ? Math.max(1, Math.round(flakes * k)) : 0;
  if (flakeCount > 0) {
    fx.sprites({
      name: 'flakes',
      at: startSec,
      emit: Math.min(creepTime * 0.78, 1.32),
      sprite: 'shard',
      count: flakeCount,
      life: [0.3, 0.52],
      from: { shape: 'box', w: radius * width * 1.32, h: radius * 1.08 },
      dir: Math.PI * 0.5,
      spread: 2.2,
      speed: calm ? [0.24, 0.48] : [0.48, 1.02],
      drag: 1.75,
      gravity: 2.35,
      size: soft ? [0.062, 0.108] : [0.058, 0.096],
      aspect: [1.2, 1.9],
      rot: [0, TAU],
      spin: calm ? [-1.4, 1.4] : [-4.2, 4.2],
      sizeOver: keys([0, 0.35], [0.2, 1], [0.75, 0.74], [1, 0]),
      alphaOver: fade(0.08, 0.32),
      color: ['primary', 'secondary', 'accent'],
      glow: soft ? 0.18 : 0.04,
    });
  }

  // 6. Warm ambient bark light that dims steadily as the darkening stain climbs the trunk.
  fx.light({
    name: 'sheen',
    dur: DURATION * 0.93,
    color: sheenMain,
    radius: radius * 1.9,
    intensity: (u) => {
      const f = frontCurve(u * 0.93);
      const bright = Math.max(0.1, 1 - 0.85 * Math.min(1, Math.max(0, (f - 0.04) / 1.1)));
      return 0.48 * bright * grow(u * 0.93);
    },
  });

  // Quiet wooden creak and papery dry scrape as the bark darkens over time.
  fx.sound('rise', { at: 0.08, pitch: 0.58, volume: 0.28 });
  fx.sound('pop', { at: startSec + creepTime * 0.42, pitch: 0.52, volume: 0.32 });
  fx.sound('sweep', { at: startSec + creepTime * 0.82, pitch: 0.48, volume: 0.34 });
}

export default defineEffect({
  id: 'nature.bark-darkening',
  title: 'Bark slowly darkening',
  category: 'nature',
  use: 'Play on a tree trunk or wooden surface when bark gradually darkens over time from rain, age, blight or creeping shadow.',
  find: {
    en: [
      'bark slowly darkening over time',
      'tree bark darkening',
      'bark turning dark slowly',
      'wood bark weathering and darkening',
      'creeping stain darkening tree trunk',
      'blighted tree bark darkening',
    ],
    zh: ['树皮随时间慢慢变暗', '树皮逐渐变黑', '树干表面慢慢暗淡', '枯萎树皮变暗'],
  },
  events: ['break.wood'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.35,
  kind: 'creep',
  objects: ['trunk'],
  params: {
    radius: { default: 1.65, min: 1.1, max: 2.1, about: 'Half-size of the bark section and darkening patch, in units.' },
    width: { default: 0.62, min: 0.36, max: 0.84, about: 'Horizontal width of the tree trunk bark column.' },
    ridges: { default: 7.0, min: 3.5, max: 11.5, about: 'Density of vertical bark ridges and deep fissures across the trunk.' },
    darkness: { default: 0.78, min: 0.35, max: 0.95, about: 'How deeply the bark darkens behind the advancing stain front.' },
    creepTime: { default: 1.62, min: 0.75, max: 1.78, about: 'Seconds for the darkening front to creep across the full bark height.' },
    edgeNoise: { default: 0.16, min: 0.04, max: 0.32, about: 'Raggedness and furrow-fingering of the creeping darkening front.' },
    patchiness: { default: 0.62, min: 0.2, max: 0.95, about: 'Strength of mottled stain blotches and weathered patches behind the front.' },
    flakes: { default: 14, min: 0, max: 28, about: 'Number of dry bark flakes shed as the surface darkens; 0 for none.' },
  },
  variants: {
    rainSoak: {
      about: 'Slow, smooth rainwater darkening creeping evenly up broad pale bark with almost no flaking.',
      colors: ['#c2a27c', '#3c2e22', '#6d94ab'],
      params: { width: 0.78, ridges: 5.5, edgeNoise: 0.06, patchiness: 0.3, darkness: 0.72, creepTime: 1.72, flakes: 3 },
    },
    blight: {
      about: 'Rapid purple-umber rot fingering deeply up slender fissured bark with heavy flaking.',
      colors: ['#cfa658', '#461e45', '#b84282'],
      speed: 1.2,
      params: { width: 0.44, ridges: 10.5, edgeNoise: 0.3, patchiness: 0.92, darkness: 0.93, creepTime: 0.82, flakes: 26 },
    },
    charred: {
      about: 'Scorched ember-rimmed charring sweeping across coarse wide bark plates.',
      colors: ['#d68d46', '#331c14', '#ff6e2e'],
      params: { width: 0.74, ridges: 4.2, edgeNoise: 0.24, patchiness: 0.84, darkness: 0.94, creepTime: 0.95, flakes: 22 },
    },
    overlay: {
      about: 'The creeping darkening stain, deepening fissures and flakes alone without the trunk body, to layer over game tree art.',
      colors: ['#c99e6e', '#442b1c', '#a86b42'],
      parts: { trunk: { off: true } },
      params: { width: 0.74, edgeNoise: 0.22, patchiness: 0.82, flakes: 18 },
    },
    scratchGrey: {
      about: 'Grey streaks follow narrow scratches in warm wood and spread across the grain.',
      colors: ['#bf9978', '#b6b9bc', '#484b50'],
      params: { width: 0.8, ridges: 10.5, darkness: 0.85, creepTime: 1.68, edgeNoise: 0.32, patchiness: 0.34, flakes: 0 },
      parts: {
        stain: { colors: ['#d8dbde', '#b8bcc0', '#cdd1d4'], brightness: 1.16 },
        fissures: { colors: ['#292c30', '#484d52', '#7e8388'] },
      },
    },
    rustSpread: {
      about: 'Mottled orange rust spreads along the grain of pale wood and leaves deep red-brown streaks.',
      colors: ['#bca782', '#c54816', '#6b2816'],
      params: { width: 0.8, ridges: 8, darkness: 0.9, creepTime: 1.64, edgeNoise: 0.27, patchiness: 0.93, flakes: 4 },
      parts: {
        stain: { colors: ['#d34814', '#f88a30', '#a03213'], brightness: 1.18 },
        sheen: { colors: ['#f1e4cf', '#b39873', '#c6ae8a'], brightness: 0.8 },
        fissures: { colors: ['#592619', '#8e3318', '#b95c27'] },
      },
    },
    greenEdgePatches: {
      about: 'Mottled green patches spread up from the lower edge in an uneven band.',
      colors: ['#166237', '#36dc66', '#88f96b'],
      stretch: [1.28, 0.46],
      params: { width: 0.84, ridges: 6.5, darkness: 0.72, creepTime: 1.76, edgeNoise: 0.32, patchiness: 0.95, flakes: 0 },
      parts: { trunk: { off: true }, stain: { brightness: 1.28 }, fissures: { off: true }, sheen: { off: true } },
    },
    beamShine: {
      about: 'Slender timber beam with a warm glossy shine along the wood grain as dark soot creeps over the surface.',
      colors: ['#c99357', '#2b1c12', '#6e472b'],
      glow: 1.6,
      stretch: [0.56, 1.18],
      params: { width: 0.44, ridges: 4.5, darkness: 0.76, creepTime: 1.76, edgeNoise: 0.04, patchiness: 0.2, flakes: 0 },
      parts: {
        sheen: { colors: ['#fff2c8', '#f5be5e', '#d69742'], blend: 'add', brightness: 1.15 },
      },
    },
    lightningScar: {
      about: 'A lightning-charred trunk leans aside while pale glowing scar fissures and soot creep slowly up the bark.',
      colors: ['#b7a487', '#1a1512', '#f0e2b8'],
      speed: 0.76,
      glow: 1.2,
      params: { width: 0.44, ridges: 9.5, darkness: 0.94, creepTime: 1.76, edgeNoise: 0.28, patchiness: 0.86, flakes: 16 },
      parts: {
        trunk: { rotation: 0.28 },
        stain: { rotation: 0.28, colors: ['#7c766c', '#241f1b', '#b9b1a1'], brightness: 0.92 },
        fissures: { rotation: 0.28, colors: ['#fff3c2', '#f0cd6a', '#b88f45'], glow: 1.7 },
        sheen: { rotation: 0.28 },
        flakes: { rotation: 0.28 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
