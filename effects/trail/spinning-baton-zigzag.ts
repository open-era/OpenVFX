import { clamp01, defineEffect, ease, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Params = 'zigzag' | 'folds' | 'spin' | 'batonLength' | 'width' | 'sparks' | 'linger' | 'sweep';

/** Half the span of the baton's zigzag flight along x, in units. */
const REACH = 1.72;
/** How far the whole zigzag climbs from its start to its end. */
const RISE = 0.28;
/** Clearance kept between the lowest baton tip and the floor. */
const FLOOR_GAP = 0.1;
/** How far the zigzag folds toward and away from the viewer, per unit of the zigzag parameter. */
const ZIG_DEPTH = 0.62;
/** Lift and depth factors that let a view-space ribbon and marks meet the floor-elevated solid in the 2D projection. */
const RIDE_Y = 0.92;
const RIDE_Z = 0.3;
/** Downward acceleration on the sparks thrown off each sharp corner, units/s^2. */
const SPARK_G = 4.4;

/** The baton: a slim shaft with a weighted knob at either end, turned about the local mesh up axis (unit height). */
const BATON_SOLID = {
  kind: 'lathe' as const,
  segments: 12,
  profile: [
    [0, -0.5], [0.06, -0.48], [0.1, -0.42], [0.105, -0.34], [0.07, -0.25], [0.04, -0.14],
    [0.04, 0.14], [0.07, 0.25], [0.105, 0.34], [0.1, 0.42], [0.06, 0.48], [0, 0.5],
  ] as const,
};
/** The wrapped grip collar around the middle of the baton. */
const GRIP_SOLID = {
  kind: 'lathe' as const,
  segments: 10,
  profile: [[0.042, -0.13], [0.058, -0.105], [0.058, 0.105], [0.042, 0.13]] as const,
};

const OUTER_PAINT: readonly Role[] = ['secondary', 'primary'];
const INNER_PAINT: readonly Role[] = ['accent', 'core'];

interface Spark {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  age: number; life: number;
  size: number; aspect: number; spin: number;
  color: Role;
}
interface Flare {
  x: number; y: number; z: number;
  age: number; life: number; size: number;
  color: Role;
}
interface CornerState {
  next: number;
  sparks: Spark[];
  flares: Flare[];
}

function make(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const { zigzag, folds: foldsRaw, spin, batonLength, width, sparks, linger, sweep } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const D = fx.duration;
    const folds = Math.max(2, Math.round(foldsRaw));
    const A = zigzag * k;
    const half = batonLength * k * 0.5;
    const depth = zigzag * ZIG_DEPTH * k;
    const span = REACH * k;
    const w = width * k;
    const yBase = FLOOR_GAP + A + half;
    const flyT = Math.min(D * sweep, D - 0.22);
    const closeDur = Math.max(0.12, D - flyT);

    // Seeded shape of the zigzag: which side it starts on, its twist and the jitter on each fold.
    const s0 = fx.rand.next() < 0.5 ? 1 : -1;
    const yawPhase = fx.rand.range(0, TAU);
    const spinStart = fx.rand.range(0, TAU);
    const amp: number[] = [];
    const zjit: number[] = [];
    for (let i = 0; i <= folds; i += 1) {
      const end = i === 0 || i === folds;
      amp.push((end ? 1 : 0.84 + 0.16 * fx.rand.next()) * A);
      zjit.push((0.8 + 0.32 * fx.rand.next()) * depth);
    }

    /** The air route point of the baton at zigzag parameter q: [right, height above the floor, depth toward viewer]. */
    const route = (q: number): readonly [number, number, number] => {
      const qc = clamp01(q);
      const x = -span + 2 * span * qc;
      const f = qc * folds;
      const i = Math.min(folds - 1, Math.floor(f));
      const t = f - i;
      const sgnA = s0 * (i % 2 === 0 ? 1 : -1);
      const sgnB = s0 * ((i + 1) % 2 === 0 ? 1 : -1);
      const y = yBase + RISE * k * qc + lerp(sgnA * (amp[i] ?? A), sgnB * (amp[i + 1] ?? A), t);
      const z = lerp(sgnA * (zjit[i] ?? depth), sgnB * (zjit[i + 1] ?? depth), t);
      return [x, y, z];
    };
    /** Where the ribbon and marks sit in view space so they meet the solid's 2D projection and stay near it in 3D. */
    const viewOf = (p: readonly [number, number, number]): [number, number, number] =>
      [p[0], RIDE_Y * p[1] - RIDE_Z * p[2], p[2]];

    const pAt = (t: number): number => (t >= flyT ? 1 : clamp01(t / flyT));
    const closeC = (t: number): number => clamp01((t - flyT) / closeDur);
    const tailAt = (t: number): number => {
      const p = pAt(t);
      const base = Math.max(0, p - linger);
      if (t <= flyT) return base;
      return lerp(base, 1, ease.inOut(closeC(t)));
    };

    // ---- The sharp zigzag wake: a wide body ribbon and a hot inner core, both the same 3D zigzag route.
    const wakePath = (s: number): [number, number, number] => viewOf(route(s));
    const wakeWidth = (u: number): number => w * (1 - closeC(u * D));
    const wakeAlpha = (u: number): number => 1 - closeC(u * D);
    fx.ribbon({
      name: 'zigzag', dur: D, segments: 66,
      path: wakePath, head: (u: number) => pAt(u * D), tail: (u: number) => tailAt(u * D),
      width: wakeWidth,
      taper: (s: number) => 0.16 + 0.84 * Math.pow(s, 0.7),
      color: OUTER_PAINT, alpha: wakeAlpha, glow: 0.5,
    });
    fx.ribbon({
      name: 'zigzag', dur: D, segments: 46,
      path: wakePath, head: (u: number) => pAt(u * D), tail: (u: number) => tailAt(u * D),
      width: (u: number) => wakeWidth(u) * 0.42,
      taper: (s: number) => 0.06 + 0.94 * Math.pow(s, 0.85),
      color: INNER_PAINT, alpha: wakeAlpha, glow: 0.95,
    });

    // ---- The solid baton: it spins end over end about its own middle as it travels the zigzag.
    const spinTurns = spin * (calm ? 0.45 : 1);
    const yawAmp = calm ? 0.2 : 0.4;
    const tiltAt = (t: number): number => {
      const prog = t <= flyT ? t / flyT : 1 + 0.3 * closeC(t);
      return spinStart + TAU * spinTurns * prog;
    };
    const yawAt = (t: number): number => yawAmp * Math.sin(TAU * 0.5 * pAt(t) + yawPhase);
    const batonPos = (u: number): [number, number, number] => {
      const p = route(pAt(u * D));
      return [p[0], -p[2], p[1]];
    };
    const batonScale = (u: number): number => batonLength * k * (1 - closeC(u * D) ** 2);
    fx.mesh({
      name: 'baton', dur: D, geometry: BATON_SOLID, pos: batonPos, size: batonScale,
      rot: (u: number) => yawAt(u * D), tilt: (u: number) => tiltAt(u * D),
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.72, emissive: 0.32, fallback: 'none',
    });
    fx.mesh({
      name: 'baton', dur: D, geometry: GRIP_SOLID, pos: batonPos, size: batonScale,
      rot: (u: number) => yawAt(u * D), tilt: (u: number) => tiltAt(u * D),
      color: 'accent', color2: 'secondary', color3: 'core', rim: 0.62, emissive: 0.24, fallback: 'none',
    });
    // Hot halo riding the baton's centre.
    fx.shape(glow, {
      name: 'baton', dur: D, pos: (u: number) => viewOf(route(pAt(u * D))),
      size: (u: number) => (0.46 + 0.06 * Math.sin(TAU * 1.5 * u * D)) * k * (1 - closeC(u * D) ** 2),
      color: 'accent', color2: 'core', alpha: (u: number) => 0.66 * (1 - closeC(u * D)),
      glow: 0.85, facing: 'camera', p: { radius: 1, power: 2 },
    });

    // ---- Glowing contact pool on the floor beneath the baton; it stretches as the baton lies flat.
    const poolGrowth = (t: number): number => Math.min(1, t / 0.12) * (1 - closeC(t) ** 2);
    fx.shape(disc, {
      name: 'floorPool', space: 'ground', dur: D,
      pos: (u: number): [number, number, number] => {
        const p = route(pAt(u * D));
        return [p[0], -p[2], 0];
      },
      size: [
        (u: number): number => (0.18 + 0.44 * Math.abs(Math.sin(tiltAt(u * D)))) * k * poolGrowth(u * D),
        (u: number): number => 0.2 * k * poolGrowth(u * D),
      ],
      color: 'secondary', color2: 'primary', alpha: 0.42, glow: 0, p: { radius: 0.72, hole: -0.1, bloom: 0.3 },
    });

    // ---- Sharp sparks and glints snapping off each corner as the baton whips through it.
    const total = Math.max(0, Math.round(sparks * fx.intensity * (calm ? 0.45 : 1)));
    const corners = folds + 1;
    const perCorner: number[] = [];
    for (let i = 0; i < corners; i += 1) {
      perCorner.push(Math.floor(total / corners) + (i < total % corners ? 1 : 0));
    }
    const cornerAt: [number, number, number][] = [];
    const cornerSgn: number[] = [];
    for (let i = 0; i <= folds; i += 1) {
      cornerAt.push(viewOf(route(i / folds)));
      cornerSgn.push(s0 * (i % 2 === 0 ? 1 : -1));
    }
    const cornerTime = (i: number): number => flyT * (i / folds);
    const sparkScale = Math.sqrt(fx.intensity) * (calm ? 0.55 : 1);

    fx.sim<CornerState>({
      name: 'sparks',
      init: () => ({ next: 0, sparks: [], flares: [] }),
      step(state, dt, t, rng, io) {
        if (total <= 0) return;
        while (state.next <= folds && t >= cornerTime(state.next) - 1e-6) {
          const i = state.next;
          state.next += 1;
          const c = cornerAt[i] ?? [0, 0, 0];
          const sgn = cornerSgn[i] ?? 1;
          const end = i === 0 || i === folds;
          const remain = Math.max(0.06, D - 0.08 - t);
          state.flares.push({
            x: c[0], y: c[1], z: c[2], age: 0,
            life: Math.min(end ? 0.16 : 0.11, remain),
            size: (end ? 0.3 : 0.21) * Math.sqrt(fx.intensity) * (calm ? 0.8 : 1),
            color: end ? 'core' : 'accent',
          });
          const n = perCorner[i] ?? 0;
          for (let j = 0; j < n; j += 1) {
            const az = rng.range(0, TAU);
            const el = rng.range(-0.9, 1.1);
            const dx = Math.cos(az) * Math.cos(el);
            const dy = Math.sin(el);
            const dz = Math.sin(az) * Math.cos(el);
            const ox = -0.3 + rng.range(-0.3, 0.3);
            const oy = sgn * 0.85;
            const oz = sgn * 0.55;
            const len = Math.hypot(ox, oy, oz) || 1;
            const sp = rng.range(0.9, 2.4) * sparkScale;
            state.sparks.push({
              x: c[0], y: c[1], z: c[2],
              vx: (ox / len + dx * 0.75) * sp,
              vy: (oy / len + dy * 0.75) * sp,
              vz: (oz / len + dz * 0.75) * sp,
              age: 0,
              life: Math.min(rng.range(0.2, 0.36), remain),
              size: rng.range(0.062, 0.12) * Math.sqrt(fx.intensity) * (calm ? 0.8 : 1),
              aspect: rng.range(1.8, 3.1),
              spin: rng.range(-6, 6),
              color: j % 3 === 0 ? 'core' : j % 3 === 1 ? 'primary' : 'accent',
            });
          }
        }
        const g = SPARK_G * io.gravity;
        const drag = Math.exp(-2.6 * dt);
        const floorY = io.floor ? io.floor.y : FLOOR_GAP * 0.6;
        for (const sp of state.sparks) {
          sp.age += dt;
          sp.vx = (sp.vx + io.wind * dt) * drag;
          sp.vy = (sp.vy - g * dt) * drag;
          sp.vz *= drag;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.z += sp.vz * dt;
          if (sp.y < floorY) {
            sp.y = floorY;
            sp.vy = -sp.vy * (io.floor ? io.floor.bounce : 0.35);
            if (Math.abs(sp.vy) < 0.35) sp.vy = 0;
            sp.vx *= io.floor ? Math.max(0, 1 - io.floor.friction * dt) : 0.9;
          }
        }
        for (const fl of state.flares) fl.age += dt;
        state.sparks = state.sparks.filter((sp) => sp.age < sp.life);
        state.flares = state.flares.filter((fl) => fl.age < fl.life);
      },
      draw(state, pen, t) {
        if (total <= 0) return;
        const endFade = clamp01((D - 0.04 - t) / 0.1);
        for (const fl of state.flares) {
          const u = clamp01(fl.age / fl.life);
          pen.mark({
            x: fl.x, y: fl.y, z: fl.z, sprite: 'flare', size: fl.size * (0.55 + 0.45 * (1 - u)),
            color: fl.color, alpha: Math.pow(1 - u, 1.4) * endFade, glow: 0.9,
          });
        }
        for (const sp of state.sparks) {
          const u = clamp01(sp.age / sp.life);
          const shrink = 1 - u * u;
          const a = Math.min(1, (1 - u) * 2.6) * endFade;
          if (shrink > 0.01 && a > 0.004) {
            pen.mark({
              x: sp.x, y: sp.y, z: sp.z, sprite: 'spark',
              size: sp.size * shrink, aspect: sp.aspect, rot: Math.atan2(sp.vy, sp.vx),
              color: sp.color, alpha: a, glow: 0.85,
            });
          }
        }
      },
    });

    fx.sound('whoosh', { at: 0.04, volume: 0.4, pitch: 1.12 });
    fx.sound('slash', { at: 0.1, volume: 0.3, pitch: 1.2 });
    fx.sound('sparkle', { at: flyT * 0.94, volume: 0.34, pitch: 1.25 });
    fx.feel({ at: flyT * 0.9, shake: 0.1, zoom: 0.018 });
  };
}

