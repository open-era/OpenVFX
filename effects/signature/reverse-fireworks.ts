import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, Rng, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { arrivalPlume, fireworkStar } from '../../shapes/reverse-fireworks.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'height' | 'sparks' | 'burstRadius' | 'trail' | 'droop' | 'wobble' | 'ringSize' | 'popSparks';

const DUR = 1.54;
/** End of Act 1: all hanging firework sparks finish pulling into the single point (0, H). */
const T_CONVERGE = 0.66;
/** Start and duration of Act 2: the gathered point drops from (0, H) to (0, 0) like a rocket in reverse. */
const T_DROP_AT = 0.62;
const T_DROP = 0.44;
/** Touchdown moment: Act 3 arrival pop & ground ring fire here. */
const T_LAND = 1.04;
/** Extra margin around the ground ring quad so neon's bloom never clips the quad border. */
const ROOM = 1.18;

interface CrownSpark {
  a: number;
  r: number;
  delay: number;
  role: Role;
  tailRole: Role;
  size: number;
  rand: number;
}

interface BurstState {
  sparks: CrownSpark[];
  gravity: number;
  wind: number;
  floorY: number;
}

/** Both normal and reduced-motion versions share one builder so they stay in step. */
function make(fx: Fx<Param>, calm: boolean): void {
  const H = fx.p.height;
  const R = fx.p.burstRadius;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const hard = flat ? 1 : 0;
  const sway = calm ? 0 : fx.p.wobble;

  // Rocket path from (0, H) down to (0, 0): moves briskly out of the burst and accelerates downward with an S-wiggle.
  const dropY = (u: number): number => H * (1 - (0.52 * u + 0.48 * ease.in(u)));
  const dropX = (u: number): number => sway * Math.sin(u * Math.PI * 2.5) * Math.sin(u * Math.PI);

  // ---- Act 1 (0 .. 0.66 s): Faded sparks hang in a firework burst high above, brighten, and draw their curved
  // trails back into the single point (0, H). Respects io.gravity (droop), io.wind (drift) and io.floor.
  const simSeed = fx.rand.int(0x7fffffff);
  const burstRoles: readonly Role[] = ['primary', 'accent', 'secondary'];
  const trailRoles: readonly Role[] = ['secondary', 'primary', 'accent'];
  const buildSparks = (density: number, intensity: number): CrownSpark[] => {
    const rng = new Rng(simSeed);
    const n = Math.max(4, Math.round(fx.p.sparks * intensity * density));
    const list: CrownSpark[] = [];
    for (let i = 0; i < n; i += 1) {
      // Stratified chrysanthemum crown: alternating outer and inner shells with organic angular jitter.
      const baseAngle = ((i + 0.5) / n) * TAU;
      const a = baseAngle + rng.range(-0.36, 0.36) * (TAU / n);
      const outer = i % 3 !== 0;
      const r = R * (outer ? rng.range(0.76, 1.05) : rng.range(0.42, 0.72));
      const delay = rng.range(0, 0.075);
      const idx = i % 3;
      list.push({
        a,
        r,
        delay,
        role: burstRoles[idx] ?? 'primary',
        tailRole: trailRoles[idx] ?? 'secondary',
        size: rng.range(0.074, 0.114),
        rand: rng.next(),
      });
    }
    return list;
  };

  fx.sim<BurstState>({
    name: 'sparks',
    init: () => ({ sparks: [], gravity: 1, wind: 0, floorY: -Infinity }),
    step: (s, _dt, _t, _rng, io: SimIo) => {
      if (s.sparks.length === 0) s.sparks = buildSparks(io.density, io.intensity);
      s.gravity = io.gravity;
      s.wind = io.wind;
      s.floorY = io.floor ? io.floor.y : -Infinity;
    },
    draw: (s, pen: Pen, t: number, io: SimIo) => {
      if (t > T_CONVERGE + 0.02) return;
      if (s.sparks.length === 0) s.sparks = buildSparks(io.density, io.intensity);
      const droop = fx.p.droop * s.gravity * (R / 1.3);
      const windShift = Math.max(-1.2, Math.min(1.2, s.wind * 0.032));
      const floorY = s.floorY;
      const trailShare = fx.p.trail;
      const segs = pix ? 5 : flat ? 3 : 6;

      for (const sp of s.sparks) {
        const span = Math.max(0.1, T_CONVERGE - sp.delay);
        const u = clamp01((t - sp.delay) / span);
        if (u > 0 && u < 0.995) {
          // Hang briefly at the outer burst crown while brightening, then accelerate inward into (0, H).
          const hang = 0.14;
          let p: number;
          if (u < hang) {
            p = 1 - 0.04 * (u / hang);
          } else {
            const v = (u - hang) / (1 - hang);
            p = 0.96 * (1 - ease.inCubic(v));
          }

          // Brightness / size envelope: faded/small when hanging, bright and sharp as they fly inward, collapsing at 1.
          const bright = u < 0.22 ? 0.35 + 0.65 * (u / 0.22) : 1;
          const closeCut = u > 0.88 ? (1 - u) / 0.12 : 1;
          const hx = Math.cos(sp.a) * sp.r * p + windShift * p * p;
          const hy = Math.max(floorY, H + Math.sin(sp.a) * sp.r * p - droop * p * p);

          // Draw the curved firework trail extending outward behind the inward-flying head, sucked into (0, H).
          const tailLen = trailShare * (0.28 + 0.72 * Math.sin(u * Math.PI)) * Math.min(1, p / 0.22 + 0.12);
          if (tailLen > 0.02 && !calm) {
            let prevX = hx;
            let prevY = hy;
            for (let j = 1; j <= segs; j += 1) {
              const frac = j / segs;
              const pt = Math.min(1.03, p + tailLen * frac);
              const tx = Math.cos(sp.a) * sp.r * pt + windShift * pt * pt;
              const ty = Math.max(floorY, H + Math.sin(sp.a) * sp.r * pt - droop * pt * pt);
              const segLen = Math.hypot(tx - prevX, ty - prevY);
              if (segLen > 0.01) {
                const fadeAlong = 1 - frac * 0.72;
                const segCol: Role = frac > 0.42 ? sp.tailRole : sp.role;
                if (pix) {
                  pen.mark({
                    x: (prevX + tx) * 0.5,
                    y: (prevY + ty) * 0.5,
                    size: sp.size * 0.46 * fadeAlong * bright * closeCut,
                    sprite: 'mote',
                    color: segCol,
                    alpha: 1,
                    glow: 0,
                    rand: sp.rand,
                  });
                } else if (flat) {
                  const w = sp.size * 0.54 * fadeAlong * bright * closeCut;
                  pen.mark({
                    x: (prevX + tx) * 0.5,
                    y: (prevY + ty) * 0.5,
                    size: w,
                    aspect: Math.max(1.3, (segLen * 0.72) / Math.max(w, 0.005)),
                    rot: Math.atan2(prevY - ty, prevX - tx),
                    sprite: 'spark',
                    color: segCol,
                    alpha: 1,
                    glow: 0,
                    rand: sp.rand,
                  });
                } else {
                  const w = sp.size * (0.65 + 0.4 * fadeAlong);
                  pen.mark({
                    x: (prevX + tx) * 0.5,
                    y: (prevY + ty) * 0.5,
                    size: w,
                    aspect: Math.max(1.5, (segLen * 0.8) / Math.max(w, 0.005)),
                    rot: Math.atan2(prevY - ty, prevX - tx),
                    sprite: 'spark',
                    color: segCol,
                    alpha: (0.42 + 0.56 * fadeAlong) * bright * closeCut,
                    glow: 1,
                    rand: sp.rand,
                  });
                }
              }
              prevX = tx;
              prevY = ty;
            }
          }

          // Spark head: soft halo on glowing themes + crisp head brightening into core near convergence.
          const headRole: Role = u > 0.66 ? 'core' : sp.role;
          if (!flat) {
            pen.mark({
              x: hx,
              y: hy,
              size: sp.size * 2.4 * bright * closeCut,
              sprite: 'glow',
              color: sp.role,
              alpha: 0.48 * bright * closeCut,
              rand: sp.rand,
            });
          }
          const headSize = sp.size * (flat ? (0.45 + 0.45 * bright) * closeCut : (0.78 + 0.34 * bright) * closeCut);
          pen.mark({
            x: hx,
            y: hy,
            size: headSize,
            sprite: 'mote',
            color: headRole,
            alpha: flat ? 1 : (0.42 + 0.58 * bright) * closeCut,
            glow: flat ? 0 : 1,
            rand: sp.rand,
          });
        }
      }
    },
  });

  // Convergence pinch star at (0, H) as all the burst trails snap into one bright point.
  fx.shape(fireworkStar, {
    name: 'pinch',
    at: 0.52,
    dur: 0.22,
    pos: [0, H],
    size: 0.72 * k,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.48, 1], [1, 0]),
    glow: flat ? 0 : 0.92,
    p: {
      radius: keys([0, 0.06], [0.52, 0.8], [0.92, 0.14], [1, 0]),
      core: 0.32,
      spin: ramp(0, calm ? 0 : 1.1),
      hard,
    },
  });

  // ---- Act 2 (0.62 .. 1.08 s): The gathered point drops to the origin like a rocket in reverse, its long wiggly
  // fizzing trail visibly sucked down behind it into (0, 0).
  fx.ribbon({
    name: 'trail',
    at: T_DROP_AT,
    dur: T_DROP + 0.02,
    path: (s) => [dropX(s), dropY(s)],
    head: ramp(0, 1, (u) => Math.min(1, u / 0.9)),
    tail: keys([0, 0], [0.54, 0], [0.95, 1]),
    width: keys([0, 0.26 * k], [0.68, 0.28 * k], [0.88, 0.14 * k], [0.96, 0]),
    taper: (s) => 0.24 + 0.76 * s,
    color: ['secondary', 'primary', 'core'],
    alpha: flat ? 1 : fall(0.76),
    glow: flat ? 0 : 0.92,
    segments: 28,
  });

  fx.shape(fireworkStar, {
    name: 'rocket',
    at: T_DROP_AT,
    dur: T_DROP,
    pos: (u) => [dropX(u), dropY(u)],
    size: 0.56 * k,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.5], [0.12, 1], [0.9, 1], [1, 0]),
    glow: flat ? 0 : 0.95,
    p: {
      radius: keys([0, 0.36], [0.14, 0.78], [0.88, 0.68], [0.96, 0]),
      core: 0.35,
      spin: ramp(0, calm ? 0 : 3.4),
      hard,
    },
  });

  // Fizzing sparks staggered down the rocket's drop path so they visibly crackle along the sucked-up wake.
  const fizzTotal = Math.max(10, Math.round(fx.p.sparks * 0.85)) * fx.intensity;
  const stages = [
    { at: T_DROP_AT + 0.02, v: 0.16, count: fizzTotal * 0.34 },
    { at: T_DROP_AT + 0.14, v: 0.48, count: fizzTotal * 0.36 },
    { at: T_DROP_AT + 0.25, v: 0.78, count: fizzTotal * 0.3 },
  ];
  for (const st of stages) {
    fx.sprites({
      name: 'fizz',
      sprite: 'spark',
      at: st.at,
      emit: 0.09,
      count: st.count,
      life: [0.14, 0.22],
      from: { shape: 'disc', r: 0.14, at: [dropX(st.v), dropY(st.v)] },
      dir: Math.PI / 2,
      spread: 2.3,
      speed: calm ? [0.5, 1.4] : [1.1, 2.8],
      drag: 2.3,
      gravity: 5.5,
      pull: { to: [0, 0], over: (u) => 0.35 * ease.in(u) },
      size: flat ? [0.056, 0.092] : [0.068, 0.11],
      aspect: [1.8, 3.4],
      sizeOver: flat ? keys([0, 0.78], [0.22, 1], [0.74, 0.62], [0.94, 0]) : fall(0.36),
      alphaOver: flat ? undefined : fade(0.08, 0.45),
      color: ['accent', 'primary', 'secondary'],
      glow: flat ? 0 : 0.92,
    });
  }

  // ---- Act 3 (1.04 .. 1.52 s): Touchdown — small upward pop of light and a crisp ring on the floor.
  const ringR = fx.p.ringSize * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring',
      space: 'ground',
      at: T_LAND,
      dur: 0.42,
      size: ringR * ROOM,
      color: 'primary',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.14 / ROOM, 0.9 / ROOM, ease.outCubic),
        width: keys([0, 0.22 / ROOM], [0.58, 0.15 / ROOM], [0.84, 0.09 / ROOM], [0.92, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ring',
      space: 'ground',
      at: T_LAND,
      dur: 0.44,
      size: ringR * ROOM,
      color: 'primary',
      color2: 'core',
      alpha: fall(0.24, ease.out),
      glow: 0.88,
      p: {
        radius: ramp(0.14 / ROOM, 0.9 / ROOM, ease.outCubic),
        width: ramp(0.18 / ROOM, 0.03 / ROOM, ease.out),
      },
    });
  }

  // Sleek upward pop plume rising from the floor on touchdown.
  const popH = (1.1 + 0.16 * fx.p.ringSize) * k;
  const popW = (0.44 + 0.09 * fx.p.ringSize) * k;
  fx.shape(arrivalPlume, {
    name: 'pop',
    at: T_LAND,
    dur: 0.34,
    pos: [0, popH * 0.56],
    size: [popW, popH * 0.74],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.95], [0.55, 0.78], [1, 0]),
    glow: flat ? 0 : 0.82,
    p: {
      height: ramp(0.48, 1.44, ease.outExpo),
      width: keys([0, 0.44], [0.24, 0.46], [0.78, 0.18], [0.92, 0]),
      lift: ramp(0, 0.48, ease.in),
      hard,
    },
  });

  // Upward fountain of arrival sparks popping off the floor and arcing under real gravity.
  if (fx.p.popSparks >= 1) {
    fx.sprites({
      name: 'pop',
      sprite: 'spark',
      at: T_LAND,
      emit: 0.022,
      count: fx.p.popSparks * fx.intensity,
      life: [0.18, 0.3],
      from: { shape: 'disc', r: 0.16, at: [0, 0.06] },
      dir: Math.PI / 2,
      spread: 1.35,
      speed: calm ? [1.8, 3.6] : [2.8, 5.8],
      drag: 2.0,
      gravity: 10.5,
      size: flat ? [0.056, 0.092] : [0.068, 0.11],
      aspect: [2.1, 3.8],
      sizeOver: flat ? keys([0, 0.85], [0.22, 1], [0.74, 0.6], [0.94, 0]) : fall(0.36),
      alphaOver: flat ? undefined : fall(0.5),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: flat ? 0 : 0.92,
    });
  }

  // Lighting for hosts with lighting: high convergence flash + touchdown pop.
  fx.light({ name: 'light', at: 0.52, dur: 0.24, pos: [0, H], color: 'primary', intensity: bump(0.45), radius: 3.2 * k });
  fx.light({ name: 'light', at: T_LAND, dur: 0.4, pos: [0, 0.4], color: 'accent', intensity: ramp(1.6, 0, ease.out), radius: 3.6 * k });

  // Arrival feel, signal and three-beat sound choreography (gather rise -> reverse drop whoosh -> arrival pop).
  fx.feel(calm ? { at: T_LAND, hitstop: 25 } : { at: T_LAND, shake: 0.14, zoom: 0.03, hitstop: 30 });
  fx.sound('rise', { at: 0.04, pitch: 1.15, volume: 0.55 });
  fx.sound('whoosh', { at: T_DROP_AT, pitch: 0.85, volume: 0.65 });
  fx.sound('pop', { at: T_LAND, pitch: 1.05, volume: 0.9 });
  fx.signal('arrive', T_LAND);
}

