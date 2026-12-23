import { defineEffect, fade, keys } from '../../core/index.ts';

const close = {
  size: keys([0, 1], [0.22, 0.86], [0.56, 0], [1, 0]),
  alpha: keys([0, 1], [0.36, 1], [0.56, 0], [1, 0]),
};
const tau = Math.PI * 2;

// Each seed rolls in place within its two curved valves, which share one moving axis.
function pod(i: number, radius: number, size: number, split: number, sway: number, rock: number, seed: number, calm: boolean) {
  const phase = (0.13 + i * 0.618034 + seed * 0.09) % 1;
  const yaw = i * 2.27 + seed * 2;
  const lane = radius * 0.83 * (2 * ((0.48 + i * 0.271 + seed * 0.08) % 1) - 1);
  const length = size * (0.79 + 0.38 * ((i * 0.717 + 0.86) % 1));
  const age = (u: number) => (u + phase) % 1;
  const grow = (u: number) => calm ? 1 : Math.min(1, Math.sin(Math.PI * age(u)) * 2.65);
  const point = (s: number, u: number, side: number): [number, number] => {
    const t = age(u);
    const wave = tau * t + yaw;
    const angle = 1.96 + 0.74 * Math.sin(yaw) + rock * Math.sin(wave * 2) * (calm ? 0.12 : 1);
    const x = radius * (2 * (calm ? phase : t) - 1) + 0.1 * Math.sin(wave * 2);
    const y = lane + sway * (calm ? 0.21 : 1) * Math.sin(wave * 2 + 0.55 * Math.cos(wave));
    const a = length * grow(u);
    const along = a * (side === 0 ? (s - 0.5) * 0.72 - 0.075 : (s - 0.5) * (side < 0 ? 1.48 : 1.22));
    const bow = Math.sin(Math.PI * s) * (1 - 0.32 * s) + 0.45 * s * s;
    const cross = a * side * split * bow * (0.9 + (calm ? 0.03 : 0.15) * Math.sin(wave * 3));
    return [x + along * Math.cos(angle) - cross * Math.sin(angle), y + along * Math.sin(angle) + cross * Math.cos(angle)];
  };
  return { point, grow, length, yaw };
}

