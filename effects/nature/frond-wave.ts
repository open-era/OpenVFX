import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

type Params = 'height' | 'pairs' | 'spread' | 'width' | 'curl' | 'opening' | 'pollen';
const duration = 1.8;

function unfold(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const n = Math.round(p.pairs);
  const k = Math.sqrt(fx.intensity);
  const h = p.height * k;
  const lean = fx.rand.range(-0.24, -0.12);
  const progress = (u: number) => ease.smooth(clamp01(u / p.opening));
  const wave = (u: number) => calm ? 1 : progress(u);
  const end = (u: number) => 1 - ease.smooth(clamp01((u - 0.71) / 0.25));
  const open = (u: number) => ease.outCubic(clamp01(u / 0.18)) * end(u);

  // The unrolled section and coiled tip share a tangent at the moving bend, arching gracefully into z.
  function stem(s: number, u: number): [number, number, number] {
    const w = wave(u);
    const neck = 0.13 + w * 0.87;
    const t = Math.min(s, neck);
    const bend = calm ? 0.58 : 0.58 + 0.32 * Math.sin(7 * u) * w;
    const angle = lean + bend * t;
    const r = (0.112 + 0.02 * w) * h;
    const over = Math.max(0, s - neck);
    const a = angle + p.curl * over;
    const scale = calm ? 1 : (0.45 + 0.55 * ease.out(clamp01(u / 0.27))) * Math.sqrt(end(u));
    const swayZ = calm ? 0 : 0.08 * h * Math.sin(5 * u) * w * t;
    return [
      scale * (h * (Math.cos(lean) - Math.cos(angle)) / bend + r * (Math.cos(angle) - Math.cos(a))),
      scale * (h * (Math.sin(angle) - Math.sin(lean)) / bend + r * (Math.sin(a) - Math.sin(angle))),
      scale * (-0.28 * h * t * t + 0.55 * r * Math.sin(p.curl * over) + swayZ),
    ];
  }

  fx.ribbon({
    name: 'stem', dur: duration, path: stem, segments: 46, alpha: end,
    width: u => 0.15 * k * open(u), taper: s => 1 - 0.58 * s,
    color: ['secondary', 'good', 'good', 'core'], glow: 0.65,
  });

  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    for (const side of [-1, 1]) {
      const at = 0.14 + 0.79 * f + side * 0.012;
      const length = k * p.spread * (1 - 0.68 * f ** 1.7) * fx.rand.range(0.92, 1.05);
      const unfurl = (u: number) => ease.smooth(clamp01((wave(u) - 0.76 * f - 0.02) / 0.22));
      const leaf = (s: number, u: number): [number, number, number] => {
        const [x, y, z] = stem(at, u);
        const reach = s * length * unfurl(u) * (calm ? 1 : end(u));
        const angle = lean + at * (calm ? 0.58 : 0.58 + 0.32 * Math.sin(7 * u) * wave(u))
          + side * (0.26 + 1.12 * unfurl(u) - 0.52 * s - 0.22 * f);
        // Cup both sides forward into a dihedral V-trough around the arched stem and curl gently toward the tips.
        const cup = reach * unfurl(u) * (0.48 * (1 - 0.24 * f) * (1 - 0.42 * s) + 0.09 * side * Math.sin(Math.PI * f));
        return [x + reach * Math.sin(angle), y + reach * Math.cos(angle), z + cup];
      };
      fx.ribbon({
        name: 'leaflets', dur: duration, path: leaf, segments: 10, alpha: end,
        width: u => p.width * k * (1 - 0.43 * f) * open(u) * unfurl(u),
        taper: s => Math.sin(Math.PI * s) ** 0.72 * (1.25 - 0.55 * s),
        color: side < 0 ? ['secondary', 'secondary', 'good', 'good', 'primary'] : ['primary', 'good', 'good', 'accent', 'accent'],
        glow: 0.38,
      });
      fx.ribbon({
        name: 'veins', dur: duration, path: leaf, segments: 7, alpha: end,
        width: u => 0.23 * p.width * k * open(u) * unfurl(u),
        taper: s => 1 - s, color: ['core', 'accent', 'good'], glow: 0.85,
      });
    }
  }

  fx.shape(glow, {
    name: 'bud', dur: duration, pos: u => stem(1, u),
    size: u => k * open(u) * (fx.look.solid ? 0.13 : 0.34) * (1 - 0.46 * wave(u)),
    color: 'good', color2: 'core', glow: 0.95, p: { power: fx.look.solid ? 0.4 : 2 },
  });
  fx.sprites({
    name: 'pollen', sprite: 'mote', at: 0.2, emit: 0.72, count: p.pollen * fx.intensity,
    life: [0.36, 0.62], speed: [0.25, 0.84], gravity: -1.9, size: [0.043, 0.088],
    sizeOver: keys([0, 0], [0.22, 1], [1, 0]), alphaOver: fade(0.12, 0.55),
    color: ['accent', 'primary', 'good'], glow: 0.9,
    each(mark) {
      const birth = (0.2 + 0.72 * mark.i / Math.max(1, mark.n - 1)) / duration;
      const [x, y, z] = stem(0.12 + 0.72 * wave(birth) * mark.r[0], birth);
      mark.x += x + (mark.r[1] - 0.5) * p.spread * wave(birth);
      mark.y += y;
      mark.z += z + (mark.r[3]! - 0.5) * 0.72 * p.spread * wave(birth);
    },
  });
  fx.sound('rise', { volume: 0.42, pitch: 1.28 });
  fx.sound('sparkle', { at: duration * p.opening, volume: 0.36, pitch: 1.2 });
}

