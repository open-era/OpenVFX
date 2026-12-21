import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { dawnDisk, rimedStone, rimeFlash } from '../../shapes/frost-at-sunrise.ts';

// Centre, half width, half height, slope and first point of reflection on each outcrop.
const outcrops = [
  [-0.78, -0.23, 0.96, 1.03, 0.18, 0.26],
  [0.81, -0.53, 1.03, 0.76, -0.13, -0.23],
  [-1.37, -0.84, 0.55, 0.48, -0.21, 0.14],
  [-0.15, -0.91, 0.82, 0.61, 0.08, -0.28],
  [1.07, -1.08, 0.59, 0.34, 0.23, 0.34],
] as const;

export default defineEffect({
  id: 'ambient.frost-at-sunrise', category: 'ambient', title: 'Frosty rocks glinting at sunrise',
  use: 'Place at the horizon of a winter pass when the first sunlight catches frost on the boulders.',
  find: {
    en: ['frosty rocks glinting at sunrise', 'dawn light on icy boulders', 'hoarfrost sparkling on stones', 'winter sun over a frozen ridge'],
    zh: ['日出时结霜的岩石闪闪发光', '晨光下的冰霜', '岩石上的白霜', '冬日朝阳'],
  },
  timing: 'once', duration: 3, extent: 2, extentMax: 2.55,
  events: ['level.start'], kind: 'glints', objects: ['rocks'], elemental: true,
  params: {
    radius: { default: 1.29, min: 0.89, max: 1.5, about: 'Radius of the rising sun including its outer rays.' },
    rise: { default: 0.81, min: 0.48, max: 1.04, about: 'Height the sun climbs above the horizon.' },
    relief: { default: 1, min: 0.72, max: 1.26, about: 'Vertical scale of the rocky foreground.' },
    frost: { default: 0.23, min: 0.1, max: 0.42, about: 'Thickness of the rime on each exposed ledge.' },
    count: { default: 7, min: 3, max: 10, about: 'Number of ice facets that catch the sun.' },
    glint: { default: 0.55, min: 0.3, max: 0.68, about: 'Length of the rays reflected in each crystal.' },
    linger: { default: 0.51, min: 0.32, max: 0.81, about: 'Seconds each reflection takes to open and close.' },
  },
  variants: {
    alpenglow: { about: 'A broad apricot sun lights the heavy frost on a high violet ridge.', colors: ['#97bcf9', '#433468', '#ff9559', '#fff6d4'], params: { radius: 1.48, relief: 1.21, frost: 0.36, rise: 0.97 } },
    firstLight: { about: 'A sliver of early sunlight picks out three long, slow glints.', params: { rise: 0.49, radius: 1, count: 3, glint: 0.6, linger: 0.8 }, speed: 0.8 },
    diamondDust: { about: 'Fine flashes race over a low bank of blue ice under a pale sun.', colors: ['#53bded', '#234369', '#acefff', '#ffffff'], params: { relief: 0.76, count: 10, glint: 0.31, linger: 0.36, frost: 0.41 }, speed: 1.2 },
    lunarSunrise: {
      about: 'A harsh white sun rises behind a dark ridge of bare lunar rock.',
      colors: ['#454954', '#090b11', '#d5e6ff', '#ffffff'], glow: 2.8,
      params: { radius: 1.28, rise: 0.56, relief: 1.2, frost: 0.1 },
      parts: {
        frost: { off: true }, glints: { off: true },
        sun: { colors: ['#e2ebff', '#ffffff'] },
        horizon: { colors: ['#a6caff', '#f1f6ff', '#ffffff'], size: 1.6 },
      },
    },
  },
  build(fx) {
    const { radius, rise, relief, frost, count, glint, linger } = fx.p as Record<
      'radius' | 'rise' | 'relief' | 'frost' | 'count' | 'glint' | 'linger', number>;
    const k = Math.sqrt(fx.intensity);
    const frame = (u: number) => k * ease.outCubic(clamp01(u / 0.16)) * ease.smooth(clamp01((0.96 - u) / 0.18));
    const climb = (u: number) => rise * (fx.reduced ? 0.73 : ease.out(clamp01((u - 0.04) / 0.7)));
    const solarX = fx.rand.range(0.34, 0.49);
    const sunlight = fx.recoloured('sun') ? 'accent' : 'gold';
    fx.shape(dawnDisk, {
      name: 'sun', color: sunlight, color2: 'core', glow: 0.28,
      pos: u => [solarX * frame(u), (climb(u) - 0.17) * frame(u)], size: u => radius * frame(u),
      p: { horizon: u => (0.22 - climb(u)) / radius, reach: u => 0.38 + 0.59 * climb(u) },
    });
    for (let i = 0; i < 3; i++) {
      const side = i === 1 ? -1 : 1;
      const x = side * (i === 2 ? 1.28 : 0.82);
      const w = i === 2 ? 0.48 : 0.95;
      fx.ribbon({ name: 'horizon', color: ['primary', 'accent', 'core'], glow: 0.24, segments: 10,
        path: (s, u) => [(x + w * (s * 2 - 1)) * frame(u), (0.06 + i * 0.15) * frame(u)],
        alpha: u => ease.smooth(clamp01((0.91 - u) / 0.16)),
        width: u => (0.045 + 0.048 * climb(u)) * frame(u), taper: s => Math.sin(Math.PI * s) });
    }

    const n = Math.round(count);
    const order = [1, 0, 4, 3, 2, 0, 3, 1, 2, 4];
    const first = 0.54;
    const span = 1.63;
    for (let i = 0; i < outcrops.length; i++) {
      const [x, y, w, ht, pitch, spot] = outcrops[i]!;
      const h = ht * relief;
      const base = y + (h - ht) * 0.52;
      const slope = pitch + fx.rand.range(-0.09, 0.09);
      const seam = fx.rand.range(-0.39, 0.36);
      const peak = first + span * order.indexOf(i) / (n - 1);
      const sweep = (u: number) => fx.reduced ? spot : spot - 2.2 * (u * fx.duration - peak) / linger;
      for (const ice of [false, true]) {
        fx.shape(rimedStone, {
          name: ice ? 'frost' : 'rocks', color: ice ? 'accent' : 'secondary', color2: ice ? 'core' : 'primary',
          color3: ice && !fx.recoloured('frost') ? 'gold' : 'accent', glow: ice ? 0.12 : 0,
          pos: u => [x * frame(u), base * frame(u)], size: [u => w * frame(u), u => h * frame(u)],
          p: { slope, seam, crust: frost, frost: ice ? 1 : 0, sweep },
        });
      }
      for (let j = order.indexOf(i); j >= 0 && j < n; j = order.indexOf(i, j + 1)) {
        const dx = (j < 5 ? spot : -spot) + fx.rand.range(-0.08, 0.08);
        const dy = Math.min(0.63 + slope * dx, 1.18 + 1.12 * dx, 1.09 - 0.88 * dx);
        const when = first + span * j / (n - 1);
        const amplitude = glint * fx.rand.range(0.82, 1.18) * (fx.reduced ? 0.62 : 1);
        const tilt = fx.rand.range(-0.26, 0.26);
        const gleam = (u: number) => ease.smooth(clamp01(1 - 2 * Math.abs(u * fx.duration - when) / linger));
        fx.shape(rimeFlash, { name: 'glints', color: 'core', color2: 'accent', glow: 0.82,
          pos: u => [(x + dx * w) * frame(u), (base + dy * h) * frame(u)],
          size: u => amplitude * frame(u) * gleam(u), rot: u => tilt + (fx.reduced ? 0 : 0.21 * gleam(u)) });
      }
    }
    fx.sound('sparkle', { at: first - 0.08, volume: 0.19, pitch: 1.17 });
  },
});
