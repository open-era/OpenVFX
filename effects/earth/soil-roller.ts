import { defineEffect, ease } from '../../core/index.ts';
import { packingDrum, rolledSoil } from '../../shapes/soil-roller.ts';

function smooth(x: number) {
  return ease.smooth(Math.max(0, Math.min(1, x)));
}

export default defineEffect({
  id: 'earth.soil-roller',
  title: 'Heavy roller flattening loose soil',
  category: 'earth',
  use: 'Centre on the finished grade of a construction strip to roll loose dirt flat from left to right.',
  find: {
    en: ['heavy roller flattens loose soil', 'steamroller compacting dirt', 'road roller packing earth', 'flatten a bumpy dirt road', 'lawn roller smoothing topsoil', 'soil compactor pass'],
    zh: ['重型压路机压平松土', '滚筒压实泥土', '路基碾压', '压路机平整土路', '滚压表土'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.4, extent: 2.97, extentMax: 3.63, center: [0, 0.55],
  kind: 'grains', objects: ['roller'], elemental: true,
  params: {
    length: { default: 3.6, min: 2.65, max: 4.4, about: 'Length of the strip of soil in units.' },
    radius: { default: 0.65, min: 0.48, max: 0.78, about: 'Radius of the heavy drum in units.' },
    loose: { default: 0.49, min: 0.25, max: 0.69, about: 'Extra height of the loose dirt above the finished grade.' },
    depth: { default: 0.37, min: 0.22, max: 0.53, about: 'Depth of soil left behind the roller.' },
    clods: { default: 12, min: 7, max: 21, about: 'Number of rough clods along the strip before rolling.' },
    pass: { default: 1.46, min: 1.06, max: 1.63, about: 'Seconds for the drum to travel across the soil.' },
    grit: { default: 5, min: 2, max: 10, about: 'Grains kicked up at each pressure point.' },
  },
  variants: {
    garden: { about: 'A small green lawn roller runs quickly across a short bed of fine topsoil.', colors: ['#c28d59', '#583932', '#ffe8aa'], parts: { roller: { colors: ['#5da367', '#24454b', '#d9ee95'] } }, params: { length: 2.7, loose: 0.29, radius: 0.48, pass: 1.08, clods: 19, grit: 2 } },
    roadworks: { about: 'An oversized steel drum presses a deep road foundation under a yellow tow arm.', colors: ['#b68157', '#523c40', '#f0c892'], parts: { roller: { colors: ['#96abb5', '#283341', '#ffbd28'] } }, params: { length: 4.28, radius: 0.78, depth: 0.52, pass: 1.62, clods: 8 } },
    redClay: { about: 'Large red clods crumble into a shallow strip with a busy spray of clay chips.', colors: ['#df7143', '#752e28', '#ffc27b'], params: { loose: 0.68, depth: 0.24, clods: 7, grit: 10, pass: 1.21 } },
  },
  build(fx) {
    const { length, radius, loose, depth, clods, pass, grit } = fx.p as Record<
      'length' | 'radius' | 'loose' | 'depth' | 'clods' | 'pass' | 'grit', number>;
    const k = Math.sqrt(fx.intensity);
    const half = length * (fx.reduced ? 0.29 : 0.5);
    const salt = fx.rand.range(2, 39);
    const duration = fx.duration;
    const calm = fx.reduced;
    const start = 0.22;
    const progress = (u: number) => {
      const t = Math.max(0, Math.min(1, (duration * u - start) / pass));
      return 0.65 * t + 0.35 * ease.smooth(t);
    };
    const front = (u: number) => half * (2 * progress(u) - 1);
    const surface = (u: number) => k * smooth(u / 0.08) * (1 - smooth((u - 0.82) / 0.15));
    const drum = (u: number) => radius * k * smooth(u / 0.095) * (1 - smooth((duration * u - start - pass) / 0.21));
    fx.shape(rolledSoil, {
      name: 'soil', dur: duration, size: [u => (half + radius * 0.5) * surface(u), u => 1.04 * surface(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { half, loose, depth, drum: radius, count: Math.round(clods), front, salt },
    });
    fx.shape(packingDrum, {
      name: 'roller', dur: duration, size: [u => 1.82 * drum(u), u => 1.59 * drum(u)],
      pos: u => [front(u) * surface(u), 0.985 * drum(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { turn: u => (front(u) + half) / radius },
    });
    // Throw grit from the moving contact patch, not from the centre of the bed.
    for (let i = 0; i < 7; i++) {
      const at = start + pass * (i + 0.4) / 8;
      const x = Math.min(half - 0.16 * radius, front(at / duration) + 0.52 * radius);
      fx.sprites({
        name: 'grit', at, sprite: 'shard', count: Math.round(grit * fx.intensity),
        from: { shape: 'point', at: [k * x, k * (0.62 * loose - 0.08 * radius)] },
        life: [0.21, 0.37], speed: [1.6 * k, (calm ? 1.85 : 3.15) * k], dir: 0.98, spread: 0.82, gravity: 13 * k,
        size: [0.044 * k, 0.082 * k], spin: [-8, 8], sizeOver: u => 1 - u * u,
        color: ['accent', 'primary', 'secondary'], glow: 0,
      });
    }
    fx.feel({ at: start, shake: 0.11 });
    fx.sound('hit', { at: start, pitch: 0.59, volume: 0.64 });
    fx.sound('hit', { at: start + pass * 0.54, pitch: 0.48, volume: 0.32 });
  },
});