export default defineEffect({
  id: 'nature.frond-wave',
  title: 'Glowing fern frond',
  category: 'nature',
  use: 'Place the root at a healing spot to send a wave of green light up an uncurling fern.',
  find: {
    en: ['glowing green frond uncurling wave', 'fiddlehead unfurl', 'fern leaf growth', 'regrowth spell'],
    zh: ['发光蕨叶', '嫩芽舒展', '绿色治愈波'],
  },
  events: ['spell.cast', 'pickup.health'],
  timing: 'once',
  duration,
  extent: 1.82, extentMax: 2.6, center: [0, 1.4],
  kind: 'growth', objects: ['stem', 'leaflets', 'veins'],
  params: {
    height: { default: 2.7, min: 2.1, max: 3.2, about: 'Length of the fully opened stem.' },
    pairs: { default: 8, min: 5, max: 10, about: 'Pairs of leaves along the stem.' },
    spread: { default: 0.98, min: 0.64, max: 1.22, about: 'Length of the lowest leaves.' },
    width: { default: 0.22, min: 0.13, max: 0.29, about: 'Width across the broadest blade.' },
    curl: { default: 6.4, min: 4.4, max: 7, about: 'Bend of the young fern in radians per stem length.' },
    opening: { default: 0.58, min: 0.37, max: 0.69, about: 'Fraction of the play spent unfurling.' },
    pollen: { default: 22, min: 8, max: 42, about: 'Number of floating grains released by the fern.' },
  },
  variants: {
    bracken: { about: 'A tall dense frond for a forest spring.', params: { pairs: 10, height: 3.2, width: 0.16 }, colors: ['#6ae458', '#128657', '#e4ff85'] },
    frost: { about: 'An icy fern unfolds slowly in a winter garden.', speed: 0.76, params: { spread: 1.2, pollen: 40 }, colors: ['#53ccff', '#477eea', '#d7fbff'] },
    sprout: { about: 'A short broad sprout for a minor heal.', scale: 0.75, speed: 1.32, params: { pairs: 5, width: 0.29, height: 2.1 } },
    glass: {
      about: 'A clear pale-blue glass fern unfurls slowly with crisp white veins and a few icy glints.',
      colors: ['#7fe4ff', '#1c6b97', '#d4fbff', '#ffffff'],
      speed: 0.92,
      glow: 0.95,
      opacity: 0.86,
      saturation: 1.12,
      brightness: 1.02,
      params: { pairs: 10, width: 0.17, height: 2.85, spread: 0.95, opening: 0.54, pollen: 12 },
      parts: {
        stem: { opacity: 0.82, saturation: 0.95, brightness: 1.0 },
        leaflets: { opacity: 0.68, saturation: 0.92, brightness: 1.12, glow: 0.9 },
        veins: { colors: ['#f4feff', '#c2f4ff', '#ffffff'], opacity: 0.95, glow: 1.2 },
        bud: { colors: '#e8fcff', glow: 1.25, size: 0.85 },
        pollen: { sprite: 'diamond', colors: ['#ffffff', '#d9fbff', '#8fe8ff'], density: 1.1, size: 1.7, glow: 1.4 },
      },
    },
  },
  build(fx) { unfold(fx, false); },
  reduced(fx) { unfold(fx, true); },
});
