import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { loosePage } from '../../shapes/loose-page.ts';
import { dustSkirt } from '../../shapes/paper-dust-tornado.ts';

type Params = 'height' | 'sheets' | 'sheetSize' | 'dust' | 'dustSize' | 'collapse' | 'spread' | 'linger';

/** Seconds the play runs: the funnel spins up, buckles, then rains its paper and dust onto the floor. */
const DUR = 3;

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Shared builder for the full and the reduced-motion (calm) plays. */
function tornado(fx: Fx<Params>, calm: boolean): void {
  const { height, sheets, sheetSize, dust, dustSize, collapse, spread, linger } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const H = height;
  // Tc: second the funnel buckles. tail: seconds left for the falling paper and settling dust.
  const Tc = DUR * collapse;
  const tail = DUR - Tc;
  const settleWin = Math.min(0.95, 0.55 + 0.32 * linger) * tail;
  const vortexMax = Math.max(0.5, Math.min(1.15, tail * 0.92));
  const vortexMin = Math.max(0.42, vortexMax * 0.74);
  const spiralMax = Math.max(0.46, Math.min(1.12, tail * 0.9));
  const spiralMin = Math.max(0.38, spiralMax * 0.72);
  const fallAt = Tc + tail * 0.02;
  const fallEmit = Math.min(0.3, settleWin * 0.22);
  const fallLifeMax = Math.max(0.4, settleWin - fallEmit - 0.1);
  const fallLifeMin = Math.max(0.28, fallLifeMax * 0.66);
  const scrapAt = Tc + tail * 0.04;
  const scrapEmit = Math.min(0.34, settleWin * 0.26);
  const scrapLifeMax = Math.max(0.35, settleWin * 0.68);
  const scrapLifeMin = Math.max(0.25, scrapLifeMax * 0.55);
  const cloudAt = Tc + tail * 0.03;
  const cloudEmit = Math.min(0.32, settleWin * 0.24);
  const cloudLifeMax = Math.max(0.35, settleWin * 0.66);
  const cloudLifeMin = Math.max(0.25, cloudLifeMax * 0.62);
  const gritAt = Tc + tail * 0.02;
  const gritEmit = Math.min(0.26, settleWin * 0.2);
  const gritLifeMax = Math.max(0.32, settleWin * 0.58);
  const gritLifeMin = Math.max(0.2, gritLifeMax * 0.55);

  // Seeded start phase and sway, so two plays do not spin in lockstep.
  const phase = fx.rand.angle();
  const swayA = fx.rand.range(-1, 1);
  const swayB = fx.rand.range(-1, 1);

  // ---- 1. Dust funnel: two 3D fields follow the baked vortex column spiralling up off the floor.
  const dustCount = Math.max(8, Math.round(dust * 0.42 * n));
  fx.field({
    name: 'dust', sprite: 'puff', at: 0, emit: Tc,
    count: Math.max(4, Math.round(dust * 0.34 * n)),
    life: [vortexMin, vortexMax],
    path: 'vortex', pathScale: H * 1.1,
    from: { shape: 'point' },
    from3d: { shape: 'box', w: 0.34 * H, h: 0.03 * H, d: 0.34 * H, at: [0, 0, 0] },
    dir: Math.PI / 2, spread: 0.6,
    speed: [2.0 * H, 3.6 * H], gravity: 0.25, drag: 0.45,
    flow: { strength: calm ? 0.16 : 0.46, scale: 0.6, scroll: calm ? 0.7 : 1.5, z: 0.2 },
    size: [0.11 * dustSize * k, 0.26 * dustSize * k],
    sizeOver: keys([0, 0.55], [0.14, 1], [0.72, 0.94], [1, 0.05]),
    alphaOver: keys([0, 0.2], [0.1, 1], [0.75, 0.78], [1, 0]),
    color: ['secondary', 'secondary', 'accent'],
    glow: soft ? 0.16 : 0.04,
    spin: calm ? [-0.4, 0.4] : [-1.2, 1.2],
  });
  fx.field({
    name: 'dust', sprite: 'mote', at: 0, emit: Tc,
    count: dustCount,
    life: [vortexMin * 0.86, vortexMax * 0.96],
    path: 'vortex', pathScale: H * 1.1,
    from: { shape: 'point' },
    from3d: { shape: 'box', w: 0.4 * H, h: 0.04 * H, d: 0.4 * H, at: [0, 0, 0] },
    dir: Math.PI / 2, spread: 0.7,
    speed: [2.1 * H, 3.8 * H], gravity: 0.35, drag: 0.5,
    flow: { strength: calm ? 0.2 : 0.58, scale: 0.5, scroll: calm ? 0.7 : 1.9, z: 0.24 },
    size: [0.036 * dustSize * k, 0.09 * dustSize * k],
    sizeOver: keys([0, 0.45], [0.12, 1], [0.78, 0.9], [1, 0]),
    alphaOver: fade(0.08, 0.3),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.32 : 0.08,
  });

  // ---- 2. Wind bands: three helical ribbons in 3D around the funnel, falling flat and wide as it buckles.
  const col = (u: number): number => smooth((u - collapse) / Math.max(0.08, 0.86 - collapse));
  const ribbonFade = (u: number): number => {
    const fadeStart = collapse + (1 - collapse) * 0.35;
    return 1 - ease.smooth(clamp01((u - fadeStart) / Math.max(0.08, (1 - collapse) * 0.35)));
  };
  const bands: readonly { top: number; mul: number; width: number; colors: readonly Role[] }[] = [
    { top: 0.82, mul: 0.9, width: 0.16, colors: ['secondary', 'primary', 'secondary'] },
    { top: 1.4, mul: 1.0, width: 0.19, colors: ['secondary', 'primary', 'accent'] },
    { top: 2.05, mul: 0.96, width: 0.14, colors: ['secondary', 'accent', 'primary'] },
  ];
  for (let i = 0; i < bands.length; i += 1) {
    const b = bands[i]!;
    const ph = phase + i * 2.1;
    const turns = 0.72 + 0.08 * i;
    const dirSign = i % 2 === 0 ? 1 : -1;
    fx.ribbon({
      name: 'wind', at: 0, dur: DUR, segments: 30,
      path: (s, u) => {
        const t = u * DUR;
        const c = col(u);
        const grow = ease.smooth(clamp01((t - 0.05) / 0.55));
        const h = H * b.top * (1 - 0.86 * c) * grow;
        const y = 0.06 + h * s;
        const radial = H * b.mul * (0.12 + 0.96 * Math.pow(s, 1.5)) * (1 + 0.45 * spread * c) * (0.35 + 0.65 * grow);
        const a = ph + dirSign * (s * TAU * turns + (calm ? 0.35 : 1) * t * (2.1 - 1.1 * c));
        const bend = 0.07 * H * (1 - 0.65 * c);
        return [
          radial * Math.cos(a) + bend * Math.sin(t * 1.7 + s * 3.1) * swayA,
          y,
          radial * Math.sin(a) + bend * Math.cos(t * 1.9 + s * 2.6) * swayB,
        ];
      },
      width: (u) => {
        const t = u * DUR;
        const grow = ease.smooth(clamp01((t - 0.05) / 0.55));
        return k * b.width * grow * ribbonFade(u) * (1 + 0.7 * col(u));
      },
      taper: (s) => Math.sin(Math.PI * s) ** 0.72,
      color: b.colors,
      alpha: (u) => (flat ? 1 : 0.82) * ribbonFade(u),
      glow: soft ? 0.22 : 0.05,
    });
  }

  // ---- 3. Paper sheets carried up the funnel, then released to flutter down and lie on the floor.
  fx.field({
    name: 'sheets', sprite: 'square', at: 0, emit: Tc,
    count: Math.max(6, Math.round(sheets * 0.86 * n)),
    life: [spiralMin, spiralMax],
    path: 'spiral-rise', pathScale: H * (1.0 + 0.2 * spread),
    from: { shape: 'point' },
    from3d: { shape: 'box', w: 0.26 * H, h: 0.04 * H, d: 0.26 * H, at: [0, 0, 0] },
    dir: Math.PI / 2, spread: 0.78,
    speed: [2.2 * H, 3.8 * H], gravity: 0.15, drag: 0.5,
    flow: { strength: calm ? 0.16 : 0.5, scale: 0.55, scroll: calm ? 0.6 : 1.6, z: 0.26 },
    size: [0.62 * sheetSize * k, 1.0 * sheetSize * k],
    aspect: [1.18, 1.5],
    rot: [0, TAU],
    spin: calm ? [-1.2, 1.2] : [-4.4, 4.4],
    sizeOver: keys([0, 0.5], [0.12, 1], [0.8, 1], [1, 0]),
    alphaOver: keys([0, 0.25], [0.1, 1], [0.82, 1], [1, 0]),
    color: ['core', 'accent', 'core'],
    glow: soft ? 0.3 : 0.04,
  });
  fx.field({
    name: 'sheets', sprite: 'square', at: fallAt, emit: fallEmit,
    count: Math.max(6, Math.round(sheets * 0.95 * n)),
    life: [fallLifeMin, fallLifeMax],
    path: 'flutter', pathScale: H * (0.8 + 0.2 * spread),
    from: { shape: 'point' }, dir: Math.PI / 2, spread: 1.3,
    from3d: { shape: 'box', w: 0.4 * H, h: 0.12 * H, d: 0.4 * H, at: [0, 0.08 * H, 0] },
    speed: [0.5 * spread, 1.3 * spread], gravity: 3.2, drag: 0.6,
    flow: { strength: calm ? 0.1 : 0.3, scale: 0.6, scroll: calm ? 0.7 : 1.2, z: 0.1 },
    size: [0.7 * sheetSize * k, 1.08 * sheetSize * k],
    aspect: [1.18, 1.55],
    rot: [0, TAU],
    spin: calm ? [-0.9, 0.9] : [-3.8, 3.8],
    sizeOver: keys([0, 0.35], [0.1, 1], [0.88, 1], [1, 0]),
    alphaOver: keys([0, 0.3], [0.08, 1], [0.86, 1], [1, 0]),
    color: ['core', 'accent', 'core'],
    glow: soft ? 0.24 : 0.04,
  });

  // ---- 4. Scraps: torn bits of paper shaken out of the funnel and tumbling to the ground.
  fx.field({
    name: 'scraps', sprite: 'shard', at: scrapAt, emit: scrapEmit,
    count: Math.max(8, Math.round(sheets * 0.7 * n)),
    life: [scrapLifeMin, scrapLifeMax],
    path: 'flutter', pathScale: H * (0.85 + 0.25 * spread),
    from: { shape: 'point' }, dir: Math.PI / 2, spread: 1.5,
    from3d: { shape: 'box', w: 0.5 * H, h: 0.25 * H, d: 0.5 * H, at: [0, 0.14 * H, 0] },
    speed: [0.6 * spread, 1.5 * spread], gravity: 3.4, drag: 0.7,
    flow: { strength: calm ? 0.16 : 0.45, scale: 0.5, scroll: calm ? 0.8 : 1.8, z: 0.14 },
    size: [0.3 * sheetSize * k, 0.62 * sheetSize * k],
    aspect: [0.7, 1.4],
    rot: [0, TAU],
    spin: calm ? [-2, 2] : [-7, 7],
    sizeOver: keys([0, 0.4], [0.1, 1], [0.84, 0.9], [1, 0]),
    alphaOver: keys([0, 0.25], [0.08, 1], [0.82, 1], [1, 0]),
    color: ['accent', 'core', 'secondary'],
    glow: soft ? 0.36 : 0.07,
  });

  // ---- 5. The collar of dust that drops with the paper as the funnel folds, spreading low and settling.
  fx.sprites({
    name: 'dust', sprite: 'puff', at: cloudAt, emit: cloudEmit,
    count: Math.max(4, Math.round(dust * 0.1 * n)),
    life: [cloudLifeMin, cloudLifeMax],
    from: { shape: 'ring', r: 0.5 * H, at: [0, 0.62 * H] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.78 * H, 0], r: 0.55 * H }, dragZ: 0.9, flowZ: 0.12 },
    spread: 0.5, speed: [0.5 * spread * k, 1.5 * spread * k], gravity: 1.3, drag: 1.8,
    size: [0.13 * dustSize * k, 0.3 * dustSize * k],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.62, 1.15], [1, 0]),
    alpha: flat ? 0.9 : 0.78,
    alphaOver: keys([0, 0.1], [0.08, 1], [0.78, 0.72], [1, 0]),
    rot: [-0.6, 0.6],
    spin: calm ? [-0.2, 0.2] : [-0.7, 0.7],
    color: ['secondary', 'secondary', 'primary'],
    glow: soft ? 0.22 : 0.04,
    each(p) {
      if (p.y < 0.04) {
        p.alpha = 0;
        p.size = 0;
      }
    },
  });

  // ---- 6. Grit flung outward from the breaking column by the collapse.
  fx.sprites({
    name: 'grit', sprite: 'mote', at: gritAt, emit: gritEmit,
    count: Math.max(6, Math.round(dust * 0.3 * n)),
    life: [gritLifeMin, gritLifeMax],
    from: { shape: 'ring', r: 0.45 * H, at: [0, 0.7 * H] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.85 * H, 0], r: 0.65 * H }, dragZ: 0.8, flowZ: 0.14 },
    spread: 0.35, speed: [1.0 * spread * k, 3.0 * spread * k], gravity: 4.4, drag: 1.1,
    wobble: calm ? undefined : { amp: 0.03, freq: 2.4 },
    aspect: [1.3, 2.3],
    rot: 'velocity',
    size: [0.036 * dustSize * k, 0.085 * dustSize * k],
    sizeOver: keys([0, 0.3], [0.1, 1], [0.78, 0.86], [1, 0]),
    alphaOver: fade(0.06, 0.3),
    color: ['secondary', 'primary', 'accent'],
    glow: soft ? 0.38 : 0.08,
    each(p) {
      if (p.y < 0.04) {
        p.alpha = 0;
        p.size = 0;
      }
    },
  });

  // ---- 7. Contact marks on the floor: the spreading dust skirt and its forward ring.
  const skirtDur = Math.max(0.35, Math.min(settleWin, tail - 0.08));
  const skirtMax = (0.34 + 1.05 * spread) * k;
  fx.shape(dustSkirt, {
    name: 'dust', space: 'ground', at: Tc, dur: skirtDur, pos: [0, 0, 0.012],
    size: (u) => skirtMax * (0.28 + 0.72 * ease.outCubic(clamp01(u * 1.05))) * (1 - ease.in(clamp01((u - 0.7) / 0.3))),
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: keys([0, 0], [0.1, 0.82], [0.4, 0.92], [0.7, 0.5], [0.92, 0], [1, 0]),
    glow: soft ? 0.1 : 0.02,
    p: {
      ring: (u) => 0.26 + 0.6 * ease.outCubic(clamp01(u * 1.08)),
      band: (u) => 0.34 - 0.14 * u,
      ragged: 0.42,
      swirl: (u) => (calm ? 0.7 : 2.2) * u * DUR,
    },
  });
  // ---- 8. Sheets that come to rest lying on the floor as the dust settles.
  const restPhase = fx.rand.angle();
  const pageMax = sheetSize * 1.25 * k;
  for (let i = 0; i < 4; i += 1) {
    const ang = restPhase + i * (TAU / 4) + fx.rand.range(-0.42, 0.42);
    const reach = (0.62 + 0.85 * spread) * H * fx.rand.range(0.75, 1.15) * k;
    const px = Math.cos(ang) * reach;
    const py = Math.sin(ang) * reach * 0.8;
    const lieAt = Tc + tail * (0.26 + 0.13 * i);
    const lieDur = Math.max(0.3, Math.min(DUR - lieAt - 0.04, tail * (0.5 + 0.12 * linger)));
    const tiltPage = fx.rand.range(-0.8, 0.8);
    const pageScale = fx.rand.range(0.7, 1.15);
    fx.shape(loosePage, {
      name: 'sheets', space: 'ground', at: lieAt, dur: lieDur, pos: [px, py, 0.025],
      size: (u) => pageMax * pageScale * (0.5 + 0.5 * ease.outCubic(clamp01(u / 0.16))) * (1 - ease.in(clamp01((u - 0.65) / 0.35))),
      rot: ang * 0.6 + tiltPage,
      color: 'core', color2: 'accent', color3: 'secondary',
      alpha: flat ? keys([0, 0.6], [0.1, 1], [0.64, 1], [0.88, 0], [1, 0]) : keys([0, 0.35], [0.1, 1], [0.68, 0.95], [1, 0]),
      glow: soft ? 0.12 : 0.03,
      p: { curl: 0.06, tilt: 0.05, fold: 0.3 },
    });
  }

  // ---- 8. Sound and camera feel.
  fx.sound('wind', { at: 0, pitch: 1.05, volume: 0.42 });
  fx.sound('whoosh', { at: Tc, pitch: 0.78, volume: 0.52 });
  if (!calm) fx.feel({ at: Tc, shake: 0.1, zoom: 0.012 });
}

