import { defineEffect, keys, TAU } from '../../core/index.ts';
import { frothCell, frothNymph } from '../../shapes/spittlebug-froth.ts';

// Position and resting radius. The larger chambers nest behind the nymph;
// a necklace of much smaller ones seals the front of the nest.
type Cell = [number, number, number];
const chambers: Cell[] = [
  [0.13, 0.12, 0.59], [-0.38, 0.12, 0.41], [0.6, 0.03, 0.4],
  [-0.11, 0.43, 0.31], [0.37, 0.41, 0.3], [-0.25, -0.25, 0.35], [0.39, -0.27, 0.34],
];
const pillows: Cell[] = [
  [0.31, 0.1, 0.36], [-0.04, -0.13, 0.33], [-0.28, 0.29, 0.26],
  [0.66, -0.2, 0.23], [0.59, 0.3, 0.21], [0.08, 0.41, 0.2], [-0.47, -0.29, 0.18],
];
const pearls: Cell[] = [
  [0.2, -0.31, 0.17], [0.78, 0.15, 0.14], [-0.23, -0.35, 0.14],
  [-0.5, 0.37, 0.12], [0.11, 0.62, 0.12], [0.48, -0.36, 0.14],
  [-0.06, 0.18, 0.11], [0.85, -0.1, 0.1], [0.44, 0.57, 0.1],
  [-0.52, -0.32, 0.1], [0.05, -0.4, 0.11], [0.52, 0.04, 0.11],
  [-0.14, 0.58, 0.089], [0.32, -0.43, 0.09], [0.73, 0.35, 0.085],
  [-0.4, -0.41, 0.08], [0.03, 0.27, 0.08], [0.66, -0.35, 0.08],
];

export default defineEffect({
  id: 'ambient.spittlebug-froth', title: 'Breathing spittlebug froth', category: 'ambient',
  use: 'Place on a plant stem where a hidden nymph pumps air into its nest of foam with each breath.',
  find: {
    en: ['froth swelling with insect breathing', 'spittlebug foam', 'cuckoo spit', 'froghopper nymph', 'pulsing bubble mass'],
    zh: ['随昆虫呼吸起伏的泡沫', '沫蝉若虫', '沫蝉吐沫', '呼吸气泡团'],
  },
  events: ['buff.regen'], kind: 'bubbles', objects: ['nymph'], elemental: true,
  timing: 'loop', duration: 2, release: 0.48, extent: 1.34, extentMax: 2.05,
  params: {
    radius: { default: 1, min: 0.65, max: 1.35, about: 'Size of the whole foam nest in units.' },
    count: { default: 12, min: 5, max: 18, about: 'Number of tiny bubbles on the surface.' },
    swell: { default: 0.32, min: 0.12, max: 0.48, about: 'Expansion of the foam at full breath.' },
    inhale: { default: 0.35, min: 0.22, max: 0.68, about: 'Fraction of each breath spent inflating the nest.' },
    film: { default: 0.12, min: 0.055, max: 0.24, about: 'Thickness of the curved bubble rims.' },
    sheen: { default: 1, min: 0.55, max: 1.55, about: 'Size of the paired glints on each wet cell.' },
    height: { default: 1, min: 0.72, max: 1.2, about: 'Height of the froth above the insect.' },
  },
  variants: {
    hatchling: { about: 'A tiny nymph sheltered by a sparse cap of foam.', params: { radius: 0.67, count: 6, height: 0.8 }, speed: 1.45 },
    laboured: { about: 'Deep slow breaths raise a tall mass of thick bubbles.', params: { inhale: 0.65, swell: 0.46, height: 1.18, film: 0.21 }, speed: 0.7 },
    dew: { about: 'A sparkling green cushion of fine froth without a visible insect.', colors: ['#8addb6', '#246779', '#d0f8a2'], parts: { nymph: { off: true } }, params: { count: 18, sheen: 1.45, swell: 0.16 } },
  },
  build(fx) {
    const { radius, count, swell, inhale, film, sheen, height } = fx.p as Record<
      'radius' | 'count' | 'swell' | 'inhale' | 'film' | 'sheen' | 'height', number>;
    const scale = radius * Math.sqrt(fx.intensity);
    const depth = swell * (fx.reduced ? 0.2 : 1);
    const close = { size: keys([0, 1], [0.1, 1.04], [0.48, 0.36], [0.69, 0]) };
    // A quick intake and a slower release. The pressure reaches the outer film last.
    const breath = (u: number, delay: number): number => {
      const t = (u + 1 - delay) % 1;
      const v = t < inhale ? t / inhale : (1 - t) / (1 - inhale);
      return v * v * (3 - 2 * v);
    };
    const foam = (name: 'chambers' | 'pillows' | 'pearls', cells: Cell[], n: number, lag: number): void => {
      // Pack three cells into each local box. Its centre follows the pressure
      // wave, so even as the box collapses the cells stay joined together.
      const aspect = Math.sqrt(height);
      for (let i = 0; i < n; i += 3) {
        const group = cells.slice(i, Math.min(n, i + 3)).map(([x, y, r]) => ({
          x: x + (fx.rand.next() - 0.5) * 0.065,
          y: aspect * (y + (fx.rand.next() - 0.5) * 0.06),
          r: r * (0.96 + 0.13 * fx.rand.next()),
        }));
        const left = Math.min(...group.map(c => c.x - c.r));
        const right = Math.max(...group.map(c => c.x + c.r));
        const low = Math.min(...group.map(c => c.y - c.r));
        const high = Math.max(...group.map(c => c.y + c.r));
        const x = (left + right) / 2, y = (low + high) / 2;
        const box = Math.max(right - left, high - low) * 0.52;
        const p: Record<string, number> = { film, sheen };
        group.forEach((c, j) => {
          p[`x${j}`] = (c.x - x) / box;
          p[`y${j}`] = (c.y - y) / box;
          p[`r${j}`] = c.r / box;
        });
        const delay = lag + fx.rand.next() * 0.035;
        const pump = (u: number): number => depth * breath(u, delay);
        const width = (u: number): number => scale * (1 + pump(u) * 0.72);
        const rise = (u: number): number => scale * aspect * (1 + pump(u) * 0.94);
        fx.shape(frothCell, {
          name, close, glow: 0, p,
          pos: u => [x * width(u), y * rise(u) + 0.32 * scale * pump(u)],
          size: [u => box * width(u), u => box * rise(u)],
          color: name === 'pillows' ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
        });
      }
    };
    foam('chambers', chambers, chambers.length, 0);
    fx.shape(frothNymph, {
      name: 'nymph', close, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      pos: u => [-0.615 * scale, scale * (-0.015 + depth * 0.22 * breath(u, 0))],
      size: u => scale * 1.16 * (0.6 + depth * 0.1 * breath(u, 0)),
      p: { flex: u => depth * 0.22 * Math.sin(TAU * u) },
    });
    foam('pillows', pillows, pillows.length, 0.035);
    foam('pearls', pearls, Math.round(count), 0.068);
    fx.sound('bubble', { at: inhale * fx.duration, volume: 0.18 });
  },
});
