import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

type Param = 'count' | 'size' | 'reach' | 'hop' | 'bounce' | 'spin' | 'crumbs' | 'dust';

/** Seconds the spill lasts: every kernel has hopped, bounced and settled before it ends. */
const DURATION = 2.75;
/** Downward pull on the kernels, in units per second squared (scaled by the game's gravity). */
const GRAVITY = 9.2;
/** Rest height of a kernel centre as a share of its radius: the fluffy bottom sits on the carpet. */
const REST = 1.0;

interface Lobe {
  /** Offset from the kernel centre in kernel radii, in the kernel's own upright frame. */
  dx: number;
  dy: number;
  /** Depth offset in kernel radii, so a kernel has thickness across the scene. */
  dz: number;
  /** Half-width in kernel radii. */
  r: number;
  aspect: number;
  /** Own turn added to the kernel's tumble. */
  tilt: number;
  role: Role;
  sprite: 'puff' | 'mote';
  glow: number;
}

/** The puffs that make one popped kernel: a toasted hull, soft fluff lobes, a white crown and a warm heart. */
const LOBES: readonly Lobe[] = [
  { dx: 0.0, dy: -0.42, dz: 0.1, r: 0.62, aspect: 1.12, tilt: 0.25, role: 'secondary', sprite: 'puff', glow: 0.02 },
  { dx: -0.42, dy: -0.18, dz: -0.06, r: 0.58, aspect: 1.0, tilt: -0.4, role: 'primary', sprite: 'puff', glow: 0.05 },
  { dx: 0.42, dy: -0.16, dz: 0.18, r: 0.58, aspect: 1.0, tilt: 0.5, role: 'primary', sprite: 'puff', glow: 0.05 },
  { dx: -0.34, dy: 0.28, dz: 0.26, r: 0.68, aspect: 0.98, tilt: 0.3, role: 'primary', sprite: 'puff', glow: 0.06 },
  { dx: 0.34, dy: 0.26, dz: 0.0, r: 0.66, aspect: 1.0, tilt: -0.3, role: 'accent', sprite: 'puff', glow: 0.06 },
  { dx: 0.0, dy: 0.46, dz: 0.2, r: 0.58, aspect: 1.0, tilt: 0.15, role: 'core', sprite: 'puff', glow: 0.1 },
  { dx: 0.02, dy: -0.1, dz: 0.36, r: 0.34, aspect: 1.08, tilt: 0.7, role: 'accent', sprite: 'mote', glow: 0.16 },
];

interface KernelSpec {
  r: number;
  x0: number;
  z0: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  spin: number;
  stagger: number;
  lobes: readonly Lobe[];
}

interface KernelState {
  spec: KernelSpec;
  active: boolean;
  start: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  spinV: number;
  rest: boolean;
  hit: number;
}

interface SpillState {
  kernels: KernelState[];
  target: number;
}