export default defineEffect({
  id: 'trail.spinning-baton-zigzag',
  title: 'Spinning baton zigzag trail',
  category: 'trail',
  use: 'Play at a character mid-melee twirl: a solid baton spins end over end along a sharp zigzag in the air, its wake a crisp glowing zigzag ribbon with sparks snapping off each corner.',
  find: {
    en: ['spinning baton leaves zigzag trail', 'spinning baton zigzag trail', 'twirling baton zigzag wake', 'baton spin lightning streak', 'sharp zigzag ribbon trail'],
    zh: ['旋转短棍折线拖尾', '旋转警棍锯齿光轨', '旋转棍子折线拖尾', '折线闪电拖尾', '甩棍拖尾'],
  },
  events: ['attack.melee'],
  elemental: true,
  timing: 'once',
  duration: 1.6,
  center: [0, 1.3],
  extent: 2.45,
  extentMax: 2.55,
  kind: 'trail',
  objects: ['baton'],
  params: {
    zigzag: { default: 0.5, min: 0.28, max: 0.78, about: 'Height and depth of each zigzag peak in units; higher values whip the ribbon further up and down.' },
    folds: { default: 5, min: 3, max: 7, about: 'Number of sharp zigzag folds the baton whips through along its flight.' },
    spin: { default: 3.2, min: 1.5, max: 5.4, about: 'Turns the baton makes end over end while it flies.' },
    batonLength: { default: 1.12, min: 0.82, max: 1.5, about: 'Length of the solid baton in units.' },
    width: { default: 0.27, min: 0.16, max: 0.42, about: 'Width of the zigzag ribbon at its head.' },
    sparks: { default: 42, min: 2, max: 84, about: 'Sparks and corner glints thrown off each zigzag bend.' },
    linger: { default: 0.62, min: 0.32, max: 0.86, about: 'Share of the baton flight the zigzag ribbon lingers behind it.' },
    sweep: { default: 0.78, min: 0.62, max: 0.9, about: 'Share of the play the baton takes to sweep the whole zigzag.' },
  },
  variants: {
    thunderRush: {
      about: 'A rapid electric cyan zigzag snapping through many tight folds with a dense spray of sparks.',
      colors: ['#7fe8ff', '#2952d8', '#ffffff'],
      params: { folds: 7, spin: 4.6, zigzag: 0.68, width: 0.2, sparks: 64, linger: 0.72, sweep: 0.85 },
    },
    heavyStaff: {
      about: 'A heavy slow bronze staff swinging through a few broad folds with a thick ribbon and sparse sparks.',
      colors: ['#ffb347', '#8a3b12', '#fff1c2'],
      speed: 0.85,
      params: { width: 0.38, batonLength: 1.45, spin: 2.0, folds: 3, linger: 0.84, sparks: 20, sweep: 0.9, zigzag: 0.62 },
    },
    quickFlick: {
      about: 'A compact fast baton flick with a short tight zigzag and few lingering sparks.',
      scale: 0.86,
      speed: 1.25,
      params: { folds: 4, zigzag: 0.4, batonLength: 1.05, width: 0.3, linger: 0.55, sparks: 40, spin: 4.8, sweep: 0.68 },
    },
  },
  build: make(false),
  reduced: make(true),
});
