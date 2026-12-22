import type { Role } from '../../core/index.ts';
import { defineEffect, ease, keys, pulse, ramp } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { horizonSea, horizonSky, horizonSun } from '../../shapes/weather-horizon.ts';

/** One slow breath of the held scene. 3 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 3;
/** Seconds the ending takes after stop(): the sun sinks, the bands close up and a pale strip is all that is left. */
const RELEASE = 2;
/** Seconds the sun takes to slip down to where it rests while the bands sort themselves out. */
const OPEN = 2.4;

export default defineEffect({
  id: 'weather.sun',
  title: 'Sun, dawn and dusk',
  category: 'weather',
  kind: 'sky',
  objects: ['sea'],
  use: 'A sun hangs over a flat horizon, sky sorted into bands of colour above a sea: play it at the horizon line of a landscape for dawn, dusk or a slow golden hour, and stop it when the day moves on.',
  find: {
    en: ['sun', 'sunset', 'sunrise', 'dusk', 'dawn', 'horizon', 'golden hour', 'twilight', 'evening sky', 'sky bands', 'sun over water'],
    zh: ['太阳', '日落', '日出', '黄昏', '黎明', '地平线', '晚霞', '海上落日'],
  },
  events: [],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.1,
  extent: 5.2,
  center: [0, 0.6],
  // Widest sky (8 units each side) with the tallest dome and the largest sun and its rays.
  extentMax: 10.3,
  params: {
    width: { default: 4.5, min: 2.5, max: 8, about: 'Half the width of the sky and sea, in units.' },
    height: { default: 3, min: 1.5, max: 4.5, about: 'Height of the sky above the horizon, in units; the sea below is half of it.' },
    bands: { default: 4, min: 2, max: 7, about: 'How many bands of colour the sky sorts into. Rounded to a whole number.' },
    softness: { default: 0.7, min: 0.1, max: 1, about: 'How far each band blurs into its neighbour: 0.1 almost hard stripes, 1 a smooth wash. Flat styles keep hard bands.' },
    haze: { default: 1, min: 0, max: 2.5, about: 'Density of the haze: the pale strip on the horizon and the drifting wisps; 0 leaves a thin strip and no wisps.' },
    sunHeight: { default: 0.22, min: 0.03, max: 0.8, about: 'Where the sun rests, as a share of the sky height: 0.03 half sunk in the sea, 0.8 high in the sky.' },
    sunSize: { default: 1, min: 0.5, max: 2, about: 'Size of the sun disc.' },
    rays: { default: 8, min: 0, max: 16, about: 'Rays fanned round the sun; 0 for none. Rounded to a whole number.' },
    glints: { default: 1, min: 0, max: 3, about: 'How many bright flecks flicker on the water under the sun; 0 for none.' },
    breath: { default: 1, min: 0, max: 2.5, about: 'How much the held sun and sky breathe in size; 0 holds them steady.' },
  },
  variants: {
    dusk: {
      about: 'A violet, rose and amber dusk: five bands settling low over the water.',
      colors: ['#ffa43a', '#6a3fb8', '#ff5f8f', '#fff0d0'], params: { bands: 5, sunHeight: 0.1, haze: 1.4 },
    },
    dawn: {
      about: 'A pale, hazy dawn: peach and pale blue bands, a small sun and no rays.',
      colors: ['#ffd27a', '#8aa4ff', '#ffa6b8', '#fff7ea'], params: { bands: 3, haze: 2, sunSize: 0.7, rays: 0, softness: 1 }, parts: { glints: { speed: 0.5 } },
    },
    noon: {
      about: 'A high bright sun in a blue sky, two bands and a wide fan of rays over a glittering sea.',
      colors: ['#fff2a0', '#3f8fff', '#9fd4ff', '#ffffff'], params: { bands: 2, sunHeight: 0.7, rays: 14, glints: 2.5, haze: 0.3, breath: 0.4 },
    },
    smoke: {
      about: 'A red sun through smoke: a swollen disc, dark bands and a thick haze, with no rays.',
      colors: ['#ff6a1a', '#4a0c18', '#d8321f', '#ffc890'], params: { sunSize: 1.6, haze: 2.4, rays: 0, bands: 4, sunHeight: 0.08 }, brightness: 0.9,
    },
    mini: {
      about: 'A small horizon for a window or a corner of the screen.',
      params: { width: 2.6, height: 1.6, sunSize: 0.6, rays: 6 },
    },
    turfDusk: {
      about: 'A low amber sun going down behind hard bands of violet and rose dusk over rows of green turf darkening toward the foreground.',
      colors: ['#ffa347', '#3d2c70', '#e0667a', '#ffedd2'],
      params: { bands: 7, softness: 0.1, sunHeight: 0.06, sunSize: 1.1, rays: 0, glints: 0, haze: 0.5, breath: 0.5, width: 6, height: 4 },
      parts: { sea: { colors: { gold: '#dfe274', secondary: '#9cc254', accent: '#3f7a2e' } } },
    },
  },
  build(fx) {
    const W = fx.p.width;
    const H = fx.p.height;
    const D = 0.5 * H;
    const n = fx.intensity;
    const bands = Math.round(fx.p.bands);
    const rays = Math.round(fx.p.rays);
    const haze = fx.p.haze;
    const breath = fx.p.breath;
    const soft = fx.look.edge > 0.2;
    const chunk = fx.look.chunk;
    const breathe = pulse(1);
    // The hot centre of the sun: near-white over a dark backdrop, but a theme turns it to ink over a light one, so there the sun's own gold.
    // Over a light backdrop the gold sun would vanish into the amber band at the horizon, so there its rim and its
    // reflection take the rose of the middle band.
    const bright = fx.look.backdrop !== 'light';
    const hot: Role = bright ? 'core' : 'gold';
    const rim: Role = bright ? 'gold' : 'accent';

    // Sizes of the three horizon-centred quads, a little over what they draw so edges and halos are never cut.
    const skyBox = [W / 0.97, H / 0.94] as const;
    const sunBox = [W / 0.97, H * 1.3] as const;
    const seaBox = [W / 0.97, D / 0.97] as const;
    const radius = 0.5 * fx.p.sunSize;
    const rest = fx.p.sunHeight * H;
    // The sun starts high and slips down to where it rests.
    const start = Math.max(0.85 * H, rest + 0.25 * H);
    const lower = (u: number): number => rest + (start - rest) * (1 - ease.smooth(u));
    // The sun's reflection column on the water, narrower the higher the sun.
    const column = 0.35 + 0.35 * fx.p.sunSize;
    const blur = fx.p.softness;

    const sky = { bands, curve: 1 } as const;
    const sunP = { rays, rayLen: 0.9, rayWidth: 0.3 } as const;
    const seaP = { lines: 7, dash: 0.7, colw: column, x: 0 } as const;

    // ---- the opening: the bands sort themselves out as the sun slips down

    fx.shape(horizonSky, {
      name: 'sky', loop: false, dur: OPEN, size: skyBox, color: 'secondary', color2: 'accent', color3: 'gold',
      p: { ...sky, grow: ramp(0.04, 1, ease.outCubic), blur: ramp(0.25 * blur, blur) },
    });
    fx.shape(horizonSun, {
      name: 'sun', loop: false, dur: OPEN, size: sunBox, color: rim, color2: hot, glow: 1,
      p: { ...sunP, h: lower, r: keys([0, 0.2 * radius], [0.12, radius], [1, radius]), halo: ramp(0.2, 1) },
    });
    fx.shape(horizonSea, {
      name: 'sea', loop: false, dur: OPEN, size: seaBox, color: 'secondary', color2: 'accent', color3: rim, alpha: keys([0, 0.5], [0.3, 1]),
      p: { ...seaP, col: (u) => ease.smooth(Math.min(1, u * 1.4)) },
    });
    fx.shape(disc, {
      name: 'haze', loop: false, dur: OPEN, pos: [0, 0.03], size: [(u) => 1.2 * W * ease.outCubic(0.1 + 0.9 * u), 1.2 * (0.14 + 0.1 * haze)], color: rim, color2: hot, glow: 1,
      alpha: 0.55, p: { radius: 0.67, bloom: 0.8 },
    });

    // ---- the held scene: it breathes, one slow breath a period

    const grow = (u: number): number => 1 + 0.04 * breath * breathe(u);
    fx.shape(horizonSky, {
      name: 'sky', at: OPEN, size: skyBox, color: 'secondary', color2: 'accent', color3: 'gold',
      p: { ...sky, grow, blur },
      close: {
        size: keys([0, 1], [0.7, 1], [1, 0]),
        p: { grow: (e) => 1 - 0.92 * ease.smooth(Math.min(1, e / 0.8)) },
      },
    });
    fx.shape(horizonSun, {
      name: 'sun', at: OPEN, size: sunBox, color: rim, color2: hot, glow: 1,
      p: { ...sunP, h: (u) => rest + 0.02 * H * breath * breathe(u), r: (u) => radius * (1 + 0.04 * breath * breathe(u)), halo: 1 },
      // The sun sinks into the sea, the rays and halo with it.
      close: { size: keys([0, 1], [0.85, 1], [1, 0]), p: { h: (e) => 1 - 1.3 * ease.in(Math.min(1, e / 0.8)), halo: (e) => 1 - ease.smooth(e) } },
    });
    fx.shape(horizonSea, {
      name: 'sea', at: OPEN, size: seaBox, color: 'secondary', color2: 'accent', color3: rim,
      p: { ...seaP, col: 1 },
      close: { size: keys([0, 1], [0.6, 1], [1, 0]), p: { col: (e) => 1 - ease.smooth(Math.min(1, e / 0.7)) } },
    });
    // The pale strip: it brightens as the sky closes up over it and is what is left at the very end.
    fx.shape(disc, {
      name: 'haze', at: OPEN, pos: [0, 0.03], size: [1.2 * W, 1.2 * (0.14 + 0.1 * haze)], color: rim, color2: hot, glow: 1,
      alpha: (u) => 0.55 + 0.1 * breath * breathe(u), p: { radius: 0.67, bloom: 0.8 },
      close: { size: keys([0, 1], [0.5, 1.1], [0.8, 1.05], [1, 0]) },
    });

    // Flecks of light flicker on the water under the sun.
    const water = { shape: 'box', w: 2.2 * column, h: 0.7 * D, at: [0, -0.5 * D] } as const;
    fx.sprites({
      name: 'glints', at: OPEN, sprite: 'spark', rate: 9 * fx.p.glints * n, life: [0.25, 0.5], from: water,
      rot: 0, aspect: [2.5, 5], size: [0.05 * chunk, 0.09 * chunk], sizeOver: keys([0, 0.2], [0.3, 1], [1, 0]),
      color: [hot, 'gold'], glow: 1, close: { size: keys([0, 1], [0.35, 0]) },
    });

    // Haze wisps drift slowly along the horizon, in soft styles only: ink-outlined wisps in a flat style read as dirt. A stream repeats every longest life: one period.
    if (haze > 0 && soft) {
      fx.sprites({
        name: 'haze', at: OPEN, sprite: 'mote', rate: 1.6 * haze * n, life: [1.5, PERIOD],
        from: { shape: 'box', w: 1.5 * W, h: 0.5, at: [0, 0.28] }, dir: 0, spread: 0.1, speed: [0.1, 0.35],
        rot: 0, aspect: [4, 7], size: [0.07, 0.12], sizeOver: keys([0, 0.2], [0.25, 1], [0.75, 1], [1, 0.3]),
        alpha: soft ? 0.4 : 1, color: [hot, 'accent', 'gold'], glow: 0.8, close: { size: keys([0, 1], [0.35, 0]) },
      });
    }

    fx.light({ name: 'sun', at: OPEN, pos: [0, rest], color: 'gold', intensity: (u) => 0.7 + 0.2 * breath * breathe(u), radius: 3 + 0.5 * W });

    fx.sound('rise', { volume: 0.35 });
    // A soft chime as the last light goes.
    fx.sound('sparkle', { when: 'stop', volume: 0.25 });
  },
});
