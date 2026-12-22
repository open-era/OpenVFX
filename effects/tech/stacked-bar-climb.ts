import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, SimIo, Vec2, Vec3 } from '../../core/index.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { stackedBar } from '../../shapes/stacked-bar-climb.ts';

type Params =
  | 'bars'
  | 'barWidth'
  | 'barThickness'
  | 'barDepth'
  | 'barGap'
  | 'stagger'
  | 'pace'
  | 'drop'
  | 'sparks'
  | 'motes'
  | 'dust';

/** One flying spark of a landing burst. */
interface Spark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  aspect: number;
  sprite: 'spark' | 'mote';
  color: 'core' | 'accent' | 'primary';
}

interface SparkState {
  ps: Spark[];
  next: number;
}

/** A solid bar of the climbing stack, in world effect units. */
interface Bar {
  x: number;
  away: number;
  yFoot: number;
  halfW: number;
  halfH: number;
  depth: number;
  bevel: number;
  yaw: number;
  land: number;
  start: number;
  outline: readonly (readonly [number, number])[];
}

/** Total clip length in seconds. */
const D = 2.4;
/** Time the first bar lands. */
const LAND0 = 0.32;
/** Seconds a bar takes to fall from its start height to its landing place. */
const FALL = 0.2;
/** Seconds a bar takes to grow in place in the calm version. */
const CALM_APPEAR = 0.14;
/** Stagger between bars collapsing top-down, and seconds one bar takes to shrink away. */
const COLLAPSE_STEP = 0.035;
const COLLAPSE_SPAN = 0.28;
/**
 * Share of the world height that camera-facing accents (sparks, star) use so they meet the solid bar tops on screen:
 * the flat floor view compresses solid height by about 0.866 and the 3D camera by about 0.904.
 */
const VIEW_K = 0.88;
/** Downward acceleration of landing sparks, units/s². */
const SPARK_G = 9.5;
/** Oblique depth shift of a bar in the flat view, in units per unit of bar depth (right, up). */
const DEPTH_DX = 0.36;
const DEPTH_DY = 0.28;

