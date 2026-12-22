import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

const DURATION = 2.8;
/** Height of the paper cone in base units (before the coneScale multiplier). */
const CONE_H = 1.55;
/** Lathe profile of the paper cone, bottom to top, [radius, height] in base units. */
const CONE_PROFILE: readonly (readonly [number, number])[] = [
  [0.32, 0],
  [0.305, 0.06],
  [0.265, 0.55],
  [0.17, 1.05],
  [0.05, 1.45],
  [0, 1.55],
];
const CONE_GEOMETRY = { kind: 'lathe', profile: CONE_PROFILE, segments: 20 } as const;
/** Gap between the cone surface and the centre of a strand, in base units. */
const STRAND_GAP = 0.075;
/** Finite difference step for the sheen ribbon's tangent. */
const EPS = 0.006;
/** Seconds the cone starts dissolving into sugar dust. */
const T_DISSOLVE = 2.02;
const T_DISSOLVE_END = 2.74;

type Knob = 'strands' | 'turns' | 'strandWidth' | 'coneSize' | 'fluff' | 'fluffSpread' | 'glints' | 'swirl';

interface Strand {
  phase: number;
  turnK: number;
  twistPhase: number;
  palette: readonly Role[];
  t0: number;
  t1: number;
  tBack: number;
  tBackEnd: number;
  stripeK: number;
}

const PALETTES: readonly (readonly Role[])[] = [
  ['primary', 'accent', 'secondary'],
  ['accent', 'secondary', 'primary'],
  ['secondary', 'primary', 'accent'],
  ['primary', 'secondary', 'accent'],
  ['accent', 'primary', 'secondary'],
];

function coneRadius(h: number): number {
  for (let j = 1; j < CONE_PROFILE.length; j += 1) {
    const p1 = CONE_PROFILE[j]!;
    const p0 = CONE_PROFILE[j - 1]!;
    if (h <= p1[1]) return p0[0] + (p1[0] - p0[0]) * clamp01((h - p0[1]) / Math.max(1e-6, p1[1] - p0[1]));
  }
  return 0;
}

