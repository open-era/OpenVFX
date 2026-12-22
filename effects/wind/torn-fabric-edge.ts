import { defineEffect, type Fx, TAU } from '../../core/index.ts';
import { tornHem } from '../../shapes/wind-torn-fabric-edge.ts';

type Param = 'span' | 'drop' | 'cuts' | 'rip' | 'gust' | 'folds' | 'yarn' | 'trim';

function build(fx: Fx<Param>) {
  const { span, drop, cuts, rip, gust, folds, yarn, trim } = fx.p as Record<Param, number>;
  const motion = fx.reduced ? 0.14 : 1;
  const k = Math.sqrt(fx.intensity);
  const seed = fx.rand.range(1, 41);
  const closeSize = (u: number) => Math.max(0, 1 - u * 1.18) ** 2;
  const swayAt = (u: number) => Math.sin(TAU * 2 * u + seed);
  const common = {
    size: [span * k / 1.58, drop * k / 1.16], dur: fx.duration, glow: 0,
    facing: 'upright' as const,
    close: { size: closeSize },
  } as const;
  const p = {
    seed, cuts: Math.round(cuts), rip, gust: gust * motion, folds, yarn, trim, motion,
    time: (u: number) => TAU * 2 * u,
  };
  // Separate cloth, stitched binding, and loose frayed threads in z, rippling together with the gust.
  fx.shape(tornHem, {
    ...common, name: 'cloth',
    pos: (u) => [0, 0, (-0.04 + gust * 0.25 * motion * swayAt(u)) * k],
    color: 'primary', color2: 'secondary', color3: 'accent', p,
  });
  fx.shape(tornHem, {
    ...common, name: 'stitches',
    pos: (u) => [0, 0, (0.04 + gust * 0.22 * motion * swayAt(u)) * k],
    color: 'secondary', color2: 'core', p: { ...p, part: 1 },
  });
  fx.shape(tornHem, {
    ...common, name: 'fray',
    pos: (u) => [0, 0, (0.08 + gust * 0.42 * motion * swayAt(u)) * k],
    color: 'accent', color2: 'primary', p: { ...p, part: 2 },
  });
  // Loose 3D yarn tendrils whipping out of the torn edge into depth with the wind folds.
  const sy = drop * k / 1.16;
  const ribCount = 4;
  for (let i = 0; i < ribCount; i += 1) {
    const f = (i + 0.5) / ribCount;
    const x0 = (-0.42 + 0.84 * f) * span * k;
    const y0 = 0.04 * sy;
    const len = (0.34 + 0.42 * yarn) * drop * k;
    const zSign = i % 2 === 0 ? 1 : -1;
    const phase = seed + i * 1.9;
    fx.ribbon({
      name: 'fray', dur: fx.duration, segments: 12,
      path: (s, u) => {
        const w = TAU * 2 * u - s * 3.1 + phase;
        const whip = s * s * motion;
        const dx = whip * (0.28 + gust * 2.2) * k * (0.65 + 0.35 * Math.sin(w));
        const dy = -s * len + whip * gust * 0.7 * k * Math.cos(w * 0.9);
        const dz = zSign * (0.06 + s * (0.26 + gust * 2.4 * motion) * (0.55 + 0.45 * Math.sin(w + 0.7))) * k;
        return [x0 + dx, y0 + dy, dz];
      },
      width: (0.032 + 0.04 * yarn) * k,
      taper: (s) => 1 - 0.72 * s,
      color: i % 2 === 0 ? ['accent', 'primary', 'secondary'] : ['primary', 'accent', 'core'],
      glow: 0.4,
      close: { size: closeSize, alpha: closeSize },
    });
  }
  fx.sound('whoosh', { loop: true, pitch: 1.34, volume: 0.13 });
}

export default defineEffect({
  id: 'wind.torn-fabric-edge', category: 'wind', title: 'Fluttering torn fabric edge',
  use: 'Center on a ripped canopy or coat hem with the stitched edge above and loose threads blowing to the right.',
  find: {
    en: ['fluttering torn fabric edge', 'ragged cloth hem', 'frayed threads in wind', 'tattered canopy fringe', 'ripped cloth flapping'],
    zh: ['破布边随风飘动', '撕裂的布边', '毛边线头', '破损的衣摆', '飘动的布穗'],
  },
  events: ['weather.storm'], timing: 'loop', duration: 2, release: 0.5,
  extent: 2, extentMax: 2.6, kind: 'strips', objects: [], elemental: true,
  params: {
    span: { default: 3.16, min: 2.3, max: 4.1, about: 'Width along the fixed seam in units.' },
    drop: { default: 1.55, min: 1, max: 2.4, about: 'Length of the cloth before tearing in units.' },
    cuts: { default: 6, min: 3, max: 10, about: 'Number of tears splitting the free edge.' },
    rip: { default: 0.66, min: 0.25, max: 0.82, about: 'Depth of the cuts into the fabric.' },
    gust: { default: 0.15, min: 0.04, max: 0.21, about: 'Sideways pull and lift at the loose tips.' },
    folds: { default: 2.4, min: 1.1, max: 3.8, about: 'Number of travelling folds across the seam.' },
    yarn: { default: 0.18, min: 0.06, max: 0.26, about: 'Length of unravelling threads relative to the drop.' },
    trim: { default: 0.1, min: 0.055, max: 0.17, about: 'Distance of the stitches below the bound edge.' },
  },
  variants: {
    tornPaper: {
      about: 'A pale strip of torn paper lifts in short gusts without stitching or dangling threads.',
      colors: ['#f2dba9', '#a27653', '#fff7da'], parts: { stitches: { off: true }, fray: { off: true } },
      params: { drop: 1.22, rip: 0.39, cuts: 9, folds: 1.6, gust: 0.12 }, speed: 1.38,
    },
    stormRags: {
      about: 'Deep splits and long red tatters whip back and forth in a gale.',
      colors: ['#ce344a', '#5d1b40', '#ff9866'], params: { drop: 2.3, rip: 0.82, gust: 0.21, cuts: 5, yarn: 0.25 }, speed: 1.55,
    },
    wornCanvas: {
      about: 'A wide olive awning with heavy binding barely moves in a breeze.',
      colors: ['#859b60', '#344841', '#e6d88a'], params: { span: 4, trim: 0.16, drop: 1.18, gust: 0.06, folds: 1.3, cuts: 4 }, speed: 0.65,
    },
  },
  build, reduced: build,
});
