import { defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

type Param = 'length' | 'dust' | 'streaks' | 'streakWidth' | 'spread' | 'ringSize' | 'pebbles' | 'kick';

// Extra room around the ground ring so its soft halo in neon is never clipped at the quad edge.
const ROOM = 1.2;

/**
 * Shared builder for both normal and reduced-motion (`calm`) plays.
 * In `calm`, the launch flash, shake and zoom are dropped, the floor ring expands smoothly,
 * fewer streaks sweep steadily along the path, and dust and pebbles kick back gently.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const len = fx.p.length;
  const kick = fx.p.kick * (calm ? 0.55 : 1);
  const spread = fx.p.spread;
  const ringR = fx.p.ringSize * k;
  const soft = fx.look.edge > 0.2;
  // Flat themes enlarge small sprites via chunk; tame it on large dust puffs, while giving soft
  // themes slightly fuller puffs so the kicked-up dust reads with solid volume.
  const puffScale = soft ? 1.15 : 1 / Math.sqrt(fx.look.chunk);

  // ---- 1. Floor air ring: pops open flat on the ground right at the launch point (0, 0).
  // On outlined/flat themes, width stays wide enough to keep a filled core inside the ink outline
  // until the final step so it never turns into an all-ink dark wireframe or a dithered ghost.
  fx.shape(ring, {
    name: 'ring',
    space: 'ground',
    dur: soft ? (calm ? 0.21 : 0.22) : 0.19,
    size: ringR * ROOM,
    color: 'primary',
    color2: 'core',
    alpha: soft
      ? (calm ? keys([0, 0.35], [0.2, 0.8], [0.7, 0.45], [0.95, 0]) : fall(0.35, ease.out))
      : keys([0, 1], [0.88, 1], [0.98, 0]),
    glow: 0.75,
    p: {
      radius: ramp(0.18 / ROOM, 0.9 / ROOM, calm ? ease.out : ease.outCubic),
      width: soft
        ? keys([0, 0.24 / ROOM], [0.4, 0.15 / ROOM], [0.8, 0.05 / ROOM], [1, 0])
        : keys([0, 0.26 / ROOM], [0.55, 0.19 / ROOM], [0.88, 0.15 / ROOM], [0.98, 0]),
      bloom: 0.85,
    },
  });

  // ---- 2. Launch pop: snappy directional burst at the start point, omitted in reduced motion.
  if (!calm) {
    if (soft) {
      fx.shape(glow, {
        name: 'flash',
        dur: 0.1,
        pos: [0.16, 0.08],
        size: [ramp(0.4 * k, 0.95 * k, ease.outExpo), ramp(0.24 * k, 0.52 * k, ease.outExpo)],
        color: 'primary',
        color2: 'core',
        alpha: fall(0.2, ease.out),
        glow: 1,
        p: { power: 1.7 },
      });
    }
    fx.shape(burst, {
      name: 'flash',
      dur: 0.095,
      pos: [0.14, 0.08],
      size: [ramp(0.34 * k, 0.82 * k, ease.outExpo), ramp(0.2 * k, 0.44 * k, ease.outExpo)],
      rot: fx.rand.range(-0.14, 0.14),
      color: 'primary',
      color2: 'core',
      alpha: soft ? fall(0.3) : keys([0, 1], [0.78, 1], [1, 0]),
      glow: 0.9,
      p: { spikes: 6, sharp: 2.1, inner: ramp(0.34, 0.08), jitter: 0.4 },
    });
  }

  // ---- 3. Speed streaks: drawn along the path ahead toward +x, fading from the back by 0.3 s.
  const streakCount = Math.max(2, Math.round(calm ? fx.p.streaks * 0.6 : fx.p.streaks));
  // Head starts already thrusting forward so even frame 1 reads as directional motion.
  const headCurve = ramp(0.24, 1, calm ? ease.outCubic : ease.outQuint);
  const tailCurve = keys([0, 0], [0.24, 0], [0.96, 1]);
  const taper = (s: number): number => Math.sin(s * Math.PI) ** 0.4 * (0.45 + 0.55 * s);

  for (let i = 0; i < streakCount; i += 1) {
    const frac = streakCount === 1 ? 0.5 : i / (streakCount - 1);
    const edgeDist = Math.abs(frac - 0.5) * 2; // 0 at centre, 1 at top/bottom
    const yBase = (frac - 0.42) * spread + fx.rand.range(-0.04, 0.04) * spread;
    // Aerodynamic chevron stagger: central streaks start slightly behind origin and reach furthest.
    const xStart = -0.15 + edgeDist * 0.28 + fx.rand.range(-0.06, 0.06);
    const reach = Math.min(len, len * (1 - 0.22 * edgeDist) * fx.rand.range(0.93, 1.03));
    const lift = (frac - 0.5) * 0.07 * spread;
    const w = fx.p.streakWidth * (1.08 - 0.36 * edgeDist) * Math.sqrt(k);
    const dur = 0.24 + 0.05 * (1 - edgeDist);
    const at = 0.004 * (i % 3);
    const palette: readonly Role[] =
      i % 3 === 1
        ? ['secondary', 'accent', 'core']
        : i % 3 === 2
          ? ['secondary', 'secondary', 'core']
          : ['primary', 'primary', 'core'];

    const zBase = Math.sin((frac - 0.5) * Math.PI) * 0.28 * spread * (i % 2 === 0 ? 1 : -1);
    fx.ribbon({
      name: 'streaks',
      at,
      dur,
      path: (s, u): Vec3 => {
        const x = lerp(xStart, reach, s);
        const y = yBase + lift * (1 - s) + 0.025 * Math.sin(s * Math.PI + u * 2) * (1 - edgeDist * 0.5);
        const z = zBase * (0.45 + 0.55 * s);
        return [x, y, z];
      },
      head: headCurve,
      tail: tailCurve,
      width: keys([0, w * 0.72], [0.16, w], [0.62, w * 0.8], [0.92, 0]),
      taper,
      color: palette,
      alpha: soft ? fall(0.75) : 1,
      glow: 0.85,
      segments: 16,
    });
  }

  // ---- 4. Slipstream sparks: crisp wind flecks racing ahead along +x.
  const sparkCount = Math.max(5, Math.round(fx.p.streaks * 1.5)) * n;
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: 0.01,
    count: sparkCount,
    emit: 0.05,
    life: calm ? [0.17, 0.26] : [0.14, 0.25],
    from: { shape: 'box', w: 0.35, h: spread * 0.78, at: [0.2, 0.08] },
    dir: 0,
    spread: 0.2,
    speed: calm ? [len * 1.4, len * 2.4] : [len * 2.3, len * 4.3],
    drag: 3.4,
    size: [0.055, 0.085],
    aspect: calm ? [1.8, 3.0] : [2.6, 4.6],
    sizeOver: keys([0, 0.65], [0.15, 1], [0.7, 0.65], [1, 0]),
    alphaOver: fall(0.7),
    depthOffset: (p) => (p.r[3]! - 0.5) * spread * 0.85 * (0.35 + 0.65 * p.u),
    color: ['core', 'primary', 'accent'],
    glow: 0.9,
  });

  // ---- 5. Dust puff: kicks distinctly back along -x from the feet in separated billowing puffs, rising via buoyancy.
  if (fx.p.dust >= 1) {
    const mainDust = Math.max(1, fx.p.dust * 0.6) * n;
    const wakeDust = fx.p.dust * 0.4 * n;
    fx.sprites({
      name: 'dust',
      sprite: 'puff',
      count: mainDust,
      emit: 0.06,
      life: [0.22, 0.32],
      from: { shape: 'box', w: 0.42, h: 0.24, at: [-0.24, 0.06] },
      dir: Math.PI - 0.16,
      spread: 0.72,
      speed: [2.0 * kick, 5.8 * kick],
      drag: 2.6,
      gravity: -1.2,
      size: [0.17 * puffScale, 0.34 * puffScale],
      sizeOver: keys([0, 0.42], [0.2, 1], [0.55, 1.08], [0.85, 0.45], [1, 0]),
      alphaOver: fade(0.04, 0.3),
      rot: [0, TAU],
      spin: [-2.2, 2.2],
      depthOffset: (p) => (p.r[3]! - 0.5) * 0.72 * kick * (0.3 + 0.7 * p.u),
      color: ['primary', 'secondary', 'secondary'],
      glow: soft ? 0.52 : 0.2,
    });
    if (wakeDust >= 1) {
      fx.sprites({
        name: 'dust',
        sprite: 'puff',
        at: 0.02,
        count: wakeDust,
        emit: 0.06,
        life: [0.18, 0.27],
        from: { shape: 'box', w: 0.34, h: 0.16, at: [-0.08, -0.02] },
        dir: Math.PI - 0.08,
        spread: 0.52,
        speed: [1.3 * kick, 3.4 * kick],
        drag: 2.5,
        gravity: -0.7,
        size: [0.12 * puffScale, 0.23 * puffScale],
        sizeOver: keys([0, 0.48], [0.2, 1], [0.55, 0.9], [0.85, 0.4], [1, 0]),
        alphaOver: fade(0.04, 0.3),
        rot: [0, TAU],
        spin: [-1.8, 1.8],
        depthOffset: (p) => (p.r[3]! - 0.5) * 0.54 * kick * (0.3 + 0.7 * p.u),
        color: 'secondary',
        glow: soft ? 0.38 : 0.14,
      });
    }
  }

  // ---- 6. Skittering pebbles: grit kicked low and back off the floor, arcing down under real gravity.
  if (fx.p.pebbles >= 1) {
    fx.sprites({
      name: 'pebbles',
      sprite: 'shard',
      at: 0.01,
      count: fx.p.pebbles * n,
      emit: 0.04,
      life: [0.19, 0.29],
      from: { shape: 'box', w: 0.38, h: 0.12, at: [-0.18, -0.04] },
      dir: Math.PI - 0.38,
      spread: 0.64,
      speed: [3.8 * kick, 6.6 * kick],
      drag: 1.1,
      gravity: 12,
      size: [0.072, 0.115],
      aspect: [1.1, 1.6],
      rot: [0, TAU],
      spin: [-12, 12],
      sizeOver: keys([0, 0.8], [0.14, 1], [0.68, 0.85], [1, 0]),
      alphaOver: fall(0.75),
      depthOffset: (p) => (p.r[3]! - 0.5) * 0.78 * kick * (0.25 + 0.75 * p.u),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.65 : 0.3,
    });
  }

  // ---- 7. Light, feel, and sound.
  fx.light({ name: 'light', dur: 0.2, pos: [0.3, 0.1], color: 'primary', intensity: ramp(1.4, 0, ease.out), radius: 3.2 });
  if (!calm) fx.feel({ shake: 0.14, zoom: 0.03 });
  fx.sound('whoosh', { pitch: 1.15, volume: 0.85 });
  fx.sound('pop', { pitch: 0.8, volume: 0.3 });
}

export default defineEffect({
  id: 'dash.burst',
  title: 'Dash',
  category: 'dash',
  kind: 'spray',
  objects: [],
  use: 'A character dashes along the ground. Play it at their feet where the dash starts, pointed along the dash direction.',
  find: {
    en: ['dash', 'ground dash', 'dodge', 'sprint burst', 'speed lines', 'kickoff', 'lunge', 'evade', 'boost'],
    zh: ['冲刺', '地面冲刺', '闪避', '突进', '速度线', '蹬地', '疾跑'],
  },
  events: ['dash'],
  timing: 'once',
  duration: 0.4,
  extent: 2.2,
  center: [0.5, 0.08],
  // At length 4.4 (+3.9 from center x=0.5) and kick 1.7 (pebbles reach -3.3, 3.8 from center).
  extentMax: 4.1,
  elemental: true,
  params: {
    length: { default: 2.7, min: 1.2, max: 4.4, about: 'How far ahead along +x the speed streaks reach, in units.' },
    dust: { default: 12, min: 0, max: 28, about: 'How many dust puffs kick back along -x from the feet (0 for none).' },
    streaks: { default: 6, min: 3, max: 10, about: 'How many speed streaks are drawn along the dash path; rounded to a whole number.' },
    streakWidth: { default: 0.18, min: 0.08, max: 0.34, about: 'Thickness of the main speed streaks in units.' },
    spread: { default: 0.85, min: 0.3, max: 1.4, about: 'Vertical height band across the character that the speed streaks fill, in units.' },
    ringSize: { default: 1.0, min: 0.45, max: 1.9, about: 'Radius of the floor air ring that pops at the start point, in units.' },
    pebbles: { default: 10, min: 0, max: 24, about: 'How many small pebbles skitter back off the floor (0 for none).' },
    kick: { default: 1, min: 0.4, max: 1.7, about: 'How hard the dust and pebbles kick back along -x: 0.4 is a light step, 1.7 a forceful launch.' },
  },
  variants: {
    shadow: {
      about: 'A shadowstep dash: dark violet mist and wide streaks, faster and quieter, with no pebbles or launch flash.',
      colors: ['#8b5cf6', '#2e1065', '#e9d5ff'],
      speed: 1.25,
      params: { dust: 8, pebbles: 0, streakWidth: 0.22, spread: 0.95 },
      parts: { flash: { off: true } },
    },
    sand: {
      about: 'A gritty desert sprint: a thick ochre dust plume and a shower of skittering pebbles with slim wind lines.',
      colors: ['#e2b878', '#8c5a2b', '#fff1d0'],
      glow: 0.25,
      params: { dust: 24, pebbles: 20, kick: 1.4, streaks: 4, streakWidth: 0.09 },
      parts: { flash: { off: true } },
    },
    turbo: {
      about: 'An overdrive rocket lunge: long, thick cyan-gold speed bands, a wide floor shock ring and heavier camera punch.',
      colors: ['#00f5d4', '#0077ff', '#ffee32'],
      params: { length: 4.0, streaks: 9, streakWidth: 0.28, ringSize: 1.65, kick: 1.35 },
      shake: 1.8,
      zoom: 1.5,
    },
    quickStep: {
      about: 'A tight sidestep dodge: short, compact and snappy, with a small floor pop and minimal dust.',
      scale: 0.72,
      speed: 1.4,
      params: { length: 1.5, dust: 5, pebbles: 3, streaks: 4, ringSize: 0.65 },
    },
    blazing: {
      about: 'A fiery charge: scorching orange-red streaks, rising cinders and a heavy ground kick.',
      colors: ['#ff7b1c', '#b81d13', '#fff07c'],
      lift: 2.5,
      params: { length: 3.4, dust: 18, pebbles: 14, streakWidth: 0.24, ringSize: 1.35 },
    },
    jetpack: {
      about: 'A fiery jetpack boost burst: bright orange-gold thruster plume kicking back behind blazing forward streaks with no ground pebbles.',
      colors: ['#ff8822', '#c82810', '#ffe878'],
      glow: 1.3,
      lift: 1.8,
      params: { length: 3.6, dust: 20, pebbles: 0, streaks: 7, streakWidth: 0.24, ringSize: 1.25, kick: 1.55 },
      parts: { pebbles: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