function build(fx: Fx<Knob>): void {
  const { strands, turns, strandWidth, coneSize, fluff, fluffSpread, glints, swirl } = fx.p as Record<Knob, number>;
  const calm = Boolean(fx.reduced);
  const k = Math.sqrt(fx.intensity);
  const cs = coneSize * k;
  const W = strandWidth * k;
  const drive = (calm ? 0.3 : 1) * swirl;
  const n = Math.max(1, Math.round(strands));
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const lightDim = fx.look.backdrop === 'light' ? 0.55 : 1;

  // Time envelopes shared by the layers.
  const riseAt = (t: number): number => 0.74 + 0.26 * ease.outCubic(clamp01(t / 0.2));
  const endAt = (t: number): number => 1 - ease.inCubic(clamp01((t - (DURATION - 0.34)) / 0.3));
  const envAt = (t: number): number => ease.outCubic(clamp01(t / 0.25)) * (1 - ease.inOut(clamp01((t - T_DISSOLVE) / (T_DISSOLVE_END - T_DISSOLVE))));
  const pulseAt = (t: number): number => Math.exp(-Math.pow((t - 0.18) / 0.2, 2)) + 0.7 * Math.exp(-Math.pow((t - 1.55) / 0.24, 2));
  const poolGrow = (t: number): number => 0.6 + 0.4 * ease.outCubic(clamp01(t / 0.55));
  const poolEnd = (t: number): number => 1 - ease.inCubic(clamp01((t - (DURATION - 0.38)) / 0.34));
  const poolX = (u: number): number => {
    const t = u * DURATION;
    return (0.55 * cs + 0.12) * poolGrow(t) * poolEnd(t);
  };

  // 1. A pool of pastel sugar light spilled on the floor beneath the cone (contact mark on the ground).
  if (flat) {
    fx.shape(disc, {
      name: 'pool', space: 'ground', pos: [0, 0],
      size: [poolX, (u) => poolX(u) * 0.6],
      color: 'secondary', color2: 'primary', glow: 0.35, alpha: 0.55,
      p: { radius: (u) => (0.6 + 0.4 * ease.outCubic(clamp01((u * DURATION) / 0.55))) * poolEnd(u * DURATION), hole: -0.1, bloom: 0.7 },
    });
  } else {
    fx.shape(glow, {
      name: 'pool', space: 'ground', pos: [0, 0],
      size: [poolX, (u) => poolX(u) * 0.6],
      color: 'secondary', color2: 'primary', glow: 0.5,
      alpha: (u) => {
        const t = u * DURATION;
        return 0.42 * ease.outCubic(clamp01(t / 0.45)) * poolEnd(t);
      },
      p: { radius: 1, power: 2.1 },
    });
  }

  // 2. The paper cone: a real lathe solid standing on the floor, appearing with the spin and crumbling away.
  fx.mesh({
    name: 'cone', geometry: CONE_GEOMETRY,
    size: (u) => {
      const t = u * DURATION;
      return cs * riseAt(t) * endAt(t);
    },
    pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.08,
    erode: (u) => ease.inOut(clamp01((u * DURATION - T_DISSOLVE) / (T_DISSOLVE_END - T_DISSOLVE))),
    fallback: 'none',
  });

  // Each strand is designed in space: a helix wound around the cone's lathe profile, spinning gently as it wraps.
  // The 2D view is the projection of that helix; phase and turns are seeded per play.
  const list: Strand[] = [];
  for (let i = 0; i < n; i += 1) {
    const t0 = 0.06 + i * 0.09;
    const t1 = 1.32 + i * 0.09;
    const tBack = 2.06 + i * 0.02;
    list.push({
      phase: (i * TAU) / n + fx.rand.range(-0.16, 0.16),
      turnK: turns * fx.rand.range(0.9, 1.1),
      twistPhase: fx.rand.range(0, TAU),
      palette: PALETTES[i % PALETTES.length] as readonly Role[],
      t0,
      t1,
      tBack,
      tBackEnd: Math.min(DURATION - 0.04, tBack + 0.5),
      stripeK: Math.max(3, Math.round(turns * 2.2)),
    });
  }

  const local3 = (st: Strand, s: number, t: number): [number, number, number] => {
    const hBase = 0.045 + (CONE_H * 0.955 - 0.045) * s;
    const h = hBase * cs;
    const r = (coneRadius(hBase) + STRAND_GAP + 0.02 * Math.sin(TAU * 2.4 * s + st.twistPhase)) * cs;
    const a = st.phase + TAU * st.turnK * s + drive * 1.5 * t * (0.7 + 0.3 * s) + 0.22 * drive * Math.sin(1.4 * t + st.twistPhase);
    return [r * Math.cos(a), h, r * Math.sin(a)];
  };

  const widthEnv = (t: number): number => (0.35 + 0.65 * clamp01(t / 0.16)) * endAt(t);

  for (let i = 0; i < list.length; i += 1) {
    const st = list[i] as Strand;
    const headAt = (u: number): number => ease.outCubic(clamp01((u * DURATION - st.t0) / (st.t1 - st.t0)));
    const tailAt = (u: number): number => ease.inCubic(clamp01((u * DURATION - st.tBack) / (st.tBackEnd - st.tBack)));
    const pathMain = (s: number, u: number): [number, number, number] => local3(st, s, u * DURATION);

    // 3. The spun-sugar strand: a soft broad ribbon coiling up the cone, drawn over the cone so it reads in 2D too.
    fx.ribbon({
      name: 'strands', segments: 40, color: st.palette, width: (u) => W * widthEnv(u * DURATION),
      head: headAt, tail: tailAt, glow: 0.26, alpha: 1,
      taper: (q) => 0.24 + 0.76 * Math.pow(Math.max(0, Math.sin(Math.PI * clamp01(q))), 0.42),
      path: pathMain,
    });

    // 4. The candy-cane gloss: a pale ribbon that snakes around the strand in a fixed twist.
    let uSheen = 0;
    const twistAt = (s: number, t: number): number => TAU * st.stripeK * s + st.twistPhase + 0.8 * drive * t;
    const pathSheen = (s: number, u: number): [number, number, number] => {
      uSheen = u;
      const t = u * DURATION;
      const a = local3(st, Math.max(0, s - EPS), t);
      const b = local3(st, Math.min(1, s + EPS), t);
      const c = local3(st, s, t);
      const tx = b[0] - a[0];
      const ty = b[1] - a[1];
      const len = Math.hypot(tx, ty) || 1;
      const off = W * 0.34 * Math.sin(twistAt(s, t));
      return [c[0] - (ty / len) * off, c[1] + (tx / len) * off, c[2]];
    };
    fx.ribbon({
      name: 'sheen', segments: 26, color: 'core', width: (u) => W * 0.46 * widthEnv(u * DURATION),
      head: headAt, tail: tailAt, glow: 0.68, alpha: 1,
      taper: (q) => {
        const u = uSheen;
        const t = u * DURATION;
        const s = tailAt(u) + q * (headAt(u) - tailAt(u));
        return 0.08 + 0.92 * Math.pow(0.5 + 0.5 * Math.cos(twistAt(s, t)), 1.5);
      },
      path: pathSheen,
    });
  }

  // 5. Soft cotton candy fluff drifting around the cone (from3d sphere so the cloud has real volume).
  const fluffCount = Math.round(fluff * fx.intensity);
  if (fluffCount > 0) {
    const spread = fluffSpread * cs;
    fx.field({
      name: 'fluff', sprite: 'puff', count: fluffCount, at: 0.08, dur: DURATION - 0.08, emit: 1.35,
      life: [0.5, 0.9],
      from: { shape: 'disc', r: 0.45 * spread, at: [0, 0.9 * cs] },
      from3d: { shape: 'sphere', r: 0.9 * spread, at: [0, 0.9 * cs, 0] },
      speed: [0.04 * cs, 0.18 * cs], drag: 1.8, gravity: -0.14,
      flow: { strength: 0.12 * cs, scale: 0.5 * cs, scroll: 0.9, z: 0.1 },
      size: [0.06 * k, 0.145 * k], sizeOver: keys([0, 0.2], [0.18, 1], [0.7, 0.78], [1, 0]),
      color: ['primary', 'accent', 'core'],
      alphaOver: keys([0, 0], [0.12, 0.92], [0.65, 0.68], [1, 0]), glow: 0.4,
    });
  }

  // 6. Sugar glints sparkling through the cloud.
  const glintCount = Math.round(glints * fx.intensity);
  if (glintCount > 0) {
    fx.field({
      name: 'glints', sprite: 'flare', count: glintCount, at: 0.28, dur: DURATION - 0.28, emit: 1.2,
      life: [0.35, 0.65],
      from: { shape: 'disc', r: 0.42 * cs, at: [0, 0.92 * cs] },
      from3d: { shape: 'sphere', r: 0.42 * cs, at: [0, 0.92 * cs, 0] },
      speed: [0.05 * cs, 0.22 * cs], drag: 1.5,
      size: [0.06 * k, 0.14 * k], sizeOver: keys([0, 0.3], [0.22, 1], [0.6, 0.75], [1, 0]),
      aspect: [0.85, 1.25], rot: [0, TAU], spin: [-2.4, 2.4],
      color: ['primary', 'accent', 'secondary'],
      alphaOver: keys([0, 0], [0.18, 1], [0.6, 0.85], [1, 0]), glow: 0.9,
    });
  }

  // 7. A soft warm light at the cotton candy in soft styles.
  if (soft) {
    fx.shape(glow, {
      name: 'fluff', pos: [0, 0.95 * cs],
      size: () => 1.0 * cs + 0.24,
      color: 'primary', color2: 'core', glow: 0.45,
      alpha: (u) => {
        const t = u * DURATION;
        return (0.1 + 0.32 * pulseAt(t)) * envAt(t) * lightDim;
      },
      p: { radius: 1, power: 1.9 },
    });
  }
  fx.light({
    name: 'fluff', pos: [0, 0.9 * cs, 0], color: 'accent', radius: 2.1 * cs + 0.3,
    intensity: (u) => {
      const t = u * DURATION;
      return (0.4 + 0.7 * pulseAt(t)) * envAt(t);
    },
  });

  fx.sound('whoosh', { at: 0.06, pitch: 1.25, volume: 0.28 });
  fx.sound('sparkle', { at: 0.3, volume: 0.4 });
  fx.sound('shimmer', { at: 1.15, volume: 0.3 });
  fx.sound('sweep', { at: T_DISSOLVE, pitch: 1.3, volume: 0.24 });
}

