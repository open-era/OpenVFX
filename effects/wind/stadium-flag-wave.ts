import { defineEffect, keys } from '../../core/index.ts';
import { terraceFlag } from '../../shapes/terrace-flag.ts';

const turn = 2 * Math.PI;

export default defineEffect({
  id: 'wind.stadium-flag-wave',
  title: 'Stadium flag wave',
  category: 'wind',
  use: 'Place at the centre of a cheering section to send a rolling wave of team flags across the stands.',
  find: {
    en: ['stadium flags rippling in wave', 'supporters waving team flags', 'grandstand banner wave', 'crowd flags fluttering in unison', 'stadium celebration confetti'],
    zh: ['体育场旗帜波浪起伏', '球迷看台挥旗', '助威旗浪', '队旗随风飘扬', '庆祝彩纸'],
  },
  events: ['victory', 'score.gain'],
  timing: 'loop', duration: 3, release: 0.55, attack: 0.16,
  extent: 4.4, extentMax: 5.5,
  kind: 'deform', objects: [],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Flags in the front rank, with one fewer behind.' },
    span: { default: 3.2, min: 2.4, max: 4, about: 'Distance from the middle to the last supporter in each direction.' },
    size: { default: 1, min: 0.78, max: 1.21, about: 'Scale of the poles and cloth relative to the crowd.' },
    lift: { default: 0.62, min: 0.21, max: 0.73, about: 'Height of the cheer as it reaches each flag.' },
    waves: { default: 1, min: 0.55, max: 1.7, about: 'Number of wave crests crossing the section at once.' },
    curl: { default: 0.15, min: 0.045, max: 0.2, about: 'Depth of the travelling folds at the fly edge.' },
    length: { default: 1.16, min: 0.8, max: 1.26, about: 'Reach of each banner from its pole.' },
    band: { default: 0.19, min: 0.1, max: 0.31, about: 'Half width of the contrasting team stripe.' },
    paper: { default: 32, min: 0, max: 75, about: 'Number of tumbling paper flecks in the air, 0 for none.' },
  },
  variants: {
    homeEnd: { about: 'A packed end of the stadium sends two quick red and gold swells down the rows.', colors: ['#e32d3e', '#81214c', '#ffd353', '#fff6cf'], params: { count: 7, waves: 1.7, span: 4, paper: 60 }, speed: 1.2 },
    awayFans: { about: 'A small pocket of visiting fans waves broad blue flags without confetti.', colors: ['#158bfa', '#202b77', '#b3f5ff'], params: { count: 3, span: 2.4, size: 1.21, band: 0.3, paper: 0 }, speed: 0.8 },
    procession: { about: 'A single rank of short standards dips slowly for an opening ceremony.', parts: { upperFlags: { off: true } }, params: { lift: 0.28, length: 0.86, curl: 0.07, waves: 0.6, paper: 8 }, speed: 0.65 },
  },
  build(fx) {
    const { count, span, size, lift, waves, curl, length, band, paper } = fx.p as Record<
      'count' | 'span' | 'size' | 'lift' | 'waves' | 'curl' | 'length' | 'band' | 'paper', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const start = fx.rand.angle();
    const close = { size: keys([0, 1], [0.18, 0.91], [0.66, 0.15], [0.86, 0]) };
    // The rear terrace is a step higher and farther away. Both ranks sample
    // one travelling cheer, with the rear grips halfway between the front ones.
    for (const back of [true, false]) {
      const depth = back ? 1.35 : 0;
      const projection = 1 / (1 + 0.14 * depth);
      const scale = k * size * projection * Math.min(1, 1.55 * span / (n - 1));
      for (let i = 0; i < n - Number(back); i++) {
        const lane = (i + (back ? 0.5 : 0)) / (n - 1);
        const x = (2 * lane - 1) * span;
        const y = -0.52 + depth * 0.98 + 0.18 * (2 * lane - 1) ** 2 + fx.rand.range(-0.07, 0.07);
        const offset = start - turn * lane * waves - depth * 0.32 + fx.rand.range(-0.14, 0.14);
        const phase = (u: number) => turn * u + offset;
        const fold = fx.rand.angle();
        const height = fx.rand.range(0.92, 1.02) * scale;
        const alternate = (i + Number(back)) % 2 === 0;
        fx.shape(terraceFlag, {
          name: back ? 'upperFlags' : 'frontFlags', pos: [x * projection * k, y * k],
          size: [height, height * 1.5], close, glow: 0,
          color: back ? 'secondary' : alternate ? 'primary' : 'accent',
          color2: back ? 'primary' : alternate ? 'accent' : 'secondary', color3: 'core',
          p: {
            lift: u => lift * (calm ? 0.48 + 0.09 * Math.cos(phase(u)) : (0.5 + 0.5 * Math.cos(phase(u))) ** 2),
            lean: u => (calm ? 0.018 : 0.105) * Math.sin(phase(u)),
            fold: u => fold + turn * u * (calm ? 1 : 4) + 0.48 * Math.sin(phase(u)),
            curl: curl * (calm ? 0.29 : 1), length, band, canton: alternate ? 1 : 0,
          },
        });
      }
    }
    for (let i = 0; i < n; i++) {
      const x = (2 * i + 1 - n) * span * k / n;
      const y = fx.rand.range(1.42, 2.18) * k;
      const z = fx.rand.range(-0.85, 0.85) * k;
      const r = Math.min(0.72, span / n) * k;
      fx.sprites({
        name: 'confetti', rate: paper * fx.intensity / (1.5 * n), life: 1.5,
        from: { shape: 'disc', at: [x, y], r },
        flight: { from3d: { shape: 'sphere', at: [x, y, z], r }, tilt: fx.rand.range(-0.6, 0.6) },
        sprite: 'shard', size: [0.036 * k, 0.062 * k], aspect: [1.2, 2.1],
        sizeOver: keys([0, 0], [0.14, 1], [0.7, 0.92], [1, 0]),
        speed: [0.15 * k, 0.63 * k], drag: 0.6, gravity: (calm ? 0.68 : 2.6) * k,
        spin: calm ? [-1, 1] : [-8, 8], color: ['accent', 'core', 'primary'], glow: 0.12,
        close: { size: keys([0, 1], [0.32, 0]) },
      });
    }
    fx.sound('wind', { loop: true, volume: 0.24 });
  },
});
