import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { floorBands } from '../../shapes/descending-bands.ts';

type Controls = 'bands' | 'width' | 'slant' | 'drop' | 'fallTime' | 'span' | 'motes' | 'pool';

const DURATION = 2.4;
const TAIL = 0.25;

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / Math.max(1e-6, b - a));
  return t * t * (3 - 2 * t);
};

/** Shared builder: parallel slanted bands of stage light step down the wall in turn, their spill lighting the floor. */
function compose(fx: Fx<Controls>, calm: boolean): void {
  const { bands, width, slant, drop, fallTime, span, motes, pool } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const n = calm
    ? Math.max(2, Math.min(3, Math.round(bands * 0.6)))
    : Math.max(2, Math.min(10, Math.round(bands * fx.intensity)));
  const fall = calm ? Math.min(fallTime * 1.85, DURATION - 0.45) : fallTime;
  const stagger = Math.max(0.04, (DURATION - TAIL - fall) / Math.max(1, n - 1));
  const slantNow = calm ? slant * 0.85 : slant;

  const fadeOut = (t: number): number => 1 - smoothstep(DURATION - 0.34, DURATION - 0.04, t);
  const arrive = (u: number): number => {
    const t = u * DURATION;
    let s = 0;
    for (let i = 0; i < n; i += 1) {
      const ti = i * stagger + fall * 0.86;
      s += smoothstep(ti - 0.18, ti + 0.1, t) * (1 - smoothstep(ti + 0.16, ti + 0.62, t));
    }
    return clamp01(1 - Math.exp(-1.15 * s)) * fadeOut(t);
  };

  // 1. Floor spill: slanted bars of light lying on the ground in front of the wall, waking in turn as the bands land.
  fx.shape(floorBands, {
    name: 'floorSpill',
    space: 'ground',
    pos: [0, -0.06],
    size: [pool * span * 0.62, 0.85 + 0.3 * pool],
    color: 'accent', color2: 'primary', color3: 'core',
    glow: 0.75,
    p: {
      count: Math.min(n, 4),
      thickness: Math.min(0.85, 0.42 + width * 0.35),
      slant: 0.14 + slantNow * 0.07,
    },
    alpha: arrive,
  });

  // 2. Bands: each a slanted shaft of stage light in space, staggered in time so they descend the wall one after another.
  const depthSpan = 0.5;
  for (let i = 0; i < n; i += 1) {
    const jx = (fx.rand.next() - 0.5) * 0.14;
    const js = (fx.rand.next() - 0.5) * 0.10;
    const jz = (fx.rand.next() - 0.5) * 0.14;
    const sl = Math.max(0.05, slantNow + js);
    const zBase = ((i + 0.5) / n - 0.5) * 1.0 + jz;
    const top = drop + sl / 2 - 0.12;
    const bottom = sl / 2 + 0.04;
    fx.ribbon({
      name: 'bands',
      at: i * stagger,
      dur: fall,
      path: (s, u) => {
        const e = ease.inOut(u);
        const yc = top + (bottom - top) * e;
        return [jx + (s - 0.5) * span, yc + sl * (0.5 - s), zBase + (s - 0.5) * depthSpan];
      },
      width: (u) => width * smoothstep(0, 0.15, u) * (1 - smoothstep(0.78, 1, u)),
      taper: (s) => 0.86 + 0.14 * Math.sin(Math.PI * clamp01(s)),
      color: ['secondary', 'primary', 'core'],
      glow: 0.85,
      segments: 10,
    });
  }

  // 3. Dust motes drifting down through the shafts, lit where the stage light catches them.
  fx.field({
    name: 'motes', sprite: 'mote',
    count: Math.max(1, Math.round(motes * fx.intensity)),
    emit: 1.3,
    life: [0.45, 0.75],
    from3d: { shape: 'box', w: span * 0.92, h: drop * 0.78, d: 1.1, at: [0, drop * 0.5 + 0.16, 0.04] },
    dir: -Math.PI / 2 + 0.5, spread: 1.1,
    speed: calm ? [0.02, 0.08] : [0.04, 0.26],
    gravity: 0.5,
    drag: 0.5,
    size: [0.032 * k, 0.072 * k],
    sizeOver: keys([0, 0.35], [0.2, 1], [0.75, 0.8], [1, 0]),
    alpha: soft ? 0.9 : 1,
    alphaOver: keys([0, 0], [0.18, 1], [0.78, 0.85], [1, 0]),
    flow: { strength: 0.13, scale: 0.6, scroll: 0.8, z: 0.09 },
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
  });

  // 4. The stage light itself: a soft wash over the wall and floor that brightens as the bands pass.
  fx.light({
    name: 'bands', color: 'primary', pos: [0, drop * 0.5, 0.18], radius: 3.5,
    intensity: (u) => Math.sin(Math.PI * clamp01(u)) ** 0.8 * 1.15,
  });

  fx.sound('sweep', { volume: 0.5, pitch: 0.9 });
}

