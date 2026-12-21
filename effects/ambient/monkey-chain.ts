import { defineEffect, keys, TAU } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { gripLight, hangingMonkey } from '../../shapes/monkey-chain.ts';

type Controls = 'count' | 'reach' | 'sway' | 'lag' | 'curl' | 'radiance' | 'fireflies';

export default defineEffect({
  id: 'ambient.monkey-chain', category: 'ambient', title: 'Swaying chain of glowing monkeys',
  use: 'Hang the first hand from a branch or archway for a living chain of lights that swings below it.',
  find: {
    en: ['swaying chain of glowing monkeys', 'monkeys swinging hand in hand', 'hanging monkey lights', 'luminous monkey garland'],
    zh: ['摇摆的发光猴子串', '手拉手荡秋千的小猴子', '悬挂的猴子彩灯'],
  },
  events: ['ambient.fireflies'], timing: 'loop', duration: 3, release: 0.52,
  extent: 3.32, center: [0, -2.77], extentMax: 6.35,
  kind: 'glow', objects: ['monkeys'], elemental: true,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of monkeys linked by their hands.' },
    reach: { default: 1.1, min: 0.89, max: 1.24, about: 'Size of each monkey and the distance it reaches.' },
    sway: { default: 0.39, min: 0.12, max: 0.54, about: 'Peak swing of the hanging chain in radians.' },
    lag: { default: 0.39, min: 0.12, max: 0.78, about: 'Delay in radians before each lower monkey follows the swing.' },
    curl: { default: 0.92, min: 0.69, max: 1.04, about: 'Reach of the curling tails beside the chain.' },
    radiance: { default: 1, min: 0.55, max: 1.32, about: 'Size of the light pools and the sparkle at each grip.' },
    fireflies: { default: 13, min: 4, max: 30, about: 'Number of drifting lights born each second around the chain.' },
  },
  variants: {
    twins: { about: 'Two broad-tailed monkeys rock together on a short perch.', params: { count: 2, reach: 1.22, curl: 1.04, lag: 0.15 }, speed: 0.82 },
    festival: { about: 'A long multicoloured garland swings in a shower of lights.', colors: ['#f44085', '#5932ac', '#ffbc43', '#fff3ae'], params: { count: 4, reach: 0.92, fireflies: 27, radiance: 1.25 }, speed: 1.22 },
    moonlit: { about: 'A slow blue chain sways gently among a few fireflies.', colors: ['#47baf9', '#5042b7', '#acecff'], params: { sway: 0.17, lag: 0.68, fireflies: 5 }, speed: 0.64 },
  },
  build(fx) {
    const { count, reach, sway, lag, curl, radiance, fireflies } = fx.p as Record<Controls, number>;
    const n = Math.round(count);
    const span = 1.68 * reach;
    const phase = TAU * fx.rand.next();
    const front = fx.rand.next() < 0.5 ? -1 : 1;
    const motion = fx.reduced ? 0.13 : 1;
    const close = { size: keys([0, 1], [0.1, 1.035], [0.32, 0.68], [0.54, 0]) };
    const flat = fx.look.solid > 0;
    const power = Math.sqrt(fx.intensity);
    // Accumulate rigid links in space. Project both ends with the same camera so
    // a grip belongs to both neighbours even as one turns away from the viewer.
    const joint = (index: number, u: number): [number, number] => {
      let x = 0, y = 0, z = 0;
      for (let j = 0; j < index; ++j) {
        const a = TAU * u + phase - lag * j;
        const swing = motion * sway * Math.sin(a);
        const tilt = motion * 0.24 * Math.cos(a + 0.3 * j);
        x += span * Math.sin(swing) * Math.cos(tilt);
        y -= span * Math.cos(swing) * Math.cos(tilt);
        z += span * Math.sin(tilt);
      }
      const projection = 16 / (16 + z);
      return [x * projection, y * projection];
    };
    for (let i = 0; i < n; ++i) {
      const offset = TAU * fx.rand.next();
      const pos = (u: number): [number, number] => {
        const [x, y] = joint(i, u), [bx, by] = joint(i + 1, u);
        return [(x + bx) / 2, (y + by) / 2];
      };
      const size = (u: number) => {
        const [x, y] = joint(i, u), [bx, by] = joint(i + 1, u);
        return Math.hypot(bx - x, by - y) / 1.68;
      };
      const pulse = (u: number) => 0.65 + 0.35 * Math.cos(TAU * u * 2 - i * 1.45 + phase) * motion;
      fx.shape(glow, {
        name: 'aura', pos, close, size: u => size(u) * radiance * (1.06 + 0.21 * pulse(u)),
        color: i % 2 ? 'accent' : 'primary', alpha: flat ? 0.23 : 0.53 * power, glow: 0.96,
      });
      fx.shape(hangingMonkey, {
        name: 'monkeys', pos, close, size, color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
        p: {
          lean: u => {
            const [x, y] = joint(i, u), [bx, by] = joint(i + 1, u);
            return Math.atan2(bx - x, y - by);
          },
          kick: u => 0.094 * Math.sin(2 * TAU * u + offset) * motion,
          side: front * (i % 2 ? -1 : 1), curl, shine: pulse,
        },
      });
    }
    for (let j = 0; j <= n; ++j) {
      const twinkle = (u: number) => 0.65 + motion * 0.35 * Math.cos(TAU * u * 2 - j * 1.45 + phase);
      fx.shape(gripLight, {
        name: 'handlights', pos: u => joint(j, u), color: 'accent', color2: 'core', glow: 0.76,
        size: u => reach * radiance * (0.31 + 0.28 * twinkle(u)), rot: u => 0.32 * Math.sin(TAU * u + j) * motion,
        close: { size: keys([0, 1], [0.38, 0]) }, p: { gleam: twinkle },
      });
    }
    fx.field({
      name: 'fireflies', sprite: 'mote', rate: fireflies * fx.intensity, life: [0.72, 1.5],
      from3d: { shape: 'box', at: [0, -0.51 * span * n, 0], w: 2.8 * reach, h: 0.78 * span * n, d: 1.7 * reach },
      speed: [0.06 * motion, 0.29 * motion], gravity: -0.34 * motion, drag: 1.2,
      size: [0.034 * reach, 0.073 * reach], sizeOver: keys([0, 0], [0.24, 1], [0.7, 0.74], [1, 0]),
      color: ['accent', 'core', 'primary'], glow: 0.88, close: { size: keys([0, 1], [0.3, 0]) },
    });
    fx.sound('pop', { volume: 0.24 });
  },
});
