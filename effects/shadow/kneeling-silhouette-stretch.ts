import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { kneelingFigure, kneelingShadow, lampHalo, pavingSlabs } from '../../shapes/kneeling-silhouette-stretch.ts';

type Key = 'extension' | 'shadowLength' | 'lampHeight' | 'lampSize' | 'softness' | 'width' | 'slabs' | 'motes' | 'tempo' | 'figureScale';

const DURATION = 2.8;
/** Fraction of the shadow quad that holds the pose, leaving clear margins inside the quad border. */
const SHADOW_FILL = 0.72;
/** Where the kneeling figure stands on the paving (world right, and depth toward the viewer). */
const FIG_X = -0.9;
const FIG_DEPTH = 0.18;
/** Ground x where the cast shadow starts at the figure's knee line. */
const SHADOW_ANCHOR = -1.0;
/** The paved patch: centre (right, away), half-size (right, away). */
const PAV_X = 0.35;
const PAV_AWAY = 0.1;
const PAV_W = 2.45;
const PAV_H = 1.32;
/** The low lamp behind the figure: world right, depth away from the viewer, and quad half-size at size 1. */
const LAMP_X = -1.35;
const LAMP_DEPTH = -0.45;
const LAMP_AWAY = 0.45;
const LAMP_HALF = 1.75;
/** World half-height of the kneeling figure's quad at scale 1. */
const FIG_HALF = 1.25;

