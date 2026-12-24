import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { waxPool } from '../../shapes/molten-wax-burst-drips.ts';

type Knob = 'count' | 'dropSize' | 'height' | 'spread' | 'poolSize' | 'splash' | 'burstGap' | 'wobble' | 'gloss';

/** Downward acceleration of the falling wax at gravity 1, in units per second squared. */
const FALL_G = 9;
/** Drips in one play. */
const BURSTS = 3;
/** Total length of the play in seconds. */
const LIFE = 3;
/** First burst, in seconds after the play starts. */
const FIRST_BURST = 0.08;
/** Directions and reach factors of the three drip points around the floor. */
const LAND_ANGLES = [0.55, 2.6, 4.7] as const;
const LAND_REACH = [0.62, 1, 0.78] as const;
/** How much shallower the landing ellipse is than it is wide. */
const LAND_DEPTH = 0.66;

/** The sagging profile of one molten wax blob hanging above a drip point, bottom tip to crown. */
function blobProfile(wobble: number, phase: number): readonly [number, number][] {
  const rows: readonly (readonly [number, number])[] = [
    [0, -0.62], [0.07, -0.53], [0.16, -0.41], [0.28, -0.26], [0.38, -0.1],
    [0.42, 0.08], [0.38, 0.24], [0.27, 0.38], [0.12, 0.47], [0, 0.51],
  ];
  return rows.map(([r, z], i): [number, number] => [r * (1 + 0.12 * wobble * Math.sin(i * 1.9 + phase)), z]);
}

