import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lampLantern, lampSpill, listenerBust } from '../../shapes/listener-lamplight.ts';

type Param =
  | 'count'
  | 'rowWidth'
  | 'figureSize'
  | 'lampSize'
  | 'haloSize'
  | 'hold'
  | 'flicker'
  | 'stagger'
  | 'motes'
  | 'rays';

/** Seated row baseline, lamp height and light-box centre, in effect units. */
const BASE_Y = -1.25;
const LAMP_Y = 0.95;
const SPILL_Y = 0.1;
/** Fraction of the play at which the lamp has fully gone dark. */
const DIM_END = 0.9;

/** Shared builder for the full and reduced-motion plays. */
function dim(fx: Fx<Param>, calm: boolean): void {
  const { count, rowWidth, figureSize, lampSize, haloSize, hold, flicker, stagger, motes, rays } =
    fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const dur = fx.duration;
  const seed = fx.rand.next();
  const phase0 = fx.rand.angle();
  const listeners = Math.max(2, Math.round(count));
  const rowHalf = (rowWidth * k) / 2;
  const s0 = hold;
  const span = DIM_END - s0;

  // The lamp's brightness: a steady hold, then a smooth dim with a small sputter while it dies.
  const base = (u: number) => 1 - ease.smooth(clamp01((u - s0) / span));
  const sputter = (u: number): number => {
    if (calm || flicker <= 0) return 1;
    const t = clamp01((u - s0) / span);
    const env = Math.sin(Math.PI * t);
    const wave = 0.6 * Math.sin(u * TAU * 3 + phase0) + 0.4 * Math.sin(u * TAU * 5 + phase0 * 1.7);
    return 1 - flicker * 0.2 * env * env * (0.5 + 0.5 * wave);
  };
  const power = (u: number): number => clamp01(base(u) * sputter(u));

  // 1. The lamplight spill behind the row: pool, halo and fan of rays.
  const spillHalf = haloSize * k;
  const lampY = (LAMP_Y - SPILL_Y) / spillHalf;
  const poolY = (BASE_Y + figureSize * k - SPILL_Y) / spillHalf;
  fx.shape(lampSpill, {
    name: 'light',
    dur,
    pos: [0, SPILL_Y],
    size: spillHalf,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: (u) => 1 - ease.smooth(clamp01((u - 0.84) / 0.1)),
    glow: flat ? 0 : 0.65,
    p: {
      power,
      lampY,
      haloR: Math.min(0.58, Math.max(0.2, 1 - lampY - 0.18)),
      poolY,
      poolW: Math.min(0.82, (rowHalf + 0.82 * figureSize * k + 0.3) / spillHalf),
      poolH: Math.min(poolY + 0.78, (figureSize * k * 1.35 + 0.5) / spillHalf),
      seed,
      phase: (u) => (calm ? seed : seed + 0.8 * u),
      rays,
    },
  });

  // 2. The hanging lantern itself: a small prop that goes dark with its light.
  const lampHalf = lampSize * k;
  fx.shape(lampLantern, {
    name: 'lamp',
    dur,
    pos: [0, LAMP_Y],
    size: [lampHalf * 0.66, lampHalf],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: (u) => 1 - ease.smooth(clamp01((u - 0.8) / 0.15)),
    glow: 0,
    p: { power },
  });

  // 3. The listeners: a row of dark busts that vanish as the light leaves them.
  for (let i = 0; i < listeners; i += 1) {
    const t = listeners > 1 ? (i / (listeners - 1)) * 2 - 1 : 0;
    const edge = Math.abs(t);
    const jitterX = fx.rand.range(-0.06, 0.06) * (rowWidth / listeners);
    const x = t * rowHalf + jitterX;
    const sizeVar = fx.rand.range(0.86, 1.14) * (1 + 0.06 * (1 - edge));
    const h = figureSize * k * sizeVar;
    const lean = Math.max(-1, Math.min(1, fx.rand.range(-0.55, 0.55) - t * 0.4));
    const wear = (i + fx.rand.int(3)) % 3;
    const wearP = wear === 0 ? 0.08 : wear === 1 ? 0.5 : 0.96;
    const build = fx.rand.range(0.88, 1.12);
    const cy = BASE_Y + fx.rand.range(-0.03, 0.03) + h;
    const start = s0 + stagger * span * 0.3 * (1 - edge);
    const vdur = span * 0.62;
    const vanish = (u: number): number => ease.smooth(clamp01((u - start) / vdur));
    // Dark silhouette normally; a recoloured play (or part) wakes the roles up so the colour shows.
    const tone = fx.recoloured('listeners', true) ? 0.92 : (fx.recoloured('listeners') ? 0.3 : 0.055) + 0.02 * (i % 2);
    fx.shape(listenerBust, {
      name: 'listeners',
      dur,
      pos: (u) => {
        const v = vanish(u);
        const drift = calm ? 0.3 : 1;
        if (flat) return [x, cy - h * v];
        return [x + Math.sign(t) * 0.035 * v * drift, cy - 0.14 * v * drift];
      },
      size: [
        (u) => {
          const v = vanish(u);
          return h * 0.78 * (flat ? 1 - v : 1 - 0.06 * v);
        },
        (u) => {
          const v = vanish(u);
          return h * (flat ? 1 - v : 1 - 0.06 * v);
        },
      ],
      rot: lean * 0.06,
      alpha: flat ? 1 : (u) => 1 - vanish(u),
      color: 'secondary',
      color2: 'primary',
      color3: 'core',
      glow: 0,
      p: { wear: wearP, lean, build, tone, rim: 0.85 * (0.7 + 0.5 * sizeVar), power },
    });
  }

  // 4. Dust motes drifting through the cone of light while it still burns.
  const moteCount = Math.round(motes * fx.intensity * (calm ? 0.55 : 1));
  if (moteCount > 0) {
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      count: moteCount,
      emit: Math.max(0.2, dur * s0 * 0.85),
      from: { shape: 'box', w: rowWidth * 0.75 * k, h: 1.2 * k, at: [0, -0.15] },
      life: [0.7, 1.35],
      speed: [0.05, 0.2],
      gravity: 0.22,
      drag: 0.6,
      size: [0.032 * k, 0.068 * k],
      sizeOver: (u) => 0.75 + 0.25 * Math.sin(Math.PI * u),
      color: ['core', 'primary', 'secondary'],
      alphaOver: (u) => Math.min(clamp01(u / 0.12), 1 - clamp01((u - 0.68) / 0.3)),
      glow: 0.85,
    });
  }

  fx.sound('whoosh', { at: dur * s0 * 0.9, pitch: 0.62, volume: 0.22 });
}