export default defineEffect({
  id: 'signature.reverse-fireworks',
  title: 'Backward firework arrival',
  category: 'signature',
  kind: 'spray',
  objects: [],
  use: 'A traveller arrives out of a firework running backward: sparks high overhead draw their trails back into one point, drop like a rocket in reverse, and land in a pop of light and a floor ring. Play it at the arrival spot.',
  find: {
    en: ['reverse fireworks', 'backward firework', 'firework arrival', 'teleport in', 'spawn arrival', 'rewind firework', 'reverse rocket', 'dramatic spawn'],
    zh: ['倒放烟花', '逆向烟花', '烟花降临', '传送出场', '华丽登场', '反向烟花'],
  },
  events: ['teleport.in', 'spawn'],
  timing: 'once',
  duration: DUR,
  extent: 2.85,
  center: [0, 1.25],
  // At height 4.2 + burstRadius 2.1 the top reaches y = 6.3 (5.05 above center 1.25); floor ring at 2.3 x 1.18 reaches -2.71 (3.96 below center).
  extentMax: 5.3,
  elemental: true,
  source: 'teleportation/fireworks-run-backward',
  params: {
    height: { default: 2.6, min: 1.4, max: 4.2, about: 'Height above the origin where the reversed firework burst hangs and gathers, in units.' },
    sparks: { default: 28, min: 10, max: 56, about: 'Number of firework sparks hanging in the burst and flying inward.' },
    burstRadius: { default: 1.3, min: 0.65, max: 2.1, about: 'Radius of the hanging firework crown around the burst point, in units.' },
    trail: { default: 0.62, min: 0.2, max: 0.9, about: 'Length of the curved trails the converging sparks draw back into the centre, as a share of the burst radius.' },
    droop: { default: 0.42, min: 0, max: 0.95, about: 'How far the outer firework sparks sag downward under gravity before pulling back in; 0 hangs in a round sphere.' },
    wobble: { default: 0.22, min: 0, max: 0.55, about: 'Sideways rocket wiggle as the gathered point drops to the origin; 0 drops straight down.' },
    ringSize: { default: 1.35, min: 0.6, max: 2.3, about: 'Radius of the arrival ring that spreads across the floor on touchdown, in units.' },
    popSparks: { default: 16, min: 0, max: 32, about: 'Upward sparks popped off the origin when the traveller lands; 0 for none.' },
  },
  variants: {
    golden: {
      about: 'A grand golden chrysanthemum arrival: tall burst, dense warm gold-and-amber trails and a wide floor ring.',
      colors: ['#ffd84a', '#ff7b1c', '#fff6b8'],
      params: { height: 3.4, sparks: 46, burstRadius: 1.75, ringSize: 1.85 },
    },
    starfall: {
      about: 'A cosmic violet-and-cyan star arrival: zero-gravity spherical crown dropping straight down with no wobble.',
      colors: ['#8a5cff', '#2d1c8c', '#63f5ff'],
      params: { droop: 0, wobble: 0, trail: 0.8, sparks: 36 },
    },
    quick: {
      about: 'A snappy low-altitude teleport: compact burst close to the ground, fast playback and a tight landing pop.',
      speed: 1.45,
      params: { height: 1.6, burstRadius: 0.85, sparks: 18, ringSize: 0.9, popSparks: 8 },
    },
    confetti: {
      about: 'A playful magenta-and-lime party arrival: big bouncy burst, wide rocket wiggle and an extra shower of landing sparks.',
      colors: ['#ff3b9a', '#8c2bff', '#8dff3a'],
      params: { wobble: 0.48, burstRadius: 1.8, popSparks: 28, ringSize: 1.9 },
    },
    ghostly: {
      about: 'A hushed spectral arrival: pale teal wisps pulling inward silently with no rocket fizz or floor ring.',
      colors: ['#7dfce2', '#1f5e6e', '#d9fff8'],
      volume: 0.45,
      shake: 0,
      params: { droop: 0.15, popSparks: 0 },
      parts: { fizz: { off: true }, ring: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