export default defineEffect({
  id: 'ambient.cotton-candy-wrap-cone',
  title: 'Cotton candy strands wrapping a cone',
  category: 'ambient',
  kind: 'cord',
  objects: ['cone'],
  use: 'Play it where cotton candy is spun or a candy stall prop appears: pastel spun-sugar strands wind up around an upright paper cone, a soft fluff cloud gathers and the cone crumbles away into sugar dust on the floor.',
  find: {
    en: ['cotton candy strands wrap cone', 'cotton candy wrapping a cone', 'spun sugar strands on a cone', 'sugar strands winding a cone', 'cotton candy cone wrap', 'candy floss wrapped cone', 'strands coiling around a cone', 'wrapping candy around a cone'],
    zh: ['棉花糖丝缠绕圆锥', '糖丝缠绕蛋筒', '棉花糖绕圆锥', '糖丝卷在蛋筒上', '棉花糖蛋筒'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 1.15,
  extentMax: 1.5,
  center: [0, 0.82],
  params: {
    strands: { default: 4, min: 3, max: 5, about: 'Number of spun-sugar strands that wind up around the cone.' },
    turns: { default: 4, min: 2.5, max: 6.5, about: 'How many times each strand coils around the cone from base to tip.' },
    strandWidth: { default: 0.12, min: 0.08, max: 0.19, about: 'Full width of each spun-sugar strand, in units.' },
    coneSize: { default: 1, min: 0.8, max: 1.25, about: 'Size of the paper cone and of the wrap around it, as a share of the usual size.' },
    swirl: { default: 1, min: 0.4, max: 1.8, about: 'How fast the wrapping strands turn and the sugar fluff swirls.' },
    fluff: { default: 88, min: 0, max: 140, about: 'Soft cotton candy fluff puffs drifting around the cone: 0 for none.' },
    fluffSpread: { default: 0.46, min: 0.28, max: 0.62, about: 'Radius of the fluffy cotton candy cloud around the cone, in units.' },
    glints: { default: 18, min: 0, max: 36, about: 'Glittering sugar glints sparkling in the cloud: 0 for none.' },
  },
  variants: {
    cottonCandy: {
      about: 'Airy pastel pink and sky blue cotton candy: thicker strands, a slow winding and a big soft cloud of fluff.',
      colors: ['#ff9ad5', '#8fe3ff', '#b98cff', '#fff4fb'],
      params: { strands: 5, strandWidth: 0.17, turns: 3.5, fluff: 130, fluffSpread: 0.58, swirl: 0.65, glints: 22 },
    },
    berry: {
      about: 'Deep berry-pink strands wound tight around the cone with fewer glints and a small snug cloud.',
      colors: ['#ff5fa8', '#7a1f5c', '#ffc14d', '#fff0f6'],
      params: { strands: 4, turns: 6.5, strandWidth: 0.14, swirl: 1.35, fluff: 50, fluffSpread: 0.32, glints: 10 },
    },
    rainbow: {
      about: 'Candy-shop rainbow: four bright colours winding fast with lots of glittering glints.',
      colors: ['#ff7ac8', '#ffd75e', '#59d8ff', '#a97dff'],
      params: { strands: 5, turns: 5.5, strandWidth: 0.13, swirl: 1.6, glints: 34, fluff: 90, fluffSpread: 0.45 },
    },
    mini: {
      about: 'A small quick cone wrapped in a tight little cloud, with a dizzy spin.',
      params: { coneSize: 0.8, turns: 6.5, swirl: 1.8, fluff: 70, fluffSpread: 0.28, glints: 26, strands: 4, strandWidth: 0.09 },
      speed: 1.25,
    },
    slowCloud: {
      about: 'A big slow drift of loose cotton candy: a wide cloud, few slow turns and a soft glow.',
      params: { strands: 3, turns: 2.5, strandWidth: 0.17, coneSize: 1.2, fluff: 140, fluffSpread: 0.62, swirl: 0.45, glints: 6 },
      speed: 0.75,
      glow: 1.4,
    },
  },
  build,
  reduced(fx) {
    build(fx);
  },
});