export default defineEffect({
  id: 'shadow.listener-silhouettes-fade',
  title: 'Listener silhouettes fade with lamplight',
  category: 'shadow',
  use: 'Place at the centre of a lamplit row when the lamp dims and a gathered audience of listeners should vanish with its light.',
  find: {
    en: [
      'listener silhouettes vanish with lamplight',
      'audience silhouettes fade as the lamp dims',
      'group of listeners disappearing into dying lamp light',
      'lamplit listeners vanish in the dark',
      'heads and shoulders silhouetted against a dimming lamp',
    ],
    zh: ['灯光变暗时听众剪影消失', '听众剪影随灯光消逝', '油灯熄灭人群隐没', '渐暗灯光下一排人形剪影淡出'],
  },
  events: ['checkpoint', 'scene.change'],
  timing: 'once',
  duration: 3,
  extent: 2.5,
  extentMax: 2.85,
  kind: 'shadow',
  objects: ['lamp', 'listeners'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of listeners in the row.' },
    rowWidth: { default: 2.5, min: 1.7, max: 2.9, about: 'Width of the row of listeners in units.' },
    figureSize: { default: 0.62, min: 0.45, max: 0.72, about: 'Half-height of a typical listener bust in units.' },
    lampSize: { default: 0.62, min: 0.45, max: 0.78, about: 'Half-height of the hanging lantern in units.' },
    haloSize: { default: 2.35, min: 1.8, max: 2.7, about: 'Half-width of the lamplight spill behind the row.' },
    hold: { default: 0.24, min: 0.08, max: 0.5, about: 'Share of the play the lamp holds bright before dimming.' },
    flicker: { default: 0.55, min: 0, max: 1, about: 'How much the lamp sputters while it dims, 0 for a steady fade.' },
    stagger: { default: 0.55, min: 0, max: 1, about: 'How late the inner listeners linger behind the outer ones, 0 for all together.' },
    motes: { default: 9, min: 2, max: 20, about: 'Number of dust motes drifting in the lamplight.' },
    rays: { default: 6, min: 3, max: 9, about: 'Number of shafts in the fan of lamplight.' },
  },
  variants: {
    lastEmber: {
      about: 'A small amber lamp lingers over three listeners before its last ember fades.',
      colors: ['#ffb04a', '#a8451f', '#ffe9b0'],
      speed: 0.85,
      params: { count: 3, rowWidth: 1.95, figureSize: 0.7, lampSize: 0.5, haloSize: 1.9, hold: 0.36, flicker: 0.85, stagger: 0.7, motes: 6, rays: 5 },
    },
    moonlit: {
      about: 'A steady cold blue lamp dims evenly over a quiet row of four listeners.',
      colors: ['#8fd4ff', '#2b3f7a', '#eefaff'],
      params: { count: 4, rowWidth: 2.4, figureSize: 0.62, lampSize: 0.62, haloSize: 2.3, hold: 0.18, flicker: 0.05, stagger: 0.9, motes: 10, rays: 7 },
    },
    crowd: {
      about: 'Seven listeners crowd close as a broad lamp swings dark faster.',
      colors: ['#ff7a3a', '#6e2b3c', '#ffe0a1'],
      speed: 1.2,
      params: { count: 7, rowWidth: 2.85, figureSize: 0.56, lampSize: 0.68, haloSize: 2.55, hold: 0.14, flicker: 0.55, stagger: 0.35, motes: 12, rays: 8 },
    },
    snuffed: {
      about: 'A bright lamp flares and is snuffed out in one quick breath.',
      speed: 1.45,
      params: { count: 5, rowWidth: 2.5, figureSize: 0.62, lampSize: 0.62, haloSize: 2.15, hold: 0.08, flicker: 0.2, stagger: 0.2, motes: 9, rays: 6 },
    },
  },
  build(fx) {
    dim(fx, false);
  },
  reduced(fx) {
    dim(fx, true);
  },
});