/** Shared builder for both the full and the reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = Math.max(3, Math.min(7, Math.round(fx.p.bars)));
  const k = Math.sqrt(fx.intensity);
  const W = fx.p.barWidth * k;
  const th = fx.p.barThickness * k;
  const gap = fx.p.barGap * k;
  const depth = fx.p.barDepth * k;
  const stagger = fx.p.stagger;
  const pace = fx.p.pace;
  const drop = fx.p.drop * k;
  const sparkAmt = fx.p.sparks;
  const moteAmt = fx.p.motes;
  const dustAmt = fx.p.dust;
  const soft = fx.look.edge > 0.2;

  const pitch = th + gap;
  const collapseSpan = (n - 1) * COLLAPSE_STEP + COLLAPSE_SPAN;
  const collapseAt = D - 0.06 - collapseSpan;
  // Landing schedule: bars land one after another, bounded so the last lands well before the collapse.
  const step = (() => {
    const baseStep = 0.19 / pace;
    const natural = LAND0 + (n - 1) * baseStep;
    const limit = collapseAt - 0.34;
    if (natural <= limit) return baseStep;
    return Math.max(0.05, (limit - LAND0) / (n - 1));
  })();
  const landAt = (i: number): number => LAND0 + i * step;
  const lastLanding = landAt(n - 1);

  const phase = fx.rand.range(0, TAU);
  const plans: Bar[] = [];
  for (let i = 0; i < n; i++) {
    const r1 = fx.rand.range(-1, 1);
    const r2 = fx.rand.range(-1, 1);
    const w = W * (1 - 0.07 * i) * (1 + 0.07 * stagger * r1);
    const halfW = w * 0.5;
    const halfH = th * 0.5;
    const x = i === 0 ? 0 : Math.sin(i * 1.9 + phase) * stagger * 0.14 * W;
    const away = i === 0 ? 0 : Math.sin(i * 1.3 + phase * 1.7) * stagger * 0.10 * depth;
    const yaw = i === 0 ? 0 : ((i % 2 ? 1 : -1) * 0.3 + r2 * 0.14) * stagger;
    const bevel = Math.min(0.045 * k, halfH * 0.42, depth * 0.2);
    const start = landAt(i) - (calm ? CALM_APPEAR : FALL);
    plans.push({
      x, away, yFoot: i * pitch, halfW, halfH, depth, bevel, yaw, land: landAt(i), start,
      outline: [[-halfW, -halfH], [halfW, -halfH], [halfW, halfH], [-halfW, halfH]] as const,
    });
  }
  const towerTop = plans[n - 1]!.yFoot + th;
  const topBar = plans[n - 1]!;

  // ---- 1. Ground contact ring: a pulse on the floor at every landing, then a settled ring that shrinks away.
  // Drawn before the bars so the tower sits on it in the flat view.
  const RQUAD = W * 0.62 + 0.15 * k;
  const pulseDur = Math.min(0.24, Math.max(0.09, step * 0.9));
  const ringState = (t: number): { radius: number; width: number; scale: number } => {
    const close = 1 - ease.in(clamp01((t - collapseAt) / collapseSpan));
    if (t < LAND0) return { radius: 0.46, width: 0, scale: close * 0 };
    let j = Math.floor((t - LAND0) / step + 1e-6);
    j = Math.max(0, Math.min(n - 1, j));
    const a = t - landAt(j);
    const e = ease.outCubic(clamp01(a / pulseDur));
    const isLast = j === n - 1;
    if (isLast && a >= pulseDur) return { radius: 0.78, width: 0.04, scale: close };
    if (isLast) return { radius: 0.46 + 0.32 * e, width: 0.09 - 0.05 * e, scale: close };
    if (a >= pulseDur) return { radius: 0.78, width: 0, scale: close * 0 };
    return { radius: 0.46 + 0.32 * e, width: 0.09 * (1 - e), scale: close };
  };
  fx.shape(ring, {
    name: 'base',
    space: 'ground',
    at: 0,
    dur: D,
    size: (u) => RQUAD * ringState(u * D).scale,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.7 : 0.1,
    p: {
      radius: (u) => ringState(u * D).radius,
      width: (u) => ringState(u * D).width,
      bloom: 1.1,
    },
  });

  // ---- 2. Solid bars: red rectangular prisms dropping one by one onto the stack, then shrinking away top-down.
  for (let i = 0; i < plans.length; i++) {
    const b = plans[i]!;
    const at = b.start;
    const dur = D - at;
    const tOf = (u: number): number => at + u * dur;
    const liftAt = (t: number): number => {
      if (calm) return 0;
      if (t < b.land) {
        const q = clamp01((t - b.start) / FALL);
        return drop * (1 - q) * (1 - q);
      }
      const bt = t - b.land;
      if (bt < 0.15) return 0.075 * k * Math.sin(Math.PI * bt / 0.15);
      if (bt < 0.27) return 0.028 * k * Math.sin(Math.PI * (bt - 0.15) / 0.12);
      return 0;
    };
    const sizeAt = (t: number): number => {
      let s: number;
      if (calm) s = ease.outCubic(clamp01((t - b.start) / CALM_APPEAR));
      else {
        s = 0.72 + 0.28 * ease.out(clamp01((t - b.start) / FALL));
        const bt = t - b.land;
        if (bt >= 0 && bt < 0.16) s *= 1 - 0.1 * Math.sin(Math.PI * bt / 0.16);
      }
      const cs = collapseAt + (n - 1 - i) * COLLAPSE_STEP;
      const remain = 1 - ease.in(clamp01((t - cs) / COLLAPSE_SPAN));
      return s * remain;
    };
    const rotAt = (t: number): number => {
      if (calm) return b.yaw;
      const q = clamp01((t - b.start) / FALL);
      return b.yaw + (b.yaw * 0.6 + 0.22 * (i % 2 ? 1 : -1)) * (1 - q) * (1 - q) * Math.min(1, stagger * 0.8 + 0.15);
    };
    // Oblique flat-view block: the same bar drawn as a small solid with its top and side faces.
    const dxW = b.depth * DEPTH_DX;
    const dyW = b.depth * DEPTH_DY;
    const QX = b.halfW + dxW * 0.5;
    const QY = b.halfH + dyW * 0.5;
    const frontY = (t: number): number => VIEW_K * (b.yFoot + b.halfH + liftAt(t)) + 0.5 * b.away;

    fx.mesh({
      name: 'bars',
      at,
      dur,
      geometry: { kind: 'extrude', outline: b.outline, depth: b.depth, bevel: b.bevel },
      size: (u) => sizeAt(tOf(u)),
      pos: (u): Vec3 => {
        const t = tOf(u);
        return [b.x, b.away, b.yFoot + b.halfH + liftAt(t)];
      },
      rot: (u) => rotAt(tOf(u)),
      count: 1,
      variation: 0,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.6,
      emissive: 0.26,
      fallback: {
        shape: stackedBar,
        spec: {
          name: 'bars',
          at,
          dur,
          size: [(u) => QX * sizeAt(tOf(u)), (u) => QY * sizeAt(tOf(u))],
          pos: (u): Vec2 => {
            const t = tOf(u);
            return [b.x + dxW * 0.5, frontY(t) + dyW * 0.5];
          },
          color: 'primary',
          color2: 'accent',
          color3: 'secondary',
          glow: soft ? 0.38 : 0,
          p: { cx: -dxW / (2 * QX), cy: -dyW / (2 * QY), a: b.halfW / QX, b: b.halfH / QY, dx: dxW / QX, dy: dyW / QY },
        },
      },
    });
  }

  // ---- 3. Top star burst where the last bar locks: the completion pop.
  const starSize = k * (W * 0.34 + 0.12);
  fx.shape(burst, {
    name: 'flash',
    at: lastLanding,
    dur: Math.min(0.5, D - lastLanding - 0.02),
    pos: [0, VIEW_K * towerTop + 0.5 * topBar.away + 0.02, -topBar.away] as Vec3,
    size: (u) => starSize * (0.3 + 0.7 * ease.outCubic(u)) * keys([0, 1], [0.42, 1], [1, 0])(u),
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.9 : 0.15,
    p: { radius: 0.9, spikes: 8, sharp: 1.5, inner: 0.28, jitter: 0.45 },
  });

  // ---- 4. Landing sparks: real gravity, wind and floor bounce, spread through the depth of the stack.
  fx.sim<SparkState>({
    name: 'sparks',
    at: 0,
    init: (): SparkState => ({ ps: [], next: 0 }),
    step: (st: SparkState, dt: number, t: number, rng: RngLike, io: SimIo) => {
      while (st.next < plans.length && landAt(st.next) <= t) {
        const b = plans[st.next]!;
        st.next += 1;
        const per = Math.round(7 * sparkAmt * (calm ? 0.45 : 1) * io.intensity * io.density);
        for (let j = 0; j < per; j++) {
          const side = rng.sign();
          const sp = calm ? 0.45 : 1;
          st.ps.push({
            x: b.x + side * b.halfW * (0.55 + 0.4 * rng.next()) + rng.range(-0.06, 0.06),
            y: VIEW_K * (b.yFoot + 2 * b.halfH) + rng.range(0, 0.04),
            z: -b.away + rng.range(-0.5, 0.5) * depth,
            vx: side * rng.range(0.5, 2.2) * sp,
            vy: rng.range(0.5, 2.1) * sp,
            vz: rng.range(-0.9, 0.9) * sp * 0.7,
            age: 0,
            life: rng.range(0.22, 0.42),
            size: rng.range(0.05, 0.1) * (calm ? 0.9 : 1),
            aspect: rng.range(2.2, 3.4),
            sprite: j % 3 === 2 ? 'mote' : 'spark',
            color: j % 3 === 0 ? 'core' : j % 3 === 1 ? 'accent' : 'primary',
          });
        }
      }
      const g = SPARK_G * io.gravity;
      const wind = io.wind;
      const drag = 1 - Math.min(0.9, 1.9 * dt);
      for (let i = st.ps.length - 1; i >= 0; i--) {
        const p = st.ps[i]!;
        p.age += dt;
        if (p.age >= p.life) {
          st.ps.splice(i, 1);
        } else {
          p.vy -= g * dt;
          p.vx += wind * dt;
          p.vx *= drag;
          p.vy *= drag;
          p.vz *= drag;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          if (io.floor && p.y < io.floor.y) {
            p.y = io.floor.y;
            if (p.vy < 0) p.vy = -p.vy * io.floor.bounce;
            p.vx *= io.floor.friction;
          }
        }
      }
    },
    draw: (st: SparkState, pen: Pen, _t: number, _io: SimIo) => {
      for (const p of st.ps) {
        const u = p.age / p.life;
        const s = p.size * (1 - u * u) * (1 - 0.35 * u);
        pen.mark({
          x: p.x,
          y: p.y,
          z: p.z,
          size: s,
          sprite: p.sprite,
          color: p.color,
          alpha: 1,
          rot: Math.atan2(p.vy, p.vx),
          aspect: p.aspect,
          glow: soft ? 0.8 : 0.1,
        });
      }
    },
  });

  // ---- 5. Rising motes drifting up around the climbing tower (spatial box, buoyant under negative gravity).
  const moteCount = Math.round(42 * moteAmt * fx.intensity * (calm ? 0.6 : 1));
  if (moteCount > 0) {
    const emitEnd = Math.min(lastLanding + 0.25, D - 0.78);
    const emit = Math.max(0.25, emitEnd - 0.08);
    fx.field({
      name: 'motes',
      sprite: 'mote',
      at: 0.08,
      emit,
      count: moteCount,
      life: [0.45, 0.7],
      from3d: { shape: 'box', at: [0, towerTop * 0.46, 0], w: W * 1.05, h: Math.max(0.4, towerTop * 0.86), d: Math.max(0.5, depth * 2.2) },
      speed: [0.1 * k, 0.45 * k],
      gravity: -0.55,
      drag: 0.8,
      size: [0.035 * k, 0.085 * k],
      sizeOver: keys([0, 0.35], [0.25, 1], [0.7, 0.8], [1, 0]),
      color: ['accent', 'primary', 'core'],
      glow: soft ? 0.85 : 0.2,
      flow: { strength: 0.18, scale: 0.55, z: 0.25 },
    });
  }

  // ---- 6. Floor dust puffs kicked out around the base at each landing (lies on the floor).
  const dustCount = Math.round(26 * dustAmt * fx.intensity * (calm ? 0.5 : 1));
  if (dustCount > 0) {
    fx.field({
      name: 'dust',
      space: 'ground',
      sprite: 'puff',
      at: 0.12,
      emit: Math.max(0.3, lastLanding - 0.12),
      count: dustCount,
      life: [0.4, 0.7],
      from: { shape: 'ring', r: W * 0.5 },
      speed: [0.25 * k, 0.85 * k],
      drag: 2.6,
      size: [0.075 * k, 0.16 * k],
      sizeOver: keys([0, 1], [0.35, 1.15], [1, 0]),
      color: ['secondary', 'primary'],
      glow: soft ? 0.12 : 0.02,
    });
  }

  // ---- Audio and small landing feel.
  fx.sound('whoosh', { at: 0.02, volume: 0.3, pitch: 0.95 });
  for (let i = 0; i < n; i++) {
    fx.sound('click', { at: landAt(i), volume: 0.4 + 0.03 * i, pitch: 0.82 + 0.085 * i });
  }
  fx.sound('pop', { at: lastLanding, volume: 0.55, pitch: 1.05 });
  fx.sound('sweep', { at: collapseAt, volume: 0.3, pitch: 0.9 });
  if (!calm) {
    for (let i = 0; i < n; i++) fx.feel({ at: landAt(i), shake: 0.045 + 0.012 * i });
  }
}

export default defineEffect({
  id: 'tech.stacked-bar-climb',
  title: 'Stacked bar climb',
  category: 'tech',
  use: 'Stack red bars one by one into a rising tower on the floor to mark a building charge, a stacking combo or a climbing stat.',
  find: {
    en: ['stacking red bars climbing up', 'stacked bar climb', 'rising bar stack', 'climbing bar tower', 'stacking bars', 'bar chart climb'],
    zh: ['堆叠红条上升', '条块堆叠爬升', '红色方块堆叠', '叠条上升'],
  },
  events: ['spawn', 'levelup'],
  timing: 'once',
  duration: D,
  center: [0, 1.38],
  extent: 2.5,
  extentMax: 3,
  kind: 'growth',
  objects: [],
  params: {
    bars: { default: 6, min: 3, max: 7, about: 'Number of red bars stacked into the climbing tower; rounded to a whole number.' },
    barWidth: { default: 1.4, min: 0.9, max: 1.85, about: 'Width of the bottom bar in units; bars taper slightly as the stack climbs.' },
    barThickness: { default: 0.34, min: 0.22, max: 0.42, about: 'Height of each solid bar slab in units.' },
    barDepth: { default: 0.5, min: 0.28, max: 0.8, about: 'Depth of each bar into the scene, giving the stack its solid 3D thickness.' },
    barGap: { default: 0.07, min: 0.02, max: 0.11, about: 'Vertical gap left between neighbouring bars in the stack.' },
    stagger: { default: 0.6, min: 0, max: 1.2, about: 'How far bars stagger sideways and turn in depth as the tower climbs; 0 for a straight stack.' },
    pace: { default: 1, min: 0.55, max: 1.6, about: 'Tempo of the stack: how quickly each bar lands on the one below.' },
    drop: { default: 0.75, min: 0.35, max: 1, about: 'Drop height each bar falls from before landing on the stack.' },
    sparks: { default: 1, min: 0.2, max: 1.8, about: 'Number of hot sparks thrown from each landing edge.' },
    motes: { default: 1, min: 0, max: 1.8, about: 'Density of glowing motes drifting up around the climbing stack; 0 for none.' },
    dust: { default: 1, min: 0, max: 1.8, about: 'Density of floor dust puffs kicked out at the base; 0 for none.' },
  },
  variants: {
    crimsonStack: {
      about: 'Deep crimson bars climbing with bright gold top faces and a lively stagger.',
      colors: ['#ff3b30', '#9e1414', '#ffd166'],
      params: { stagger: 0.85, sparks: 1.3 },
    },
    tallTower: {
      about: 'A tall seven-bar tower climbing slowly on long slanted drops.',
      colors: ['#ff6b3d', '#7a1f6b', '#ffd166'],
      params: { bars: 7, barThickness: 0.4, barGap: 0.1, drop: 0.95, pace: 0.85 },
    },
    quickStack: {
      about: 'Four ice-blue bars snapping into place in a fast burst with few motes.',
      colors: ['#5ad1ff', '#2e4a9e', '#b9f2ff'],
      params: { bars: 4, pace: 1.55, drop: 0.5, sparks: 0.6, motes: 0.5 },
    },
    heavySlabs: {
      about: 'Broad golden slabs slamming into a thick low stack with heavy sparks and dust.',
      colors: ['#c9a227', '#4a3313', '#ffe9a8'],
      params: { barWidth: 1.8, barThickness: 0.42, barDepth: 0.78, barGap: 0.03, pace: 0.7, drop: 0.6, sparks: 1.6, dust: 1.6 },
      glow: 1.15,
    },
    quietClimb: {
      about: 'A neat, nearly straight stack climbing quietly with no motes or floor dust.',
      colors: ['#c8d9f0', '#4a556e', '#eaf4ff'],
      params: { motes: 0, dust: 0, sparks: 0.3, pace: 1.2, stagger: 0.25 },
      parts: { motes: { off: true }, dust: { off: true } },
      volume: 0.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