export default defineEffect({
  id: 'liquid.molten-wax-burst-drips',
  title: 'Molten wax dripping in bursts',
  category: 'liquid',
  use: 'Play over a hot molten wax source when thick wax lets go in short bursts and pools on the floor below.',
  find: {
    en: ['molten wax dripping in bursts', 'molten wax burst drips', 'wax drops in bursts', 'hot wax splashing down', 'candle wax burst', 'dripping molten wax'],
    zh: ['熔蜡一阵阵滴落', '蜡油成串滴下', '一串串滴落的熔蜡', '热蜡滴落', '蜡油爆滴'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: LIFE,
  center: [0, 0.6],
  extent: 1.5,
  extentMax: 2,
  kind: 'drops',
  objects: [],
  params: {
    count: { default: 12, min: 5, max: 20, about: 'Molten drops released in each burst.' },
    dropSize: { default: 0.13, min: 0.085, max: 0.17, about: 'Half-size of each falling drop in units.' },
    height: { default: 1.55, min: 1.15, max: 2, about: 'Height of the molten wax source above the floor.' },
    spread: { default: 0.42, min: 0.22, max: 0.58, about: 'Radius over which the three bursts land on the floor.' },
    poolSize: { default: 0.52, min: 0.36, max: 0.7, about: 'Half-width of each wax pool spreading on the floor.' },
    splash: { default: 16, min: 6, max: 26, about: 'Small molten beads thrown up by each landing.' },
    burstGap: { default: 0.55, min: 0.4, max: 0.7, about: 'Seconds between one burst and the next.' },
    wobble: { default: 0.55, min: 0.15, max: 1, about: 'How irregular the molten pools and the hanging blobs are.' },
    gloss: { default: 1, min: 0.4, max: 1.6, about: 'Brightness of the wet gloss on the wax.' },
  },
  variants: {
    honeySlow: {
      about: 'Thick golden honey wax falls in three slow, heavy bursts into broad glossy pools.',
      colors: ['#ffbe45', '#8f4a12', '#ffe89a', '#fff8dc'],
      speed: 0.86,
      params: { count: 7, dropSize: 0.14, burstGap: 0.7, poolSize: 0.68, gloss: 1.4 },
    },
    sealingRed: {
      about: 'Quick red sealing wax spits many small drops in three fast sharp bursts.',
      colors: ['#cc2a3f', '#611226', '#ff7a6a', '#ffe4dc'],
      params: { count: 16, dropSize: 0.09, burstGap: 0.4, poolSize: 0.48, spread: 0.46, splash: 22, gloss: 0.75 },
    },
    highPour: {
      about: 'A tall heavy pour falls from high overhead, splatting wide across the floor.',
      params: { height: 2, spread: 0.52, poolSize: 0.68, count: 13, dropSize: 0.095, burstGap: 0.5 },
    },
    paleTallow: {
      about: 'Pale tallow wax drops in few fat blobs that spread into wide soft pools.',
      colors: ['#efe2c2', '#8c7c5c', '#fff7e0', '#fffdf4'],
      params: { count: 6, dropSize: 0.125, poolSize: 0.7, spread: 0.28, splash: 8, gloss: 1.25 },
    },
  },
  build(fx) {
    const { count, dropSize, height, spread, poolSize, splash, burstGap, wobble, gloss } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced === true;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.angle();
    const fall = Math.sqrt((2 * height) / FALL_G);
    const dropLife: [number, number] = [fall * 0.94, fall * 1.04];
    // The three drip points on an ellipse across the floor, each with its own burst and landing.
    const set = Array.from({ length: BURSTS }, (_, i) => {
      const angle = phase + (LAND_ANGLES[i] ?? 0.6);
      const reach = spread * (LAND_REACH[i] ?? 1);
      const at = FIRST_BURST + i * burstGap;
      return {
        i, at, land: at + fall,
        x: Math.cos(angle) * reach,
        away: Math.sin(angle) * reach * LAND_DEPTH,
      };
    });

    // 0. Molten beads thrown up from each pool on landing, in a cone of 3D rays.
    for (const s of set) {
      fx.field({
        name: 'splashes', sprite: 'mote', at: s.land, emit: 0.3,
        count: Math.max(3, Math.round(splash * fx.intensity)),
        life: [0.2, 0.32],
        from3d: { shape: 'cone', r: 0.15 * k, h: 0.26, at: [s.x, 0.02, -s.away] },
        speed: calm ? [0.55, 1.15] : [0.8, 1.7],
        gravity: FALL_G * 0.9,
        drag: 0.3,
        size: [0.035 * k, 0.065 * k],
        aspect: [1, 1.5],
        spin: [-5, 5],
        sizeOver: keys([0, 0.55], [0.14, 1], [0.62, 0.72], [1, 0]),
        alphaOver: flat ? undefined : keys([0, 0.55], [0.12, 1], [0.66, 0.9], [1, 0]),
        color: ['core', 'accent', 'primary'],
        glow: flat ? 0 : 0.5,
      });
    }

    // 1. The falling drops: each burst lets go of a cluster of molten drops in a small 3D ball
    //    under its blob, and real gravity carries them straight down onto the floor.
    for (const s of set) {
      fx.field({
        name: 'drops', sprite: 'drop', at: s.at,
        count: Math.max(2, Math.round(count * fx.intensity)),
        emit: 0.3, life: dropLife,
        from3d: { shape: 'sphere', at: [s.x, height, -s.away], r: 0.11 * k },
        speed: [0.02, 0.16],
        gravity: FALL_G,
        drag: 0.08,
        size: [dropSize * 0.62 * k, dropSize * k],
        aspect: [1, 1.35],
        sizeOver: keys([0, 0.35], [0.12, 1], [0.8, 0.88], [0.94, 0.4], [1, 0]),
        alphaOver: flat ? undefined : keys([0, 0.35], [0.1, 1], [0.82, 1], [1, 0]),
        color: ['core', 'accent', 'primary', 'secondary'],
        glow: flat ? 0 : 0.35,
      });
    }

    // 2. The wax pools: one irregular splat lying on the floor beneath each drip point, opening
    //    quickly on landing, cooling from hot centre to glossy wax and shrinking away at the end.
    for (const s of set) {
      const poolR = poolSize * 1.04 * k;
      const poolDur = Math.max(0.45, LIFE - s.land);
      const grow = (u: number): number => {
        const t = u * poolDur;
        return ease.outCubic(clamp01(t / 0.3)) * ease.smooth(clamp01((poolDur - t) / 0.34));
      };
      fx.shape(waxPool, {
        name: 'pools', space: 'ground', at: s.land, dur: poolDur,
        pos: [s.x, s.away, 0.012],
        rot: phase + s.i * 2.1,
        size: (u: number) => poolR * grow(u),
        color: 'primary', color2: 'secondary', color3: 'accent',
        glow: flat ? 0 : 0.18,
        p: {
          radius: 0.66, wobble, rim: 0.18, gloss,
          heat: (u: number) => 1 - 0.72 * ease.smooth(clamp01(u * 1.5)),
        },
      });
    }

    // 3. The molten wax blobs hanging above each drip point: a lathe-turned solid that swells just
    //    before its burst, relaxes on release and melts away as the play ends.
    for (const s of set) {
      const profile = blobProfile(wobble, s.i * 1.7 + phase).map(([r, z]): [number, number] =>
        [r, z * (0.9 + 0.22 * (0.5 + 0.5 * Math.sin(phase * 1.7 + s.i * 2.3)))]);
      const geometry = { kind: 'lathe' as const, profile, segments: 12 };
      const tilt = fx.rand.range(-0.14, 0.14);
      const puff = (u: number): number => {
        const t = u * LIFE;
        const dt = t - s.at;
        const swell = 1 + 0.18 * Math.exp(-(((dt + 0.11) / 0.09) ** 2)) - 0.12 * Math.exp(-(((dt - 0.07) / 0.11) ** 2));
        const appear = ease.outCubic(clamp01(t / 0.16));
        const meltAway = ease.smooth(clamp01((LIFE - t) / 0.36)) * (1 - 0.2 * clamp01(t / LIFE));
        return appear * meltAway * swell;
      };
      fx.mesh({
        name: 'melt', geometry, size: (u: number) => 0.58 * k * puff(u),
        pos: [s.x, s.away, height + 0.2], tilt, rot: s.i * 1.1 + phase,
        color: 'primary', color2: 'secondary', color3: 'accent',
        rim: 0.45, emissive: 0.2 + 0.18 * gloss, variation: 0.16, fallback: 'none',
      });
    }

    for (const s of set) {
      fx.sound('drip', { at: s.at, volume: 0.11, pitch: 0.88 + 0.08 * s.i });
      fx.sound('splash', { at: s.land, volume: 0.07, pitch: 0.82 + 0.05 * s.i });
    }
  },
});
