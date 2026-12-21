import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { quartzGlint, quartzPoint } from '../../shapes/quartz-pillars.ts';

type Param = 'count' | 'height' | 'width' | 'spread' | 'cut' | 'rise' | 'breadth' | 'glint';

function pillars(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { count, height, width, spread, cut, rise, breadth, glint } = fx.p as Record<Param, number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const tipBatches: { zSum: number; slots: number; p: Record<string, Curve> }[] = [];
    const reach = Math.max(spread * Math.floor(n / 2) + width * 0.7, height * 1.035 + 0.17 - 1.45, 1.45) + glint * k;
    const travel = calm ? 1.18 : rise;
    const open = calm ? 0.36 : 0.23;
    const close = 1.48;
    const envelope = (u: number) => {
      const t = u * fx.duration;
      const end = Math.min(1, Math.max(0, (t - close) / 0.38));
      return ease.outCubic(Math.min(1, t / open)) * (1 - end * end * (3 - 2 * end));
    };

    // The tallest crystal is at the back. Each new pair overlaps its foot,
    // but leans away from its neighbours toward the tips.
    const layout = (distance: number) => distance * spread;
    for (let i = 0; i < n; i++) {
      const distance = (Math.floor((i + (n % 2)) / 2) + (n % 2 === 0 ? 0.5 : 0)) * (i % 2 === 1 ? -1 : 1);
      const row = Math.abs(distance);
      const side = Math.sign(distance);
      const x = layout(distance);
      const foot = 0.055 * (Math.ceil((n - 1) / 2) - row);
      const z = -0.3 + Math.min(row, 2) * 0.3 + (row > 2 ? 0.1 : 0);
      const facing = 'upright' as const;
      const h = height * (1 - row * 0.175 + side * 0.045) * (0.965 + fx.rand.next() * 0.07);
      const w = width * (1 - row * 0.075) * (0.94 + fx.rand.next() * 0.12);
      const lean = side * (0.28 + 0.15 * row);
      const axis = fx.rand.next() * 0.38 - 0.19;
      const start = 0.12 + row * 0.052;
      const crest = start + travel;
      const front = (u: number) => (u * fx.duration - start) / travel;
      const point = {
        pos: (u: number): [number, number, number] => [x * envelope(u), (foot + h * 0.5) * envelope(u), z * envelope(u)],
        facing,
        size: [(u: number) => w * envelope(u) / 0.68, (u: number) => h * envelope(u) / 1.84] as const,
        p: { lean, axis, cut, front, breadth: calm ? 0.32 : breadth },
      };
      fx.shape(quartzPoint, { ...point, name: 'quartz', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05 });
      fx.shape(quartzPoint, {
        ...point, name: 'updraft',
        pos: (u: number): [number, number, number] => [x * envelope(u), (foot + h * 0.5) * envelope(u), (z + 0.03) * envelope(u)],
        color: 'primary', color2: 'accent', color3: 'core',
        size: [u => w * envelope(u) * 1.55 / 0.68, u => h * envelope(u) * 1.5 / 1.84],
        p: { ...point.p, band: 1 }, glow: 0.85,
      });
      const tipX = x + w * (lean * 0.5 / 0.68 + axis * 0.55);
      const radius = glint * k * (1 - row * 0.13) * (calm ? 0.65 : 1);
      const zGroup = n >= 7 ? (row < 1.5 ? 0 : 1) : (row < 1 ? 0 : 1);
      const batch = tipBatches[zGroup] ??= { zSum: 0, slots: 0, p: {} };
      batch.zSum += z;
      const j = batch.slots++;
      const rays = keys([0, 0], [0.26, radius], [0.49, radius * 0.58], [1, 0]);
      const t = (u: number) => travel - 0.01 + 0.65 * u;
      const tipScale = (u: number) => envelope(t(u) / fx.duration);
      const phase = (u: number) => (t(u) - crest + 0.13) / 0.49;
      batch.p[`x${j}`] = u => phase(u) <= 0 || phase(u) >= 1 ? 3 : tipX * tipScale(u) / reach;
      batch.p[`y${j}`] = u => ((foot + h) * tipScale(u) - 1.45) / reach;
      batch.p[`r${j}`] = u => rays(Math.max(0, Math.min(1, phase(u)))) * tipScale(u) / reach;
    }
    for (const batch of tipBatches) {
      if (batch) {
        fx.shape(quartzGlint, {
          name: 'tips', at: travel - 0.01, dur: 0.65, pos: [0, 1.45, batch.zSum / batch.slots], facing: 'upright', size: reach,
          color: 'core', color2: 'accent', glow: 0.91, p: batch.p,
        });
      }
    }
    fx.sound('hit', { at: 0.12 + travel, pitch: 1.8, volume: 0.22 });
  };
}