export default defineEffect({
  id: 'light.descending-bands',
  title: 'Descending bands of stage light',
  category: 'light',
  use: 'Place against a tall wall or ice cliff face when parallel bands of stage light should step downward across it and spill onto the floor below.',
  find: {
    en: ['descending bands of stage light', 'stage light bands stepping down a wall', 'slanted light bands sweeping down an ice cliff', 'stage lighting slats descending', 'bands of light moving downward'],
    zh: ['舞台灯光光带下降', '斜射光带沿墙落下', '光束带从上到下扫过', '冰崖上的光带', '舞台光带阶梯下降'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 1.85,
  extentMax: 2.6,
  center: [0, 1.08],
  kind: 'lightcast',
  objects: [],
  elemental: true,
  params: {
    bands: { default: 5, min: 3, max: 6, about: 'Number of parallel slanted bands of stage light.' },
    width: { default: 0.44, min: 0.28, max: 0.64, about: 'Thickness of each band in units.' },
    slant: { default: 0.62, min: 0.2, max: 1.0, about: 'How far each band tilts down to the right across its length.' },
    drop: { default: 2.15, min: 1.7, max: 2.5, about: 'Height of the wall or cliff each band descends.' },
    fallTime: { default: 1.1, min: 0.7, max: 1.5, about: 'Seconds each band takes to descend from top to floor.' },
    span: { default: 2.7, min: 2.2, max: 3.1, about: 'How wide each band stretches across the wall.' },
    motes: { default: 24, min: 10, max: 40, about: 'Dust motes caught drifting in the light.' },
    pool: { default: 0.82, min: 0.5, max: 1.1, about: 'Reach of the pool of light spilled across the floor.' },
  },
  variants: {
    icyDawn: {
      about: 'Pale blue dawn bands fall slow and wide over the wall with plenty of lit dust in the air.',
      colors: ['#cfeaff', '#4f88c8', '#8fe0ff', '#ffffff'],
      params: { bands: 4, width: 0.5, slant: 0.45, drop: 2.2, fallTime: 1.3, motes: 34, pool: 0.95 },
      speed: 0.85,
    },
    amberSlats: {
      about: 'Narrow warm amber slats drop quickly in a dense striped curtain with little dust.',
      colors: ['#ffcc66', '#a45a1c', '#ffe6a0', '#fff8e0'],
      params: { bands: 6, width: 0.32, slant: 0.85, fallTime: 0.82, motes: 14, pool: 1.0 },
      speed: 1.15,
    },
    curtainDrop: {
      about: 'Three thick crimson bands drop slowly down a tall stage wall and pool close on the floor.',
      colors: ['#ff5a86', '#7a102f', '#ffb0c0', '#fff0f2'],
      params: { bands: 3, width: 0.6, slant: 0.28, drop: 2.45, fallTime: 1.45, motes: 30, pool: 0.62 },
      speed: 0.9,
    },
    moonShafts: {
      about: 'A few silver-blue shafts slide down a moonlit wall without stirring up any dust.',
      colors: ['#b8c8ff', '#3c4a8c', '#7ad8ff', '#f4f8ff'],
      params: { bands: 3, width: 0.32, slant: 0.55, fallTime: 1.0, motes: 10, pool: 0.55 },
      parts: { motes: { off: true } },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