export default defineEffect({
  id: 'weather.paper-dust-tornado',
  title: 'Paper dust tornado',
  category: 'weather',
  use: 'Place on the floor where a whirling tornado of loose paper sheets and dust spins up, then buckles and rains its paper and dust onto the ground.',
  find: {
    en: ['paper and dust tornado collapses', 'paper tornado', 'paper whirlwind', 'dust devil with papers', 'sheets caught in a whirlwind', 'collapsing paper funnel', 'scrap tornado'],
    zh: ['纸屑尘卷风崩落', '纸片龙卷风', '纸张与尘土旋风', '纸旋崩散', '尘卷风带纸'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DUR,
  extent: 2.6,
  center: [0, 1.3],
  extentMax: 4.3,
  kind: 'vortex',
  objects: [],
  elemental: true,
  params: {
    height: { default: 1, min: 0.65, max: 1.45, about: 'Height and mouth of the funnel as a share of the ordinary column.' },
    sheets: { default: 84, min: 24, max: 140, about: 'Sheets and scraps whirling in the funnel and shaken loose when it collapses.' },
    sheetSize: { default: 0.26, min: 0.16, max: 0.4, about: 'Half-width of one paper sheet, in units.' },
    dust: { default: 360, min: 130, max: 640, about: 'Dust particles spinning in the funnel, settling below it and flung out as grit.' },
    dustSize: { default: 1, min: 0.65, max: 1.5, about: 'Size of dust puffs, fine dust motes and grit, as a share of the ordinary grain.' },
    collapse: { default: 0.46, min: 0.3, max: 0.62, about: 'Fraction of the play before the funnel buckles and starts falling.' },
    spread: { default: 1, min: 0.7, max: 1.5, about: 'How far the collapse throws paper, dust and grit outward from the column.' },
    linger: { default: 1, min: 0.6, max: 1.5, about: 'How long the fallen paper and settling dust linger before the play ends.' },
  },
  variants: {
    gale: {
      about: 'A fast, wide collapse that flings a heavy swarm of big sheets far across the floor.',
      colors: ['#9fd4ff', '#3569b8', '#eef9ff'],
      params: { spread: 1.45, sheets: 124, sheetSize: 0.32, collapse: 0.36, height: 1.3, linger: 1.25 },
    },
    confetti: {
      about: 'A bright blizzard of tiny multicoloured scraps that rains down as the funnel folds.',
      colors: ['#ff5fa2', '#7a35d6', '#fff36b', '#ffffff'],
      params: { sheetSize: 0.18, sheets: 140, dust: 190, collapse: 0.42, linger: 0.75 },
    },
    dustDevil: {
      about: 'A dry tan dust devil with sparse paper: dense coarse dust and a tall thin column.',
      colors: ['#ddb078', '#8a5a34', '#ffe6b8'],
      params: { sheets: 24, dust: 620, dustSize: 1.4, height: 1.42, collapse: 0.56, linger: 1.3 },
    },
    slow: {
      about: 'A slow-motion collapse: the funnel lingers, then folds and settles at a relaxed pace.',
      speed: 0.58,
      params: { linger: 1.35, spread: 1.15 },
    },
  },
  build(fx) {
    tornado(fx, false);
  },
  reduced(fx) {
    tornado(fx, true);
  },
});
