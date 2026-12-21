import { defineEffect, keys } from '../../core/index.ts';
import { cloudScales, highCloud, scaleStar } from '../../shapes/cloudborne-scales.ts';

export default defineEffect({
  id: 'ambient.cloudborne-scales',
  title: 'Gleaming scales through clouds',
  category: 'ambient',
  use: 'Place in a gap in the sky for a fleeting glimpse of a great serpent slipping between clouds.',
  find: {
    en: ['gleaming scales through clouds', 'sky serpent', 'dragon scales in mist', 'shining scaled back', 'cloud dragon passing'],
    zh: ['云中龙鳞闪光', '龙鳞穿云', '云间游龙', '鳞片反光'],
  },
  events: ['spawn'],
  timing: 'once', duration: 3.2, center: [0, 2.067], extent: 3.75, extentMax: 4.95,
  elemental: true, kind: 'fog', objects: ['scales'],
  params: {
    radius: { default: 2.65, min: 1.85, max: 3.15, about: 'Half span of the glimpse, in world units.' },
    girth: { default: 0.22, min: 0.15, max: 0.27, about: 'Thickness of the scaled flank relative to the span.' },
    bend: { default: 0.19, min: 0.09, max: 0.26, about: 'Depth of the undulation between the clouds.' },
    count: { default: 12, min: 8, max: 16, about: 'Number of overlapping plates along the back.' },
    speed: { default: 4.5, min: 2, max: 7, about: 'How many columns of scales glide past in one crossing.' },
    clouds: { default: 0.59, min: 0.48, max: 0.73, about: 'Size of the banks veiling either end of the body.' },
    shine: { default: 1, min: 0.45, max: 1.55, about: 'Strength of the reflection and length of its rays.' },
    glints: { default: 7, min: 4, max: 10, about: 'Number of points that catch the light in turn.' },
  },
  variants: {
    sunDragon: { about: 'Broad golden plates shine through small apricot clouds.', colors: ['#f9a72c','#892f40','#ffd98a','#fffbea'], params: { count: 8, clouds: 0.49, girth: 0.27, shine: 1.4 } },
    seaMist: { about: 'A slender jade serpent moves slowly through deep banks of sea mist.', colors: ['#38ceae','#13456b','#93e8ed','#f2ffff'], params: { bend: 0.12, speed: 2, clouds: 0.7, girth: 0.17 }, speed: 0.8 },
    stormFlight: { about: 'A tightly curved violet flank flashes past in a flurry of fine scales.', colors: ['#9d7bff','#402478','#66dfff','#fff4fb'], params: { bend: 0.25, count: 16, speed: 7, glints: 10 }, speed: 1.35 },
  },
  build(fx) {
    const { radius, girth, bend, count, speed, clouds, shine, glints } = fx.p as Record<
      'radius' | 'girth' | 'bend' | 'count' | 'speed' | 'clouds' | 'shine' | 'glints', number>;
    const span = radius * Math.sqrt(fx.intensity);
    const motion = fx.reduced ? 0.12 : 1;
    const start = fx.rand.next() * 0.42 - 0.21;
    const offset = fx.rand.next() * 2;
    const turn = (u: number) => start + (0.5 - u) * motion * 1.55;
    const back = (x: number, u: number) => 0.32 * x + bend * Math.sin(4.5 * x + turn(u));
    const open = keys([0, 0], [0.1, 0.73], [0.21, 1], [0.74, 1], [0.9, 0.61], [0.97, 0]);
    const body = (u: number) => span * open(u);
    const height = span * 0.78;
    const slope = 1.25 * girth;
    const sweep = slope / Math.hypot(1, slope);
    const crest = (u: number) => body(u) * (girth + bend * Math.sin(turn(u)));
    const bank = keys([0, 0], [0.08, 0.8], [0.18, 1], [0.8, 1], [0.93, 0.47], [0.98, 0]);

    // The far wisps sit behind the arc; the nearer cloud lips occlude its ends. The far wisps keep their flat
    // high-cloud artwork behind the action; the near banks are volumes in space, so the highCloud artwork stays
    // their ordinary-shape fallback while three.js ray-marches real cloud thickness around the scaled back.
    for (const side of [-1, 1]) {
      const x = 0.42 * side;
      fx.shape(highCloud, {
        name: 'wisps', size: [u => span * clouds * bank(u), u => span * clouds * 0.48 * bank(u)],
        pos: u => [body(u) * (x + 0.12 * (0.5 - u) * motion), height + body(u) * (back(x, u) - 0.29 * side), -body(u) * clouds * 0.27],
        color: 'primary', color2: 'secondary', color3: 'accent', p: { side, curl: u => offset + 4 * motion * u },
      });
    }
    // Both halves share the crest and the same unwrapped lattice, but recede on opposite sides.
    for (const side of [-1, 1]) {
      fx.shape(cloudScales, {
        name: 'scales', size: body, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.12,
        facing: [side * slope, 0, 1], pos: u => [0, height, crest(u)],
        p: { side, bend, girth, count, turn, shine, slide: u => offset + speed * u * motion, phase: u => (u - 0.5) * 8 * motion - 0.8 },
      });
    }
    const n = Math.round(glints);
    for (let j = 0; j < n; j++) {
      const x = ((j + 0.5) / n - 0.5) * 1.12;
      const y = girth * (fx.rand.next() * 0.92 - 0.24);
      const peak = 0.5 + 0.53 * x - 0.13 * y / girth + 0.08 * fx.rand.next();
      const reach = (0.16 + 0.135 * fx.rand.next()) * Math.sqrt(shine);
      const pulse = fx.reduced ? 0.39 : 0.138;
      fx.shape(scaleStar, {
        name: 'glints', color: 'core', color2: 'accent', glow: 0.95,
        pos: u => {
          const at = x + (u - peak) * speed * motion / (0.56 * count);
          return [body(u) * at, height + body(u) * (back(at, u) + y), crest(u) - body(u) * (sweep * Math.abs(at) - 0.018)];
        },
        size: u => body(u) * reach * Math.max(0, 1 - ((u - peak) / pulse) ** 2) ** 2,
        rot: u => 0.15 + motion * (u - peak) * 2,
      });
    }
    for (const side of [-1, 1]) {
      const x = 0.76 * side;
      fx.volume({
        name: 'clouds', material: 'water', fallback: highCloud,
        size: [u => span * clouds * bank(u), u => span * clouds * 0.91 * bank(u)],
        pos: u => [body(u) * (x + 0.055 * Math.sin(5 * u + side) * motion), height + body(u) * back(x, u), body(u) * clouds * 0.31],
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0.5,
        thickness: u => 0.42 * (0.86 + 0.3 * bank(u)) + 0.07 * motion * u,
        density: u => 1.22 + 0.6 * bank(u),
        turbulence: u => 0.9 + 0.28 * Math.sin(4 * u + side),
        flow: u => 0.36 + 0.5 * motion * u,
        p: { side, curl: u => offset + side + 5 * motion * u },
      });
    }
    fx.sound('shield', { at: 0.32, volume: 0.23, pitch: 0.85 });
  },
});