function perform(fx: Fx<Key>, calm: boolean): void {
  const { extension, shadowLength, lampHeight, lampSize, softness, width, slabs, motes, tempo, figureScale } =
    fx.p as Record<Key, number>;
  const k = Math.sqrt(fx.intensity);
  const seedGrain = fx.rand.range(0, 8);
  const seedSkew = fx.rand.range(-0.024, 0.024);
  const seedTurn = fx.rand.range(0.2, TAU);
  const bodyRole = (part: string): Role => (fx.recoloured(part) ? 'secondary' : 'dark');

  // Pose timing: the lamp settles low and the kneeling figure leans out, so the cast shadow stretches.
  const reachDur = Math.max(0.28, 0.62 / tempo);
  const stretch = (u: number): number =>
    calm ? 0.84 + 0.06 * ease.smooth(clamp01(u / 0.5)) : ease.smooth(clamp01((u - 0.10) / reachDur));
  const reachAt = (u: number): number => extension * (calm ? 0.80 : 0.18 + 0.82 * stretch(u));
  const lenAt = (u: number): number => shadowLength * k * figureScale * (calm ? 0.88 : 0.44 + 0.56 * stretch(u));
  const lampXAt = (u: number): number => (LAMP_X + 0.10 * stretch(u)) * k;
  const lampYAt = (u: number): number => (lampHeight - 0.24 * stretch(u)) * k;
  const paveScale = (u: number): number => ease.outCubic(clamp01(u / 0.18)) * ease.smooth(clamp01((0.98 - u) / 0.20));
  const lampScale = (u: number): number => ease.outCubic(clamp01(u / 0.16)) * (1 - ease.smooth(clamp01((u - 0.80) / 0.16)));
  const lampAlpha = (u: number): number => clamp01((lampScale(u) - 0.16) / 0.84);
  const leaveShadow = (u: number): number => ease.smooth(clamp01((u - 0.80) / 0.15));
  const leaveFigure = (u: number): number => ease.smooth(clamp01((u - 0.81) / 0.15));
  /** Collapse the last of every quad to nothing so the drawing ends without a ghost in any theme. */
  const endShrink = (u: number): number => 1 - ease.smooth(clamp01((u - 0.94) / 0.045));
  const shadowRot = (u: number): number => seedSkew * (0.4 + 0.6 * stretch(u));
  // World unit of the kneeling figure's pose box; its quad adds floor and side margins around the pose.
  const B = FIG_HALF * figureScale * k;

  // 1. The flagstone paving under the lamp, opening with the light and closing as it dies.
  fx.shape(pavingSlabs, {
    name: 'paving',
    dur: DURATION,
    space: 'ground',
    pos: [PAV_X * k, PAV_AWAY * k, 0],
    size: [(u) => PAV_W * k * paveScale(u), (u) => PAV_H * k * paveScale(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0,
    p: {
      lx: (u) => (LAMP_X + 0.10 * stretch(u) - PAV_X) / PAV_W,
      ly: (LAMP_AWAY - PAV_AWAY) / PAV_H,
      reach: (u) => 4.0 * k * paveScale(u),
      rows: Math.max(1, Math.round(slabs)),
      joint: (u) => Math.max(0.008, 0.068 * k * paveScale(u)),
      grain: seedGrain,
    },
  });

  // 2. The low lamp glow behind the figure, sinking a little as the light lowers.
  fx.shape(lampHalo, {
    name: 'lamp',
    dur: DURATION,
    pos: (u): [number, number, number] => [lampXAt(u) + 0.02 * k, lampYAt(u), LAMP_DEPTH * k],
    facing: 'camera',
    size: (u) => LAMP_HALF * lampSize * k * lampScale(u),
    alpha: lampAlpha,
    color: 'secondary', color2: 'primary', color3: 'core',
    glow: 0.55,
    p: { radius: 0.52, rays: 11, rayLen: 0.72, turn: (u) => seedTurn + 0.16 * u, open: 1 },
  });

  // 3. The long kneeling profile laid flat across the paving as a cast shadow.
  fx.shape(kneelingShadow, {
    name: 'shadow',
    dur: DURATION,
    space: 'ground',
    pos: (u): [number, number, number] => {
      const half = 0.5 * lenAt(u) * endShrink(u);
      const ang = shadowRot(u);
      return [SHADOW_ANCHOR * k + half * Math.cos(ang), half * Math.sin(ang), 0.018];
    },
    rot: shadowRot,
    size: [(u) => (lenAt(u) / (2 * SHADOW_FILL)) * endShrink(u), (u) => 1.06 * width * k * figureScale],
    color: bodyRole('shadow'), color2: 'accent', color3: 'secondary',
    glow: 0,
    p: {
      reach: reachAt,
      width,
      fig: figureScale,
      soft: softness,
      fan: 0.55,
      vanish: leaveShadow,
    },
  });

  // 4. The kneeling figure itself, standing upright in front of the lamp.
  fx.shape(kneelingFigure, {
    name: 'figure',
    dur: DURATION,
    pos: (u): [number, number, number] => [FIG_X * k, 0.8 * B * endShrink(u), FIG_DEPTH * k],
    facing: 'upright',
    size: [(u) => 1.0752 * B * endShrink(u), (u) => 0.96 * B * endShrink(u)],
    color: bodyRole('figure'), color2: 'primary', color3: 'core',
    glow: 0.10,
    p: {
      reach: reachAt,
      vanish: leaveFigure,
      rim: 1,
      lampX: -0.90,
      lampY: 0.42,
    },
  });

  // 5. Dust motes drifting through the lamplight, under the game's gravity and wind.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    at: 0.08,
    dur: DURATION,
    emit: 1.10,
    count: Math.max(1, Math.round(motes * fx.intensity)),
    life: [0.65, 1.15],
    from: { shape: 'disc', r: 0.95 * k, at: [LAMP_X * 0.95 * k, 1.3 * k] },
    flight: { from3d: { shape: 'sphere', at: [LAMP_X * 0.95 * k, 1.28 * k, -0.1 * k], r: 0.9 * k }, tilt: 0.25, dragZ: 0.8, flowZ: 0.06 * k },
    speed: [0.03, 0.17],
    gravity: -0.07,
    drag: 0.9,
    wobble: { amp: 0.05, freq: 0.85 },
    size: [0.045 * k, 0.10 * k],
    sizeOver: (u) => 1 - 0.35 * u,
    alphaOver: (u) => (u < 0.18 ? u / 0.18 : u > 0.56 ? (1 - u) / 0.44 : 1),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
  });

  // Sounds: a soft swell as the light lowers and a shimmer as the shadow reaches its full stretch.
  fx.sound('whoosh', { at: DURATION * 0.14, pitch: 0.66, volume: 0.28 });
  fx.sound('shimmer', { at: DURATION * (0.12 + reachDur * 0.72), pitch: 0.84, volume: 0.20 });
}