/** Build the full and the calm (reduced-motion) spill from one body. */
function spill(fx: Fx<Param>, calm: boolean): void {
  const { count, size, reach, hop, bounce, spin, crumbs, dust } = fx.p;
  const n = fx.intensity;
  const slow = calm ? 0.62 : 1;
  const slowUp = calm ? 0.74 : 1;
  const slowSpin = calm ? 0.35 : 1;

  // Kernel flight plans, made once from the play's seed so the sim is a pure replay of the same spill.
  // The pool is three times the requested count; the intensity takes as many as it asks for (up to 3x).
  const pool = Math.max(1, Math.round(count * 3));
  const specs: KernelSpec[] = [];
  for (let i = 0; i < pool; i += 1) {
    const r = size * fx.rand.range(0.86, 1.14);
    const across = fx.rand.next() < 0.5 ? 0 : Math.PI;
    const angle = across + fx.rand.range(0.4, 1.15) * (fx.rand.next() < 0.5 ? 1 : -1);
    const vh = fx.rand.range(0.68, 1.36) * reach * slow;
    const vy = fx.rand.range(2.45, 3.65) * hop * slowUp;
    const startAngle = fx.rand.angle();
    const apart = fx.rand.range(0.02, 0.26) * reach;
    const lobes = LOBES.map((l): Lobe => ({
      ...l,
      dx: l.dx + fx.rand.range(-0.07, 0.07),
      dy: l.dy + fx.rand.range(-0.06, 0.06),
      dz: l.dz + fx.rand.range(-0.1, 0.1),
      r: l.r * fx.rand.range(0.92, 1.08),
      aspect: l.aspect * fx.rand.range(0.93, 1.07),
      tilt: l.tilt + fx.rand.range(-0.5, 0.5),
    }));
    specs.push({
      r,
      x0: Math.cos(startAngle) * apart,
      z0: Math.sin(startAngle) * apart,
      vx: Math.cos(angle) * vh,
      vy,
      vz: Math.sin(angle) * vh,
      rot: fx.rand.range(0, TAU),
      spin: fx.rand.range(2.5, Math.max(3, spin)) * fx.rand.sign() * slowSpin,
      stagger: fx.rand.next(),
      lobes,
    });
  }
  const baseCount = Math.max(1, Math.round(count));

  // 1. The popped kernels themselves: a tumble of fluff lobes springing out of a spilled handful,
  // hopping across the carpet in several diminishing arcs and settling where they stop.
  fx.sim<SpillState>({
    name: 'kernels',
    facing: 'upright',
    init: () => ({ kernels: specs.map((spec) => ({
      spec, active: false, start: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rot: 0, spinV: 0, rest: false, hit: -1,
    })), target: 0 }),
    step(state, dt, t, _rng, io) {
      const target = Math.min(specs.length, Math.max(0, Math.round(baseCount * io.intensity * io.density)));
      state.target = target;
      const floorY = io.floor ? io.floor.y : 0;
      const rest = io.floor ? io.floor.bounce : bounce;
      const friction = io.floor ? 5 + io.floor.friction * 8 : 7.5;
      const damp = io.floor ? Math.max(0.4, 1 - io.floor.friction * 0.5) : 0.66;
      for (let i = 0; i < state.kernels.length; i += 1) {
        const k = state.kernels[i]!;
        const delay = 0.02 + 0.34 * (i + k.spec.stagger * 0.75) / Math.max(1, target);
        if (!k.active && i < target && t >= delay) {
          k.active = true;
          k.start = t;
          k.x = k.spec.x0;
          k.y = floorY + k.spec.r * REST + 0.02;
          k.z = k.spec.z0;
          k.vx = k.spec.vx;
          k.vy = k.spec.vy;
          k.vz = k.spec.vz;
          k.rot = k.spec.rot;
          k.spinV = k.spec.spin;
          k.rest = false;
          k.hit = -1;
        }
        if (k.active) {
          const restH = floorY + k.spec.r * REST;
          if (k.rest) {
            k.vx += io.wind * dt;
            const sp = Math.hypot(k.vx, k.vz);
            if (sp > 1e-4) {
              const ns = Math.max(0, sp - friction * dt) / sp;
              k.vx *= ns;
              k.vz *= ns;
            }
            k.x += k.vx * dt;
            k.z += k.vz * dt;
            k.y = restH;
            k.spinV *= Math.exp(-7 * dt);
            k.rot += k.spinV * dt;
          } else {
            k.vy -= GRAVITY * io.gravity * dt;
            k.vx += io.wind * dt;
            k.x += k.vx * dt;
            k.y += k.vy * dt;
            k.z += k.vz * dt;
            k.rot += k.spinV * dt;
            if (k.y <= restH) {
              k.y = restH;
              const impact = -k.vy;
              if (impact > 0.72) {
                k.vy = impact * rest;
                k.vx *= damp;
                k.vz *= damp;
                k.spinV *= 0.72;
                k.hit = t + dt;
              } else {
                k.vy = 0;
                k.rest = true;
                if (k.hit < 0) k.hit = t + dt;
                const sp = Math.hypot(k.vx, k.vz);
                if (sp > 1e-4) {
                  const ns = Math.max(0, sp - friction * dt) / sp;
                  k.vx *= ns;
                  k.vz *= ns;
                }
              }
            }
          }
        }
      }
    },
    draw(state, pen, t) {
      const out = ease.smooth(clamp01((DURATION - t) / 0.42));
      if (out <= 0.001) return;
      for (const k of state.kernels) {
        if (k.active) {
          const born = ease.out(clamp01((t - k.start) / 0.09));
          const r = k.spec.r * out * (0.62 + 0.38 * born);
          if (r > 0.002) {
            const press = k.hit >= 0 ? 0.18 * Math.exp(-15 * Math.max(0, t - k.hit)) : 0;
            const xs = 1 + 0.55 * press;
            const ys = 1 - 0.75 * press;
            const cs = Math.cos(k.rot);
            const sn = Math.sin(k.rot);
            for (const l of k.spec.lobes) {
              const ox = (l.dx * cs - l.dy * sn) * r * xs;
              const oy = (l.dx * sn + l.dy * cs) * r * ys;
              pen.mark({
                x: k.x + ox,
                y: k.y + oy,
                z: k.z + l.dz * r,
                size: l.r * r,
                aspect: l.aspect,
                rot: k.rot + l.tilt,
                sprite: l.sprite,
                color: l.role,
                glow: l.glow,
                alpha: 1,
              });
            }
          }
        }
      }
    },
  });

  // 2. Toasted crumbs and hull flecks: they skip further than the kernels along the baked rebound path,
  // scatter across the carpet in three dimensions and settle before shrinking away.
  fx.field({
    name: 'crumbs',
    sprite: 'mote',
    count: Math.max(1, Math.round(crumbs * n)),
    emit: 0.32,
    life: [1.45, 2.05],
    from3d: { shape: 'box', w: 0.34 * reach, h: 0.16, d: 0.34 * reach, at: [0, 0.1, 0] },
    path: 'debris',
    pathScale: 0.58 * reach,
    speed: [1.4, 3.2],
    gravity: 8.5,
    drag: 0.5,
    size: [size * 0.18, size * 0.32],
    aspect: [0.95, 1.25],
    rot: [0, TAU],
    spin: [-9, 9],
    color: ['core', 'accent', 'primary', 'secondary'],
    sizeOver: keys([0, 0.4], [0.07, 1], [0.74, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.05, 1], [0.78, 1], [1, 0]),
    glow: 0.08,
  });

  // 3. Soft contact shadows on the carpet where kernels come down, lying flat on the floor.
  fx.field({
    name: 'shadows',
    space: 'ground',
    flat: true,
    sprite: 'puff',
    count: Math.max(1, Math.round(count * 0.9 * n)),
    at: 0.12,
    emit: 1.1,
    life: [1.35, 1.95],
    from: { shape: 'disc', r: reach * 1.25 },
    speed: [0, 0],
    gravity: 0,
    drag: 0,
    rot: [0, TAU],
    aspect: [1.0, 1.5],
    size: [size * 0.85, size * 1.45],
    sizeOver: keys([0, 0.2], [0.12, 1], [0.66, 1], [1, 0]),
    alpha: 0.32,
    color: 'secondary',
    glow: 0,
  });

  // 4. Carpet lint and dust tufts kicked up on the floor where the kernels land and skip.
  fx.field({
    name: 'lint',
    space: 'ground',
    sprite: 'puff',
    count: Math.max(1, Math.round(dust * n)),
    at: 0.18,
    emit: 1.05,
    life: [0.4, 0.72],
    from: { shape: 'disc', r: reach * 0.95 },
    speed: [0.08, 0.42],
    gravity: 0,
    drag: 1.6,
    rot: [0, TAU],
    spin: [-4.5, 4.5],
    aspect: [1.0, 1.35],
    size: [size * 0.22, size * 0.42],
    sizeOver: keys([0, 0.15], [0.18, 1], [0.68, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 0.95], [0.62, 0.75], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.08,
  });

  // 5. The cushion imprint: a ripple of contact spreading on the carpet where the handful popped.
  fx.shape(ring, {
    name: 'cushion',
    space: 'ground',
    at: 0,
    dur: 0.62,
    pos: [0, 0],
    size: ramp(reach * 0.55, reach * 1.0, ease.outCubic),
    color: 'secondary',
    color2: 'primary',
    alpha: keys([0, 0.65], [0.15, 0.55], [0.7, 0.22], [1, 0]),
    glow: 0.05,
    p: { radius: ramp(0.15, 0.85, ease.outCubic), width: ramp(0.22, 0.03, ease.out), bloom: 0.4 },
  });

  // A soft pop, a sparkle as they spring out and a few light clatters as they settle.
  fx.sound('pop', { at: 0.01, pitch: 1.28, volume: 0.42 });
  fx.sound('sparkle', { at: 0.08, pitch: 1.14, volume: 0.16 });
  for (const at of [0.48, 0.7, 0.92, 1.15]) {
    fx.sound('tick', { at, pitch: 1.05 + at * 0.7, volume: 0.16 - at * 0.06 });
  }
  fx.feel({ shake: 0.07, zoom: 0.015 });
}

export default defineEffect({
  id: 'pickup.popcorn-bounce',
  title: 'Popcorn bouncing across carpet',
  category: 'pickup',
  use: 'Play on the carpet where a spilled handful of popcorn springs up, hops across the floor and settles in a fluffy scatter.',
  find: {
    en: ['popcorn bouncing across carpet', 'popped kernels spill and bounce', 'popcorn scatter on floor', 'fluffy popcorn hops and settles', 'snack spill bounce'],
    zh: ['爆米花弹跳散落地毯', '爆米花蹦跳落地', '爆米花散落地面', '玉米花弹跳翻滚'],
  },
  events: ['item.drop', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  extentMax: 2.6,
  center: [0, 0.15],
  kind: 'debris',
  objects: [],
  params: {
    count: { default: 9, min: 6, max: 11, about: 'Number of popped kernels that spring out and bounce across the carpet.' },
    size: { default: 0.25, min: 0.17, max: 0.33, about: 'Half-size of a popped kernel.' },
    reach: { default: 0.95, min: 0.68, max: 1.3, about: 'How far the kernels scatter across the carpet.' },
    hop: { default: 1, min: 0.65, max: 1.35, about: 'How high the kernels spring on their first pop.' },
    bounce: { default: 0.46, min: 0.28, max: 0.64, about: 'Share of downward speed a kernel keeps when it rebounds off the carpet.' },
    spin: { default: 7, min: 2, max: 12, about: 'Tumble rate of a kernel in radians a second.' },
    crumbs: { default: 16, min: 8, max: 30, about: 'Toasted crumbs and hull bits skipping alongside the kernels.' },
    dust: { default: 14, min: 6, max: 26, about: 'Carpet lint tufts kicked up where the kernels land.' },
  },
  variants: {
    butter: {
      about: 'Golden buttered popcorn with bright crowns and a lighter tumble.',
      colors: ['#ffe08a', '#c9852b', '#fff7d6', '#fffdf2'],
      params: { count: 8, size: 0.27, hop: 1.1, spin: 6 },
    },
    caramel: {
      about: 'Dark caramel-glazed kernels that drop low and settle close with a heavy thump.',
      colors: ['#e8a64e', '#7a3f17', '#ffe0a3', '#fff4dc'],
      params: { count: 7, size: 0.28, bounce: 0.3, hop: 0.8, reach: 0.82, spin: 4, dust: 18 },
    },
    flurry: {
      about: 'A fast flurry of many small kernels skipping far across the carpet.',
      params: { count: 11, size: 0.18, reach: 1.2, hop: 1.15, bounce: 0.56, spin: 11, crumbs: 30, dust: 22 },
    },
    mini: {
      about: 'A tiny compact handful of small kernels hopping a short way.',
      scale: 0.88,
      params: { count: 8, size: 0.2, reach: 0.88, hop: 0.9, spin: 5, crumbs: 12, dust: 10 },
    },
  },
  build(fx) {
    spill(fx, false);
  },
  reduced(fx) {
    spill(fx, true);
  },
});
