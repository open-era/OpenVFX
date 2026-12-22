import { defineEffect, keys, TAU } from '../../core/index.ts';
import { offshoreRoll, offshoreSea } from '../../shapes/offshore-plume.ts';

export default defineEffect({
  id: 'smoke.offshore-plume',
  title: 'Dark plume drifting over the sea',
  category: 'smoke',
  use: 'Place at the waterline of a distant wreck or offshore fire to send a column of soot downwind across the waves.',
  find: {
    en: ['dark plume drifting over sea', 'black smoke over water', 'windblown offshore smoke', 'ship fire smoke trail', 'soot on the horizon'],
    zh: ['海面上飘动的黑烟', '海上浓烟', '船只起火冒烟', '随风飘散的烟柱'],
  },
  kind: 'vapour', objects: ['sea', 'whitecaps'],
  events: ['weather.storm'],
  timing: 'loop', duration: 5, release: 1.1,
  center: [1.5, 0.8], extent: 3.25, extentMax: 4.5,
  params: {
    reach: { default: 4.15, min: 2.3, max: 5.1, about: 'Distance the wind carries each roll across the water.' },
    height: { default: 2.25, min: 1.45, max: 3.15, about: 'Height at which rising smoke levels out.' },
    radius: { default: 0.94, min: 0.72, max: 1.25, about: 'Breadth of the rolling smoke.' },
    count: { default: 10, min: 8, max: 11, about: 'Number of overlapping rolls along the plume.' },
    churn: { default: 0.95, min: 0.3, max: 1.4, about: 'Strength of the eddies tearing into the smoke.' },
    swell: { default: 0.09, min: 0.035, max: 0.16, about: 'Height of the short waves below the smoke.' },
    chop: { default: 12, min: 7, max: 18, about: 'Number of short crests catching the light.' },
  },
  variants: {
    gale: { about: 'Fast low smoke stretching above rough water.', speed: 1.45, params: { reach: 5.1, height: 1.45, swell: 0.16, churn: 1.35, chop: 17 } },
    stillAir: { about: 'A tall, slowly folding column above calm water.', speed: 0.72, params: { reach: 2.3, height: 3.15, radius: 0.8, swell: 0.035, chop: 7 } },
    wreckFire: { about: 'Thick, light-edged charcoal rolls over a burning wreck.', colors: ['#474450', '#191a29', '#ae8574'], params: { radius: 1.22, count: 11 }, parts: { sea: { colors: '#35617d' }, whitecaps: { colors: '#a6d8cf' } } },
    lidSpill: { about: 'Low, thick charcoal smoke rolls slowly across a chest lid seam with no water below.', colors: ['#34333f', '#11121b', '#80808f'], brightness: 0.5, speed: 0.68, params: { reach: 2.45, height: 1.45, radius: 1.25, count: 11, churn: 1.35 }, parts: { sea: { off: true }, whitecaps: { off: true } } },
  },
  build(fx) {
    const { reach, height, radius, count, churn, swell, chop } = fx.p as Record<'reach' | 'height' | 'radius' | 'count' | 'churn' | 'swell' | 'chop', number>;
    const calm = fx.reduced;
    const phase = fx.rand.next() * TAU;
    const weight = Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.45, 0.78], [0.92, 0]) };
    // Staggered troughs and short illuminated sections share a travelling wave.
    const half = 0.5 * (reach + 1.75);
    const center = 0.36 * reach;
    fx.shape(offshoreSea, {
      name: 'sea', pos: [center, -0.31], size: [half, 0.65 * weight],
      color: fx.look.solid ? 'primary' : 'core', color2: fx.look.solid ? 'accent' : 'primary',
      color3: 'secondary', material: 'water', glow: 0,
      p: { phase: u => phase + (calm ? 0 : TAU * 2 * u), swell, source: -center / half }, close,
    });
    const crests = Math.round(chop * weight);
    for (let i = 0; i < crests; i++) {
      const row = i % 5;
      const offset = (fx.rand.next() - 0.5) * (1.53 - 0.12 * row);
      const span = 0.075 + fx.rand.next() * 0.15;
      fx.ribbon({
        name: 'whitecaps', segments: 9,
        path: (s, u) => {
          const t = offset + (s - 0.5) * span;
          const a = 11 * t - phase - (calm ? 0 : TAU * 2 * u) + row;
          const y = swell * (Math.sin(a) + 0.4 * Math.sin(2 * a + 0.4));
          return [center + t * half, (y + 0.045 - 0.15 * row) * weight];
        },
        width: u => 0.052 * weight * (0.69 + 0.31 * Math.sin(TAU * u + i)),
        taper: s => Math.pow(Math.sin(Math.PI * s), 0.58),
        material: 'water', color: ['core', 'primary'], glow: 0,
        close: { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.33, 1], [0.43, 0]) },
      });
    }

    // Keep a rooted curl at the waterline even as the youngest roll breaks away.
    fx.shape(offshoreRoll, {
      name: 'feed', pos: [0.045, 0.12 * height], rot: -0.15,
      size: [0.43 * radius * weight, 0.28 * height * weight],
      material: 'smoke', color: 'accent', color2: 'primary', color3: 'secondary', glow: 0,
      p: { phase: u => phase + (calm ? 0 : 0.35 * Math.sin(u * TAU * 3)), churn, shade: fx.recoloured('feed') ? 0 : 1 },
      close: { size: keys([0, 1], [0.48, 0]) },
    });

    // Parcels leave a narrow throat, expand as they bend over, then break free.
    // At the wrap both ends have zero radius, including in stepped styles.
    const rolls = Math.round(count);
    const wisps = 2;
    for (let i = 0; i < rolls + wisps; i++) {
      const fringe = i >= rolls;
      const name = fringe ? 'wisps' : 'plume';
      const start = fringe ? (i - rolls + 0.5) / wisps : (i + 0.5) / rolls;
      const seed = fx.rand.next();
      const side = (seed - 0.5) * (fringe ? 1.7 : 0.46);
      const age = (u: number) => (start + (calm ? 0 : u)) % 1;
      const scale = (u: number) => {
        const t = age(u);
        return weight * radius * (fringe ? 0.52 : 1) * (0.29 + 1.34 * Math.sqrt(t)) * Math.min(1, 18 * t, (1 - t) * 4.3);
      };
      fx.shape(offshoreRoll, {
        name, pos: u => {
          const t = age(u);
          const bend = t * (0.26 + 0.74 * t);
          const curl = Math.sin(phase + TAU * t * 2 + seed) * churn;
          return [reach * bend + 0.09 * curl * t, height * (1 - (1 - t) ** 3) + radius * Math.sqrt(t) * (side + 0.12 * curl)];
        },
        size: [u => 1.15 * scale(u), u => 0.92 * scale(u)],
        material: 'smoke', color: 'accent', color2: 'primary', color3: 'secondary', glow: 0,
        p: {
          phase: u => 8 * seed + 2.6 * age(u), churn,
          erosion: u => Math.max(0, (age(u) - 0.69) / 0.31),
          shade: fx.recoloured(name) ? 0 : 1,
        },
        close: { size: keys([0, 1], [0.35, 0.87], [0.88, 0]), p: { erosion: keys([0, 1], [1, 2]) } },
      });
    }
    fx.sound('wind', { loop: true, volume: 0.2 * weight });
  },
});