export default defineEffect({
  id: 'nature.glowing-seed-husks',
  title: 'Drifting glowing seed husks',
  category: 'nature',
  use: 'Place in a forest clearing to carry split seed shells with luminous kernels through the air.',
  find: {
    en: ['drifting glowing seed husks', 'floating luminous seed pods', 'glowing chaff in the breeze', 'split seeds with glowing hearts'],
    zh: ['飘浮的发光种壳', '随风飘动的荧光种荚', '发光的种子外壳'],
  },
  events: ['ambient.fireflies'],
  kind: 'motes',
  objects: [],
  timing: 'loop',
  duration: 6,
  release: 0.65,
  extent: 2.75,
  extentMax: 3.85,
  elemental: true,
  params: {
    count: { default: 9, min: 6, max: 13, about: 'Number of husks crossing the clearing in one cycle.' },
    radius: { default: 2.08, min: 1.45, max: 2.65, about: 'Half width of the drifting field.' },
    size: { default: 0.51, min: 0.34, max: 0.64, about: 'Length from the base of a shell to its fork.' },
    split: { default: 0.39, min: 0.26, max: 0.56, about: 'How widely the two curved lips part around the seed.' },
    sway: { default: 0.28, min: 0.1, max: 0.52, about: 'Height of the eddies carrying the hulls.' },
    rock: { default: 0.68, min: 0.22, max: 1.16, about: 'Angle through which each husk rocks in the breeze.' },
    kernel: { default: 0.4, min: 0.25, max: 0.54, about: 'Width of the shining grain inside each husk.' },
    dust: { default: 5, min: 2, max: 9, about: 'Tiny grains of pollen shed per second.' },
  },
  variants: {
    milkweed: { about: 'A slow sparse flight of large ivory seeds in pale green shells.', colors: ['#a9e783', '#43896e', '#fff4c2'], speed: 0.72, params: { count: 6, split: 0.52, size: 0.62, dust: 3 } },
    cinders: { about: 'Small copper husks tumble quickly in a shower of golden pollen.', colors: ['#ff9538', '#bd452d', '#ffed75'], speed: 1.32, params: { count: 13, size: 0.36, rock: 1.08, dust: 9 } },
    moonPods: { about: 'Violet husks cradle broad blue lights in a sheltered grove.', colors: ['#b79cff', '#684ec2', '#74faff'], params: { kernel: 0.53, radius: 1.7, rock: 0.28, sway: 0.15, split: 0.48 } },
    spinningSeeds: {
      about: 'Glowing pink seeds shed their husks and tumble slowly downward through a drift of pollen.',
      colors: ['#ffb3c7', '#a8456e', '#ff7096'],
      speed: 0.95,
      params: { count: 12, radius: 1.95, size: 0.6, sway: 0.52, rock: 1.16, kernel: 0.54, dust: 9 },
      parts: {
        outerHulls: { off: true },
        innerHulls: { off: true },
        kernels: { rotation: -Math.PI / 2 },
      },
    },
    blueFlames: {
      about: 'Cold blue fire consumes the seed husks, pods springing wide open around large cyan kernels in a spray of glowing embers.',
      colors: ['#2377ff', '#102f9e', '#b9f6ff'],
      speed: 1.5,
      glow: 1.5,
      params: { count: 11, radius: 2.14, size: 0.47, split: 0.54, sway: 0.37, rock: 0.88, kernel: 0.52, dust: 9 },
      parts: {
        outerHulls: { brightness: 0.85, glow: 2 },
        innerHulls: { brightness: 1, glow: 1.8 },
        kernels: { colors: ['#2f8bff', '#b3f4ff'], brightness: 1, glow: 1.5 },
      },
    },
    grassSeeds: {
      about: 'A brisk spray of loose grass seeds tumbles wide across the clearing in a drift of golden chaff.',
      colors: ['#7bc043', '#2f6b2a', '#9ed44a'],
      speed: 1.25,
      glow: 1.05,
      particleSize: 1.15,
      params: { count: 13, radius: 2.55, size: 0.46, split: 0.5, sway: 0.52, rock: 1.16, kernel: 0.54, dust: 9 },
      parts: {
        outerHulls: { off: true },
        innerHulls: { off: true },
        kernels: { colors: ['#8fd34a', '#e6f59a'], brightness: 1.1, glow: 1.05 },
        pollen: { size: 1.9, colors: ['#cfe98a', '#fff2b8'] },
      },
    },
  },
  build(fx) {
    const { count, radius, size, split, sway, rock, kernel, dust } = fx.p;
    const n = Math.max(1, Math.round(count * Math.sqrt(fx.intensity)));
    for (let i = 0; i < n; i++) {
      const { point, grow, length, yaw } = pod(i, radius, size, split, sway, rock, fx.rand.range(0, 1), false);
      for (const side of [-1, 1]) {
        fx.ribbon({
          name: side < 0 ? 'outerHulls' : 'innerHulls', dur: 6, segments: 12, close,
          path: (s, u) => point(s, u, side),
          width: u => length * grow(u) * (side < 0 ? 0.36 : 0.29),
          taper: s => Math.pow(Math.sin(Math.PI * s), 0.7) * (1.36 - 0.85 * s),
          color: side < 0 ? ['secondary', 'secondary', 'primary'] : ['secondary', 'primary', 'primary'], glow: 0.23,
        });
      }
      fx.ribbon({
        name: 'kernels', dur: 6, segments: 12, close, path: (s, u) => point(s, u, 0),
        width: u => length * grow(u) * kernel * (1 + 0.12 * Math.cos(tau * 3 * u + yaw)),
        taper: s => Math.sqrt(Math.max(0, 4 * s * (1 - s))) * (1.25 - 0.5 * s),
        color: ['accent', 'accent', 'core', 'core'], glow: 1,
      });
    }
    fx.sprites({
      name: 'pollen', sprite: 'mote', rate: dust * fx.intensity, life: [0.65, 1],
      from: { shape: 'disc', r: radius * 0.75 }, dir: 0, spread: 0.7, speed: [0.14, 0.43], gravity: -0.42,
      size: [0.034, 0.077], alphaOver: fade(0.22, 0.38), color: ['accent', 'primary', 'secondary'], glow: 0.85,
      close: { size: keys([0, 1], [0.33, 0], [1, 0]) },
    });
    fx.sound('sparkle', { loop: true, volume: 0.1 });
  },
  reduced(fx) {
    const { count, radius, size, split, sway, rock, kernel } = fx.p;
    const n = Math.max(1, Math.round(count * Math.sqrt(fx.intensity)));
    for (let i = 0; i < n; i++) {
      const { point, length } = pod(i, radius, size, split, sway, rock, fx.rand.range(0, 1), true);
      for (const side of [-1, 1, 0]) {
        fx.ribbon({
          name: side === 0 ? 'kernels' : side < 0 ? 'outerHulls' : 'innerHulls', dur: 6, segments: 12, close,
          path: (s, u) => point(s, u, side), width: length * (side === 0 ? kernel : side < 0 ? 0.36 : 0.29),
          taper: s => Math.pow(Math.sin(Math.PI * s), 0.7) * (1.36 - 0.85 * s),
          color: side === 0 ? ['accent', 'accent', 'core'] : side < 0 ? ['secondary', 'secondary', 'primary'] : ['secondary', 'primary', 'primary'],
          glow: side === 0 ? 1 : 0.23,
        });
      }
    }
    fx.sound('sparkle', { loop: true, volume: 0.1 });
  },
});