export default defineEffect({
  id: 'shadow.kneeling-silhouette-stretch',
  title: 'Kneeling silhouette on paving',
  category: 'shadow',
  use: 'Play in a paved courtyard or lane as a low lamp stretches a kneeling figure’s long profile shadow across the flagstones.',
  find: {
    en: [
      'kneeling silhouette stretches across paving',
      'kneeling figure cast shadow across flagstones',
      'long shadow of a kneeling person on paving',
      'profile shadow stretching across courtyard stones',
      'low lamp stretches a kneeling shadow',
    ],
    zh: ['跪姿剪影横跨石板', '跪着的人影拉长投在石板路上', '石砖庭院里的长跪影', '低灯拉长跪姿影子', '地面铺石上的跪姿剪影'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 3.25,
  extentMax: 3.7,
  center: [0.1, 0.87],
  kind: 'shadow',
  objects: ['figure', 'paving'],
  params: {
    extension: { default: 1, min: 0.35, max: 1.2, about: 'How far the kneeling figure leans forward and reaches out, as a share of the full pose.' },
    shadowLength: { default: 2.9, min: 2.0, max: 3.4, about: 'Length of the cast shadow stretching across the paving, relative to the figure.' },
    lampHeight: { default: 1.35, min: 1.0, max: 1.55, about: 'Height of the low light behind the figure, in units.' },
    lampSize: { default: 1, min: 0.75, max: 1.25, about: 'Radius of the lamp glow behind the figure.' },
    softness: { default: 0.5, min: 0.15, max: 0.85, about: 'Softness of the shadow edge and its bright fringe.' },
    width: { default: 1, min: 0.7, max: 1.35, about: 'Width of the cast shadow across the paving.' },
    slabs: { default: 5, min: 3, max: 8, about: 'Number of paving courses across the courtyard, rounded to a whole number.' },
    motes: { default: 26, min: 8, max: 44, about: 'Dust motes drifting through the lamplight.' },
    tempo: { default: 1, min: 0.7, max: 1.4, about: 'Speed at which the light lowers and the shadow stretches.' },
    figureScale: { default: 1, min: 0.82, max: 1.18, about: 'Height of the kneeling figure, as a share of its full size.' },
  },
  variants: {
    eveningLamp: {
      about: 'A warm low lamp drags a soft amber shadow far across pale flagstones.',
      colors: ['#ffd27a', '#ff8a3c', '#8a3a52'],
      params: { shadowLength: 3.3, lampHeight: 1.1, softness: 0.78, tempo: 0.82, motes: 18, slabs: 4 },
    },
    moonlit: {
      about: 'Cold moonlight from a small high disc casts a short, sharp blue silhouette with few motes.',
      colors: ['#cfe4ff', '#4f7fe0', '#1d2f66'],
      params: { lampHeight: 1.5, lampSize: 0.78, shadowLength: 2.35, softness: 0.26, width: 0.85, motes: 10, tempo: 0.92, extension: 0.9 },
    },
    torchPass: {
      about: 'A quick bright torch sweeps a broad hard-edged shadow over worn flags.',
      colors: ['#ffcf66', '#ff6a2a', '#7c2432'],
      params: { lampSize: 1.22, shadowLength: 3.35, softness: 0.18, slabs: 7, tempo: 1.34, extension: 1.15, figureScale: 1.12, width: 1.22, motes: 30 },
      speed: 1.18,
    },
  },
  build(fx) { perform(fx, false); },
  reduced(fx) { perform(fx, true); },
});