export default defineEffect({
  id: 'light.quartz-pillars',
  title: 'Quartz pillars glowing upward',
  category: 'light',
  use: 'Place at the foot of a crystal shrine as its power travels up the quartz and lights each tip.',
  find: {
    en: ['quartz pillars glowing upward', 'light climbing a crystal cluster', 'crystal spires charging', 'glowing quartz points', 'gemstone shrine activation'],
    zh: ['石英柱向上发光', '水晶簇充能', '沿水晶柱上升的光带', '晶尖闪光', '水晶祭坛激活'],
  },
  events: ['spell.cast', 'charge.release'],
  timing: 'once', duration: 2, center: [0, 1.45], extent: 1.95, extentMax: 2.85,
  kind: 'sweep', objects: ['quartz'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of individual quartz points in the cluster.' },
    height: { default: 2.72, min: 2.1, max: 3.45, about: 'Height of the central prism in world units.' },
    width: { default: 0.34, min: 0.24, max: 0.43, about: 'Half-width of the central prism before the bevel.' },
    spread: { default: 0.54, min: 0.4, max: 0.62, about: 'Distance between adjacent pillars at mid-height.' },
    cut: { default: 0.22, min: 0.14, max: 0.34, about: 'Share of each prism cut into a pointed crown.' },
    rise: { default: 0.91, min: 0.57, max: 1.18, about: 'Seconds for the glow to travel from root to tip.' },
    breadth: { default: 0.19, min: 0.1, max: 0.3, about: 'Depth of the rising band relative to each crystal.' },
    glint: { default: 0.31, min: 0.18, max: 0.47, about: 'Radius of the star at the tallest tip.' },
  },
  variants: {
    amethyst: {
      about: 'Seven slim violet points light up in a dense amethyst bed.',
      colors: ['#bc82fc', '#533392', '#ed95fb', '#fff3ff'], params: { count: 7, width: 0.25, spread: 0.43, height: 2.42 },
    },
    frost: {
      about: 'A quick white shimmer climbs three tall blue ice needles.',
      colors: ['#83e7ff', '#2259ad', '#47bfff', '#f4ffff'], params: { count: 3, height: 3.35, cut: 0.33, rise: 0.6, breadth: 0.11 },
    },
    sunstone: {
      about: 'A slow amber glow fills squat golden prisms and breaks into large stars.',
      colors: ['#ffba36', '#ac421e', '#ff8117', '#fffbd2'], params: { width: 0.42, height: 2.2, rise: 1.15, breadth: 0.29, glint: 0.45 },
    },
    dryingStone: {
      about: 'Grey stone pillars dry pale from their bases upward as a thin damp waterline climbs to their caps.',
      colors: ['#333b43', '#d8cfba', '#727c84', '#cfe0ea'],
      params: { count: 3, height: 2.12, width: 0.43, spread: 0.58, cut: 0.14, rise: 1.18, breadth: 0.12, glint: 0.18 },
      parts: { tips: { off: true }, updraft: { opacity: 0.75, glow: 0.5 } },
    },
    turningPillar: {
      about: 'One tall glowing emerald crystal pillar turns slowly as light climbs to its crown.',
      colors: ['#b6ffe3', '#1e7f6b', '#5cffd0', '#f4fffb'],
      params: { count: 3, height: 3.45, width: 0.43, spread: 0.4, cut: 0.16, rise: 1.18, breadth: 0.3, glint: 0.4 },
      speed: 0.55, spin: 0.9, glow: 1.3, intensity: 1.1,
      parts: { quartz: { offset: [0, -1.72] }, updraft: { offset: [0, -1.72] }, tips: { offset: [0, -1.72] } },
    },
  },
  build: pillars(false),
  reduced: pillars(true),
});
