import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { seedClay, seedLeaves } from '../../shapes/clay-ball-sprouts.ts';

const duration = 1.84;
const phase = (t: number, start: number, span: number) => ease.smooth(clamp01((t - start) / span));

export default defineEffect({
  id: 'nature.clay-ball-sprouts',
  title: 'Clay ball bursting into sprouts',
  category: 'nature',
  use: 'Play at the centre of a planted seed ball when the clay cracks and seedlings push through.',
  find: {
    en: ['clay ball bursting into sprouts', 'seed bomb germination', 'cracking mud pellet', 'seedlings breaking through clay', 'sprouting seed ball'],
    zh: ['泥球爆开长出嫩芽', '种子球发芽', '泥丸开裂', '幼苗破土而出'],
  },
  events: ['hit.light'],
  timing: 'once', duration, kind: 'growth', objects: ['clay'],
  center: [0, 0.56], extent: 1.94, extentMax: 2.65,
  params: {
    radius: { default: 0.81, min: 0.55, max: 1.07, about: 'Radius of the intact clay pellet.' },
    splitTime: { default: 0.38, min: 0.22, max: 0.62, about: 'Seconds before the split throws off its cap.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of sprouts rising from the split.' },
    height: { default: 1.62, min: 1.13, max: 2.05, about: 'Height of the tallest stem in units.' },
    spread: { default: 1.04, min: 0.68, max: 1.38, about: 'Distance from the centre to the outside shoots.' },
    blade: { default: 0.62, min: 0.41, max: 0.74, about: 'Length of each leaf as it unfolds.' },
    chips: { default: 17, min: 6, max: 32, about: 'How many fragments break off the clay cap.' },
    throwSpeed: { default: 5.3, min: 3.2, max: 6.9, about: 'Launch speed of the loose clay in units per second.' },
  },
  variants: {
    terracotta: {
      about: 'A broad red clay ball bursts into a dense fan of spring green leaves.',
      colors: ['#91d858', '#208044', '#d0e958', '#fff5a6'],
      parts: { clay: { colors: ['#e68c51', '#822f22', '#ffcc8c'] }, chips: { colors: '#bf6536' } },
      params: { radius: 1, count: 5, blade: 0.41, spread: 1.35, chips: 28 },
    },
    twins: {
      about: 'Two broad leaves on each of a pair of short stalks for a small planting reward.',
      scale: 0.8, params: { count: 2, radius: 0.61, height: 1.17, spread: 0.72, blade: 0.65, chips: 7 },
    },
    moonGarden: {
      about: 'Silver blue seedlings slowly unfurl over a midnight husk.',
      colors: ['#7ee5f0', '#474494', '#aca3ff', '#effffe'], speed: 0.76,
      params: { height: 2, splitTime: 0.58, spread: 0.82, blade: 0.45, throwSpeed: 3.5 },
    },
    goldenRing: {
      about: 'Green seedlings sprout around the rim of a glowing golden husk.',
      colors: ['#79d957', '#1f8a44', '#ffe14d', '#fffbe0'],
      parts: {
        clay: { colors: ['#ffd700', '#d4a017', '#fff5b0'], brightness: 1.08 },
        chips: { colors: ['#ffd700', '#d4a017', '#fff5b0'] },
      },
      glow: 1.5,
      params: { radius: 1.07, splitTime: 0.42, count: 4, height: 1.5, spread: 1.24, blade: 0.58, chips: 9, throwSpeed: 3.4 },
    },
  },
  build(fx) {
    const { radius, splitTime, count, height, spread, blade, chips, throwSpeed } = fx.p as
      Record<'radius' | 'splitTime' | 'count' | 'height' | 'spread' | 'blade' | 'chips' | 'throwSpeed', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const grain = fx.rand.next();
    const calm = fx.reduced;
    const close = (t: number) => 1 - phase(t, 1.29, 0.46);
    const r = radius * k;

    const launch = throwSpeed * (calm ? 0.48 : 1);
    fx.sprites({
      name: 'chips', sprite: 'shard', at: splitTime, count: Math.round(chips * fx.intensity),
      from: { shape: 'disc', r: r * 0.4 }, life: [0.31, 0.61], dir: Math.PI / 2, spread: 3.09,
      speed: [0.55 * launch, launch], drag: 2.8, gravity: 10, rot: [0, Math.PI],
      size: [0.065, 0.118], aspect: [1.05, 1.68], sizeOver: u => 1 - phase(u, 0.24, 0.76),
      color: ['accent', fx.recoloured('chips') ? 'primary' : 'gold', 'secondary'],
    });
    fx.sprites({
      name: 'grit', at: splitTime + 0.025, sprite: 'mote', from: { shape: 'disc', r: r * 0.52 },
      count: Math.round(chips * 1.45 * fx.intensity), emit: 0.09, life: [0.22, 0.51],
      dir: Math.PI / 2, spread: 3.48, speed: [1, throwSpeed * (calm ? 0.38 : 0.82)], drag: 2.1, gravity: 7,
      size: [0.036, 0.079], sizeOver: u => 1 - u * u, color: ['accent', 'primary', 'secondary'], glow: 0.18,
    });

    // Start each stem below the torn lip. Both leaves inherit its moving tip, including the final curl down.
    for (let i = 0; i < n; i++) {
      const side = 2 * i / (n - 1) - 1;
      const outside = Math.abs(side);
      const start = splitTime + outside * 0.09 + fx.rand.next() * 0.055;
      const life = 1.75 - start;
      const sway = (fx.rand.next() - 0.5) * 0.17;
      const stagger = n === 4 && outside < 0.5 ? 0.18 * Math.sign(side) : 0;
      const h = k * (height * (1 - 0.48 * outside ** 1.6 + 0.08 * (fx.rand.next() - 0.5)) + stagger);
      const reach = k * (side * spread + sway);
      const spacing = Math.min(1, (2 * spread / (n - 1) + 0.29) / (1.55 * blade));
      const length = blade * k * (1.02 - 0.17 * outside) * (1 - 0.095 * (n - 3)) * spacing;
      const grow = (u: number) => (calm ? ease.outCubic : ease.outBack)(clamp01(u * life / 0.55));
      const fold = (u: number) => close(start + u * life);
      const point = (s: number, u: number): Vec2 => {
        const v = s * grow(u);
        const x = side * r * 0.18 + (reach - side * r * 0.18) * ease.smooth(v) + k * (sway - 0.14 * side) * Math.sin(Math.PI * v);
        return [x * fold(u), (h * v - r * 0.41 * (1 - v)) * fold(u)];
      };
      fx.ribbon({ name: 'stems', at: start, dur: life, path: point, segments: 18,
        width: u => k * 0.175 * fold(u) * phase(u * life, 0, 0.08), taper: s => 1 - 0.38 * s,
        color: ['secondary', fx.recoloured('stems') ? 'primary' : 'good', 'accent'], glow: 0.04 });
      const size = (u: number) => length * phase(u * life, 0, 0.29) * fold(u);
      fx.shape(seedLeaves, { name: 'leaves', at: start, dur: life, size: u => 1.24 * size(u),
        pos: u => {
          const [x, y] = point(1, u);
          return [x, y + 0.32 * size(u)];
        },
        color: fx.recoloured('leaves') ? 'primary' : 'good', color2: 'accent', color3: 'core',
        p: { open: u => phase(u * life, 0.2, 0.38), tilt: sway + side * 0.21 },
      });
    }
    fx.shape(seedClay, { name: 'clay', dur: duration,
      size: u => r * close(u * duration) * (1.18 + (calm ? 0 : 0.1) * Math.sin(Math.PI * clamp01(u * duration / splitTime))),
      color: fx.recoloured('clay') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
      p: { grain, split: u => phase(u * duration, 0.08, splitTime - 0.08), burst: u => phase(u * duration, splitTime, 0.14) },
    });
    fx.feel({ at: splitTime, shake: 0.09 });
    fx.sound('hit', { at: splitTime, volume: 0.52, pitch: 0.84 });
  },
});
