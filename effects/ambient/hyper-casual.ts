import { clamp01, defineEffect, ease, fade, fall, TAU } from '../../core/index.ts';
import type { Role, Vec3 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

/** One lane swap: the road splits, the lanes not in use fold away into hills, then flatten and join up. 3 s is a whole number of frames in the stepped themes. */
const PERIOD = 3;
const RELEASE = 0.6;
// The road runs from behind the runner (at 0,0) to ahead of it, in units, at a reach of 1.
const BACK = -1.9;
const AHEAD = 2.3;
// Lane colours in turn from the first lane: the main colour, then the others a recolour or a list reaches.
const LANES: readonly Role[] = ['primary', 'secondary', 'accent', 'core', 'primary'];

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'ambient.hyper-casual',
  title: 'Ribbon road fork',
  category: 'ambient',
  use: 'A runner on a lane track: the road splits into coloured ribbons, unused lanes fold into hills and flatten back; steer it live with handle.set("steer", -1 to 1).',
  find: {
    en: ['lane swap', 'ribbon road', 'endless runner', 'hyper casual', 'lanes', 'road fork', 'track', 'runner', 'lane change', 'mobile game'],
    zh: ['跑酷', '车道', '分岔路', '超休闲', '换道', '丝带路', '无尽跑酷'],
  },
  kind: 'strips', objects: ['lanes'],
  events: ['buff.speed', 'slide'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.3,
  extent: 2.8,
  // Five wide lanes at their widest spacing, folded out to the side.
  extentMax: 6.4,
  center: [0, 0.2],
  params: {
    laneCount: { default: 3, min: 2, max: 5, about: 'Ribbons the road splits into. Rounded to a whole number.' },
    forkSpeed: { default: 1, min: 0.6, max: 2, about: 'How quickly the road splits, folds and joins again: 2 is a snap, 0.6 a slow unfolding.' },
    ribbonWidth: { default: 1, min: 0.5, max: 1.25, about: 'Width of each ribbon, as a share of the usual 0.42 units.' },
    laneGap: { default: 1, min: 0.6, max: 1.1, about: 'How far apart the lanes spread when the road splits.' },
    roll: { default: 1, min: 0, max: 1.3, about: 'How far the lanes not in use fold away and how big their rolling hills are; 0 keeps them flat.' },
    reach: { default: 1, min: 0.6, max: 1.4, about: 'Length of the road, as a share of the usual 4.2 units, behind the runner and ahead.' },
    streaks: { default: 12, min: 0, max: 30, about: 'Speed streaks rushing down the road each second; 0 for none.' },
  },
  variants: {
    sunset: {
      about: 'A warm sunset road in orange, pink and gold, with a long slow unfolding.',
      colors: ['#ff8a3c', '#ff3c78', '#ffd166', '#fff1d0'], params: { forkSpeed: 0.7, roll: 1.3 },
    },
    candy: {
      about: 'A wide, bubbly five-lane road in candy colours with big soft hills.',
      colors: ['#ff6bd6', '#6bd6ff', '#b8ff6b', '#fff6c8'], params: { laneCount: 5, ribbonWidth: 1.15, roll: 1.3, laneGap: 0.8 },
    },
    twin: {
      about: 'A plain two-lane fork, quick and tidy, with no speed streaks.',
      params: { laneCount: 2, forkSpeed: 1.6, roll: 0.5 }, parts: { streaks: { off: true } },
    },
    ice: {
      about: 'A cool glassy blue track with thin ribbons and fast streaks.',
      colors: ['#7fe7ff', '#2f6bff', '#b8f0ff', '#effcff'], params: { ribbonWidth: 0.6, streaks: 26 },
    },
    bare: {
      about: 'Only the ribbons: no streaks, no haze and no bright lane line.',
      parts: { streaks: { off: true }, haze: { off: true }, sheen: { off: true } },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const { laneCount, forkSpeed: fork, roll, reach, ribbonWidth, laneGap, streaks } = fx.p as Record<
      'laneCount' | 'forkSpeed' | 'roll' | 'reach' | 'ribbonWidth' | 'laneGap' | 'streaks', number>;
    const lanes = Math.round(laneCount);
    const laneW = 0.42 * ribbonWidth;
    const gap = (laneW + 0.32) * laneGap;
    const crest = fx.rand.range(-0.35, 0.35);
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;

    // The runner's lane lies under it at x = 0; the game steers it live, -1 the left-most lane to 1 the right-most.
    // Between two lanes (the game is moving it) the road slides across, and the lanes' fold follows how far each is
    // from the runner's.
    const active = (): number => clamp01((fx.input('steer', -1) + 1) / 2) * (lanes - 1);
    // Phases of the loop, in shares of the period. The split and the join take as long as the fork speed gives them.
    const split = (u: number): number => smooth((u - 0.06) / (0.18 / fork));
    const join = (u: number): number => 1 - smooth((u - 0.68) / (0.2 / fork));
    const spread = (u: number): number => split(u) * join(u);
    const fold = (u: number): number => smooth((u - 0.16) / (0.2 / fork)) * (1 - smooth((u - 0.56) / (0.16 / fork))) * roll;

    const lanePath = (i: number) => (s: number, u: number): Vec3 => {
      const act = active();
      const away = clamp01(Math.abs(i - act));
      const side = i < act ? -1 : 1;
      const persp = 1 - 0.28 * s;
      const x = (i - act) * gap * spread(u) * persp
        + side * away * fold(u) * (0.8 * s + 0.28 * Math.sin(TAU * (2 * s - 2 * u)));
      const hill = Math.sin(Math.PI * s) * (0.41 + 0.22 * Math.sin(TAU * (2 * s - 2 * u) + crest + i));
      return [x, (BACK + (AHEAD - BACK) * s) * reach, 0.035 * laneW + away * fold(u) * hill * reach];
    };
    const taper = (s: number): number => (0.3 + 0.7 * smooth(s / 0.15)) * (1 - 0.75 * smooth((s - 0.5) / 0.5));
    // A lane under a hill is a little fatter.
    const laneWidth = (i: number) => (u: number): number => {
      const away = clamp01(Math.abs(i - active()));
      return laneW * (1 + 0.4 * away * Math.min(1, fold(u)));
    };

    // ---- the haze under the road

    if (soft) {
      fx.shape(glow, {
        name: 'haze', space: 'ground', pos: [(lanes - 1) * gap * 0.3, 0.2 * reach], size: [(lanes * gap + 0.8), 2.4 * reach], color: 'accent', color2: 'secondary', glow: 1,
        alpha: (u) => 0.1 + 0.18 * spread(u), p: { power: 1.6 }, close: { alpha: fall(0) },
      });
    }

    // ---- the ribbons: the first lane is drawn last, so where they lie together the road is its colour

    for (let k = lanes - 1; k >= 0; k -= 1) {
      const role = LANES[k] ?? 'primary';
      fx.ribbon({
        name: 'lanes', space: 'ground', segments: 44, path: lanePath(k), head: 1, tail: 0, width: laneWidth(k), taper,
        color: [role, role, 'core'], alpha: 1, glow: 0.45, close: { size: fall(0), alpha: fall(0) },
      });
    }

    // A bright line along the runner's own lane, ahead of it.
    fx.ribbon({
      name: 'sheen', space: 'ground', segments: 24, path: (s) => [0, (0.3 + (AHEAD - 0.3) * s) * reach, 0.055 * laneW], head: 1, tail: 0.1,
      width: (u) => (0.05 + 0.03 * Math.sin(TAU * 2 * u)) * Math.sqrt(chunk) * ribbonWidth, taper: (s) => 1 - 0.8 * s,
      color: 'core', alpha: 0.9, glow: 0.8, close: { size: fall(0), alpha: fall(0) },
    });

    // ---- speed streaks rushing toward the runner along the road

    fx.sprites({
      name: 'streaks', space: 'ground', sprite: 'spark', rate: streaks * n, life: [0.4, 0.75],
      depthOffset: p => laneW * (0.1 + p.r[3] * 0.28),
      from: { shape: 'box', w: Math.max(1, (lanes - 1) * gap * 0.5 + 0.6), h: 0.4, at: [(lanes - 1) * gap * 0.3, AHEAD * reach - 0.3] },
      dir: -Math.PI / 2, spread: 0.04, speed: [3.5, 5.5], size: [0.05, 0.08], aspect: [5, 9], sizeOver: pix ? undefined : fade(0.15, 0.4),
      alphaOver: pix ? undefined : fade(0.2, 0.4), color: ['core', 'accent'], glow: 0.8, close: { size: fall(0) },
    });

    fx.light({ name: 'haze', pos: [0, 0.4], color: 'accent', intensity: (u) => 0.4 + 0.4 * spread(u), radius: 3.5, close: { alpha: fall(0) } });
    fx.sound('whoosh', { loop: true, volume: 0.3 });
  },
});
