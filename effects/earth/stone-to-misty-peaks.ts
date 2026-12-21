import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { foldedPeak } from '../../shapes/folded-peak.ts';

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'earth.stone-to-misty-peaks',
  title: 'Stone transforming into misty mountains',
  category: 'earth', kind: 'growth', objects: ['stone', 'summits', 'foothills'],
  use: 'Place at the foot of a pebble when an earth spell unfolds it into a miniature mountain range.',
  find: {
    en: ['stone transforming into misty mountains', 'pebble grows into peaks', 'rock morphs into a foggy mountain range', 'mountain creation spell'],
    zh: ['石头化作云雾缭绕的群山', '小石子变成山脉', '移山术', '云海山峰升起'],
  },
  events: ['spawn', 'level.start'], elemental: true,
  timing: 'once', duration: 3.6, center: [0, 0.95], extent: 2.65, extentMax: 3.55,
  params: {
    stone: { default: 0.42, min: 0.29, max: 0.6, about: 'Radius of the original river stone.' },
    height: { default: 2.65, min: 1.9, max: 3.25, about: 'Height of the main summit above the ground.' },
    span: { default: 1.58, min: 1.12, max: 1.96, about: 'Distance from the stone to the last outcrop on either side.' },
    rise: { default: 1.45, min: 1.05, max: 1.85, about: 'Seconds for the folds to travel out and reach full height.' },
    tilt: { default: 0.14, min: 0.04, max: 0.24, about: 'Inclination of the broken ridge faces in radians.' },
    mist: { default: 42, min: 18, max: 72, about: 'Number of drifting puffs in each valley bank.' },
    bank: { default: 0.28, min: 0.18, max: 0.38, about: 'Thickness of the mist rolling across the slopes.' },
  },
  variants: {
    jade: { about: 'Slender green summits rise together from a small jade stone.', colors: ['#51ba98', '#12425c', '#bbe4ba', '#edf9da'], params: { span: 1.15, height: 3.2, stone: 0.31, tilt: 0.06 } },
    badlands: { about: 'Low rust ridges fan out quickly through sparse red dust.', colors: ['#d98142', '#6a2d3b', '#ffbd6b', '#ffead2'], params: { span: 1.95, height: 2, mist: 19, rise: 1.06 } },
    cloudSea: { about: 'A slow mountain fold lifts through a deep blanket of silver fog.', colors: ['#6f9bce', '#30375f', '#bdccf4', '#f2fcff'], params: { mist: 70, bank: 0.38, rise: 1.8, stone: 0.55 }, speed: 0.83 },
  },
  build(fx) {
    const { stone, height, span, rise, tilt, mist, bank } = fx.p as Record<'stone' | 'height' | 'span' | 'rise' | 'tilt' | 'mist' | 'bank', number>;
    const k = Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const quiet = fx.reduced ? 0.4 : 1;
    const fold = (u: number) => smooth((u * dur - 0.32) / rise);
    const end = (u: number) => 1 - smooth((u - 0.74) / 0.23);
    const root = (u: number) => k * end(u) * smooth(u / 0.05);
    const base = (u: number) => root(u) * (stone + span * 0.9 * fold(u));
    fx.shape(disc, { name: 'footprint', space: 'ground', dur, size: [u => 1.16 * base(u), u => 0.28 * base(u)],
      color: 'secondary', color2: 'accent', p: { hole: -0.1, radius: 0.69 }, alpha: 0.55, glow: 0 });

    // The pebble swells as its upper face rises, then becomes the foot of the middle peak.
    const pebble = (u: number) => root(u) * stone * (1 + 0.6 * Math.sin(Math.PI * fold(u)) - 0.3 * fold(u));
    fx.mesh({ name: 'stone', geometry: 'chunks', dur, size: pebble, pos: [0, 0, stone * 0.39 * k],
      speed: 0, lift: 0, gravity: 0, spin: 0, variation: 0, rot: fx.rand.angle(), tilt: u => tilt * fold(u),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.32,
      fallback: { shape: foldedPeak, spec: { dur, size: [u => 1.12 * pebble(u), u => 0.68 * pebble(u)],
        pos: u => [0, pebble(u) * 0.45], color: 'primary', color2: 'secondary', color3: 'accent', p: { snow: 0.16 } } } });

    // x, depth, relative elevation, direction of dip. Draw the back ridge first.
    const folds = [
      [-0.55, 0.23, 0.76, -1], [0.49, 0.18, 0.82, 0.64], [0, 0, 1, -0.36],
      [-0.97, -0.08, 0.41, -0.55], [0.98, -0.09, 0.48, 0.88],
      [-0.29, -0.34, 0.54, 0.9], [0.34, -0.4, 0.44, -0.5],
    ] as const;
    for (const [offset, depth, level, dip] of folds) {
      const far = depth >= 0;
      const delay = 0.33 + rise * (Math.abs(offset) * 0.55 + (far ? 0 : 0.14));
      const h = height * level * fx.rand.range(0.93, 1.06);
      const roll = fx.rand.angle();
      const x = span * offset * k;
      const grow = (u: number) => smooth((dur * u - delay) / (rise * (0.74 - 0.36 * Math.abs(offset))));
      const size = (u: number) => h * root(u) * grow(u);
      const slope = dip * tilt * quiet;
      const name = far ? 'summits' : 'foothills';
      const width = (u: number) => (0.33 * span + 0.29 * h) * root(u) * grow(u);
      const coreSize = (u: number) => size(u) * 0.82 * (offset === 0 ? 1 : smooth((fold(u) - 0.66) / 0.34) * smooth((0.8 - u) / 0.09));
      if (depth > -0.3) fx.mesh({ name, dur, geometry: 'spikes', size: coreSize,
        pos: [x, depth * k, 0], rot: roll, tilt: u => slope * grow(u), variation: 0,
        color: far ? 'primary' : 'accent', color2: 'secondary', color3: 'core', rim: 0.22, fallback: 'none' });
      // The crag's front face widens into the saddle between neighbouring mesh tips.
      fx.shape(foldedPeak, { name, dur, size: [width, u => size(u) * 0.54],
        pos: u => [x * fold(u) * end(u), size(u) * 0.46 + depth * 0.23 * k * end(u)], color: far ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
        p: { fold: grow, lean: slope, snow: far ? 0.25 : 0.08 } });
    }

    // Staggered banks follow the saddles rather than hiding the whole range behind one wall.
    for (const [side, level, z] of [[-0.93, 0.2, 0.42], [-0.58, 0.26, 0.36], [-0.29, 0.28, 0.32],
      [0.21, 0.19, 0.42], [0.54, 0.15, 0.48], [0.91, 0.17, 0.4], [-0.32, 0.055, 0.61], [0.06, 0.075, 0.65]] as const) {
      const at = 0.34 + rise * (0.32 + Math.abs(side) * 0.42);
      const puff = bank * k * (fx.look.solid > 0 ? 0.74 : 1.23);
      const x = side * span * k;
      const y = level * height * k;
      fx.sprites({ name: 'mist', at, count: Math.round(mist * fx.intensity * 0.4), emit: 2.25 - at, life: [0.96, 1.19], sprite: 'puff',
        from: { shape: 'box', at: [x, y], w: 0.5 * span * k, h: bank * k },
        flight: { from3d: { shape: 'sphere', at: [x, y, z * k], r: bank * k }, flowZ: 0.12 * quiet },
        dir: side < 0 ? Math.PI : 0, spread: 0.32, speed: [0.08 * quiet, 0.35 * quiet], gravity: -0.18 * quiet, drag: 0.6,
        size: [puff * 0.54, puff * 0.96],
        aspect: [1.7, 2.65], rot: [-0.08, 0.08], sizeOver: u => Math.sin(Math.PI * u),
        color: ['accent', 'core', 'core'], alpha: fx.look.solid > 0 ? 0.7 : 0.53, glow: 0.02 });
    }
    fx.sound('hit', { at: 0.33, pitch: 0.56, volume: 0.5 });
    fx.feel({ at: 0.33 + rise * 0.35, shake: 0.1 });
  },
});
