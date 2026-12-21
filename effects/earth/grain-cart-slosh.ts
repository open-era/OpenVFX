import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, RngLike } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { grainCart } from '../../shapes/grain-cart.ts';

type Params = 'rock' | 'jostle' | 'kernels' | 'grainSize' | 'spill' | 'dust' | 'glints';

const DUR = 2;
const RELEASE = 0.7;

// Cart geometry in effect units: x right, y up, z depth.
const WHEEL_R = 0.46;
const WHEEL_Z = 0.52;
const BED_Z = 0.98;
const BED_HALF = 0.86;
const SHAFT_LEN = 0.54;
const FLOOR = 0.19; // bearing surface of the grain above the bed centre line
const S_MAX = 0.8; // half length the grain rolls in
const RIM_H = 0.26; // height above the floor at which piled grain rolls over an end
const GRAV = 9.5;
// Three depth lanes of grain, colliding as circles in the (along, height) plane of the bed.
const LANES = 3;
const LANE_Z = [-0.155, 0, 0.155] as const;

interface Kernel {
  lane: number;
  s: number;
  d: number;
  h: number;
  vs: number;
  vd: number;
  vh: number;
  r: number;
  rot: number;
  spin: number;
  jump: number;
  gold: number;
}

interface Spill {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  spin: number;
  r: number;
  age: number;
  life: number;
  gold: number;
}

interface State {
  k: Kernel[];
  sp: Spill[];
  n: number;
  order: Kernel[];
}

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const rock = p.rock * (calm ? 0.45 : 1);
  const jostle = p.jostle * (calm ? 0.3 : 1);
  const spillAmt = p.spill * (calm ? 0.6 : 1);
  const rBase = p.grainSize;
  const kCount = Math.max(1, Math.round(p.kernels * fx.intensity));
  const dustRate = Math.max(1, Math.round(p.dust * fx.intensity));
  const glintRate = Math.max(1, Math.round(p.glints * fx.intensity));
  const spin0 = fx.rand.angle();
  const soft = fx.look.edge > 0.2;
  const close = { size: (u: number): number => 1 - u };

  const w = TAU / DUR;
  const pitchAt = (t: number): number => rock * (Math.sin(w * t) + 0.31 * Math.sin(2 * w * t + 1.02));
  const rollAt = (t: number): number => rock * 0.45 * Math.sin(w * t + 0.85);
  const tiltP = (u: number): number => pitchAt(u * DUR);

  // ---- ground shadow under the cart ----
  fx.shape(disc, {
    name: 'shadow', space: 'ground', pos: [0, 0], size: [1.16, 0.42], color: 'dark', color2: 'dark',
    alpha: 0.34, glow: 0, p: { radius: 0.96, hole: -0.1, bloom: 0 }, close,
  });

  // ---- the cart: two wheels on one axle, two fat log planks, two raised side rails and two shafts ----
  const cartMat = {
    color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const,
    rim: 0.55, emissive: 0.06, variation: 0,
  };
  fx.mesh({
    name: 'cart', geometry: 'ring3', pos: [0, 0, WHEEL_R], radius: WHEEL_Z, rot: Math.PI / 2, tilt: Math.PI / 2,
    size: WHEEL_R, ...cartMat, rim: 0.62, emissive: 0.05,
    close,
    fallback: {
      shape: grainCart,
      spec: {
        pos: [-0.24, 0.63], size: [1.15, 1.15], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { tilt: tiltP, spin: (u: number) => spin0 + TAU * u }, close,
      },
    },
  });
  for (const z of [-0.11, 0.11]) {
    fx.mesh({
      name: 'cart', geometry: 'column', pos: [0, z, BED_Z], rot: 0, tilt: (u: number) => Math.PI / 2 + tiltP(u),
      size: BED_HALF, ...cartMat, color: 'secondary', rim: 0.45, fallback: 'none', close,
    });
    fx.mesh({
      name: 'cart', geometry: 'column', pos: [0, z, BED_Z], rot: Math.PI, tilt: (u: number) => Math.PI / 2 - tiltP(u),
      size: BED_HALF, ...cartMat, color: 'secondary', rim: 0.45, fallback: 'none', close,
    });
  }
  // Raised side rails: two logs set outside the bed, holding the grain in the trough.
  for (const z of [-0.31, 0.31]) {
    fx.mesh({
      name: 'cart', geometry: 'column', pos: [0, z, BED_Z + 0.1], rot: 0, tilt: (u: number) => Math.PI / 2 + tiltP(u),
      size: BED_HALF, ...cartMat, color: 'accent', rim: 0.68, fallback: 'none', close,
    });
    fx.mesh({
      name: 'cart', geometry: 'column', pos: [0, z, BED_Z + 0.1], rot: Math.PI, tilt: (u: number) => Math.PI / 2 - tiltP(u),
      size: BED_HALF, ...cartMat, color: 'accent', rim: 0.68, fallback: 'none', close,
    });
  }
  for (const z of [-0.16, 0.16]) {
    fx.mesh({
      name: 'cart', geometry: 'column', pos: [-BED_HALF * 0.88, z, BED_Z - 0.07], rot: Math.PI,
      tilt: (u: number) => Math.PI / 2 - tiltP(u) - 0.07, size: SHAFT_LEN, ...cartMat, color: 'secondary',
      rim: 0.5, fallback: 'none', close,
    });
  }

  // ---- golden kernels: a stepped granular sim in the rocking bed ----
  const init = (rng: RngLike): State => {
    const k: Kernel[] = [];
    for (let i = 0; i < kCount; i += 1) {
      const r = rBase * rng.range(0.82, 1.18);
      k.push({
        lane: i % LANES, s: rng.range(-S_MAX + r, S_MAX - r), d: rng.range(-0.04, 0.04),
        h: r + rng.range(0, 0.4), vs: 0, vd: 0, vh: 0, r, rot: rng.angle(), spin: rng.range(-1.5, 1.5),
        jump: rng.range(0.55, 1.2), gold: rng.next() < 0.85 ? 1 : 0,
      });
    }
    return { k, sp: [], n: 0, order: k.slice() };
  };

  const step = (st: State, dt: number, t: number, rng: RngLike, io: { gravity: number; wind: number; stopped: boolean }): void => {
    st.n += 1;
    const jolt = st.n % 30 === 0;
    const phi = pitchAt(t);
    const rl = rollAt(t);
    const g = io.gravity;
    const as = GRAV * Math.sin(phi) * g + io.wind;
    const ad = -GRAV * Math.sin(rl) * g;
    const hop = 2.2 * jostle;
    const ks = st.k;
    const drift = Math.exp(-0.35 * dt);
    for (const q of ks) {
      q.vs += as * dt;
      q.vh -= GRAV * g * dt;
      q.vd += ad * dt;
      if (jolt && hop > 0 && q.h <= q.r + 0.09) q.vh += hop * q.jump;
      q.vs *= drift;
      q.s += q.vs * dt;
      q.h += q.vh * dt;
      q.d += q.vd * dt;
      q.rot += (q.vs / Math.max(0.02, q.r)) * dt * 0.7 + q.spin * dt * 0.3;
      if (q.h < q.r) {
        q.h = q.r;
        if (q.vh < 0) q.vh = q.vh < -0.35 ? -q.vh * 0.18 : 0;
        q.vs *= Math.exp(-3 * dt);
      }
      const sm = S_MAX - q.r;
      if (q.s > sm) { q.s = sm; if (q.vs > 0) q.vs *= -0.2; }
      else if (q.s < -sm) { q.s = -sm; if (q.vs < 0) q.vs *= -0.2; }
      q.vd *= Math.exp(-2.4 * dt);
      if (q.d > 0.045) { q.d = 0.045; q.vd = 0; }
      else if (q.d < -0.045) { q.d = -0.045; q.vd = 0; }
    }

    // Granular collisions within each depth lane: circles in the (s, h) plane, sorted along s.
    let rMax = 0;
    for (const q of ks) if (q.r > rMax) rMax = q.r;
    const order = st.order;
    order.sort((a, b) => a.s - b.s);
    for (let i = 0; i < order.length; i += 1) {
      const a = order[i]!;
      for (let j = i + 1; j < order.length && order[j]!.s - a.s <= rMax * 2; j += 1) {
        const b = order[j]!;
        if (a.lane === b.lane) {
          let dx = b.s - a.s;
          let dy = b.h - a.h;
          const rs = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 < rs * rs) {
            let dist = Math.sqrt(d2);
            if (dist < 1e-5) { dx = 0.002; dy = 0; dist = 0.002; }
            const nx = dx / dist;
            const ny = dy / dist;
            const pen = (rs - dist) * 0.425;
            a.s -= nx * pen;
            a.h -= ny * pen;
            b.s += nx * pen;
            b.h += ny * pen;
            const vn = (b.vs - a.vs) * nx + (b.vh - a.vh) * ny;
            if (vn < 0) {
              const imp = -1.12 * vn * 0.5;
              a.vs -= nx * imp;
              a.vh -= ny * imp;
              b.vs += nx * imp;
              b.vh += ny * imp;
            }
          }
        }
      }
    }
    for (const q of ks) {
      if (q.h < q.r) q.h = q.r;
      const sm = S_MAX - q.r;
      if (q.s > sm) q.s = sm;
      else if (q.s < -sm) q.s = -sm;
    }

    // Grain above the rim at the low end rolls over the edge, becomes a bouncing spill, and is recycled.
    if (!io.stopped && spillAmt > 0) {
      const cp = Math.cos(phi), sp = Math.sin(phi), cr = Math.cos(rl), sr = Math.sin(rl);
      const down = Math.sin(phi) >= 0 ? 1 : -1;
      for (const q of ks) {
        if (Math.abs(q.s) >= S_MAX - q.r - 0.03 && Math.sign(q.s) === down && q.h - q.r >= RIM_H && rng.next() <= spillAmt * 0.2) {
          const dAbs = LANE_Z[q.lane]! + q.d;
          const yRel = FLOOR + q.h;
          const y1 = yRel * cr + dAbs * sr;
          const z1 = dAbs * cr - yRel * sr;
          const sgn = Math.sign(q.s) || down;
          st.sp.push({
            x: q.s * cp + y1 * sp, y: BED_Z - q.s * sp + y1 * cp, z: z1,
            vx: sgn * (0.45 + 0.5 * spillAmt + rng.range(0, 0.45)), vy: 0.25 + 0.35 * spillAmt + rng.range(0, 0.35),
            vz: (dAbs / 0.23) * 0.3 + rng.range(-0.2, 0.2),
            rot: q.rot, spin: rng.range(-7, 7), r: q.r, age: 0, life: rng.range(0.5, 0.8), gold: q.gold,
          });
          q.s = -sgn * rng.range(S_MAX * 0.3, S_MAX * 0.9);
          q.h = q.r + rng.range(0.1, 0.45);
          q.vs = 0;
          q.vd = 0;
          q.vh = 0;
        }
      }
    }

    if (st.sp.length) {
      for (const e of st.sp) {
        e.age += dt;
        e.vx += io.wind * dt;
        e.vy -= GRAV * g * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.z += e.vz * dt;
        e.rot += e.spin * dt;
        if (e.y < e.r) {
          e.y = e.r;
          if (e.vy < 0) e.vy = -e.vy * 0.34;
          if (Math.abs(e.vy) < 0.3) e.vy = 0;
          e.vx *= 0.7;
          e.vz *= 0.7;
        }
        if (e.y <= e.r + 0.002 && e.vy === 0) {
          e.rot += (e.vx / e.r) * dt * 0.6;
          const fr = Math.exp(-2.4 * dt);
          e.vx *= fr;
          e.vz *= fr;
        }
      }
      st.sp = st.sp.filter((e) => e.age < e.life);
    }
  };

  const draw = (st: State, pen: { mark(m: Record<string, unknown>): void }, t: number, io: { density: number }): void => {
    const phi = pitchAt(t);
    const rl = rollAt(t);
    const cp = Math.cos(phi), sp = Math.sin(phi), cr = Math.cos(rl), sr = Math.sin(rl);
    const vis = Math.min(st.k.length, Math.round(st.k.length * io.density));
    for (let i = 0; i < vis; i += 1) {
      const q = st.k[i]!;
      const dAbs = LANE_Z[q.lane]! + q.d;
      const yRel = FLOOR + q.h;
      const y1 = yRel * cr + dAbs * sr;
      const z1 = dAbs * cr - yRel * sr;
      const x = q.s * cp + y1 * sp;
      const y = BED_Z - q.s * sp + y1 * cp;
      pen.mark({ sprite: 'disc', x, y, z: z1, size: q.r, aspect: 1.28, rot: q.rot, color: q.gold ? 'gold' : 'core', glow: 0.08 });
      pen.mark({
        sprite: 'disc', x: x + Math.cos(q.rot) * q.r * 0.34, y: y + Math.sin(q.rot) * q.r * 0.34, z: z1 + 0.012,
        size: q.r * 0.24, aspect: 3, rot: q.rot, color: 'core', glow: 0.35,
      });
    }
    for (const e of st.sp) {
      const r = e.r * clamp01((e.life - e.age) / 0.16);
      if (r > 0.001) {
        pen.mark({ sprite: 'disc', x: e.x, y: e.y, z: e.z, size: r, aspect: 1.28, rot: e.rot, color: e.gold ? 'gold' : 'core', glow: 0.08 });
        pen.mark({
          sprite: 'disc', x: e.x + Math.cos(e.rot) * r * 0.34, y: e.y + Math.sin(e.rot) * r * 0.34, z: e.z + 0.012,
          size: r * 0.24, aspect: 3, rot: e.rot, color: 'core', glow: 0.35,
        });
      }
    }
  };

  fx.sim<State>({ name: 'kernels', init, step, draw });

  // ---- dust puffs kicked up from the road under the rocking wheels ----
  fx.field({
    name: 'dust', sprite: 'puff', rate: dustRate, life: [0.5, 1],
    from3d: { shape: 'box', w: 1.7, h: 0.07, d: 0.6, at: [0, 0.1, 0] },
    speed: [0.2, 0.72], drag: 2, gravity: -0.32,
    size: [0.13, 0.25], aspect: [0.85, 1.35], rot: [0, TAU], spin: [-0.9, 0.9],
    sizeOver: keys([0, 0.3], [0.14, 0.85], [0.55, 1], [1, 1.28]),
    alphaOver: keys([0, 0], [0.16, 0.7], [0.6, 0.45], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: 0.04,
  });

  // ---- golden chaff glints catching the light off the sliding heap ----
  fx.field({
    name: 'glints', sprite: 'mote', rate: glintRate, life: [0.5, 1],
    from3d: { shape: 'box', w: 1.05, h: 0.22, d: 0.32, at: [0, BED_Z + 0.45, 0] },
    dir: Math.PI / 2, spread: 1.1, tilt: 0.5, speed: [0.12, 0.42], drag: 1, gravity: -0.12,
    size: [0.03, 0.055], aspect: [1.1, 2.4], rot: [0, TAU], spin: [-2.2, 2.2],
    sizeOver: keys([0, 0.3], [0.22, 1], [0.65, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.55, 0.8], [1, 0]),
    color: ['core', 'gold', 'accent'], glow: soft ? 0.85 : 0.7,
  });

  fx.sound('rain', { loop: true, pitch: 0.72, volume: 0.26 });
}

export default defineEffect({
  id: 'earth.grain-cart-slosh',
  title: 'Golden grain sloshing in a moving cart',
  category: 'earth',
  kind: 'grains',
  objects: ['cart'],
  use: 'Play on a wooden grain cart rolling down a rutted road while its load of golden kernels rolls back and forth and spills off the low end.',
  find: {
    en: [
      'golden grain sloshing in a cart',
      'grain rolling in a moving cart',
      'kernels sloshing in a cart bed',
      'spilled grain rolling in a cart',
      'grain tumbling back and forth in a cart',
      'cart full of shifting wheat',
    ],
    zh: ['金色谷粒在车里晃动', '马车里谷粒来回滚动', '谷子车晃动', '粮车撒落谷粒', '麦粒在车斗里晃', '车上的谷堆滑动'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DUR,
  release: RELEASE,
  attack: 0,
  extent: 1.75,
  extentMax: 2.15,
  center: [0, 0.8],
  params: {
    rock: { default: 0.085, min: 0.04, max: 0.14, about: 'Rocking pitch of the cart bed in radians.' },
    jostle: { default: 0.55, min: 0, max: 1, about: 'How hard the cart jolts the grain upward; 0 for a smooth roll.' },
    kernels: { default: 114, min: 60, max: 150, about: 'Number of golden kernels rolling in the cart.' },
    grainSize: { default: 0.062, min: 0.046, max: 0.074, about: 'Half width of one kernel in units.' },
    spill: { default: 0.55, min: 0.15, max: 1, about: 'How readily grain rolls over the cart ends and bounces on the ground.' },
    dust: { default: 9, min: 3, max: 20, about: 'Dust puffs raised along the road each second.' },
    glints: { default: 8, min: 4, max: 24, about: 'Golden chaff glints drifting off the heap each second.' },
  },
  variants: {
    heavyLoad: {
      about: 'A dense load of big golden kernels sloshes slowly and spills heavily off the ends.',
      colors: ['#f6c445', '#a2661f', '#ffe083', '#fff5d1'],
      speed: 0.82,
      params: { grainSize: 0.072, kernels: 126, rock: 0.11, jostle: 0.4, spill: 0.9, dust: 14, glints: 10 },
    },
    quickJog: {
      about: 'A fast jolting cart shakes small kernels hard with little spill and a dusty road.',
      speed: 1.25,
      params: { rock: 0.14, jostle: 0.95, grainSize: 0.05, kernels: 144, spill: 0.3, dust: 18, glints: 22 },
    },
    millet: {
      about: 'A fine dense heap of millet grains rolls gently with faint dust and scarce glints.',
      colors: ['#ffe08a', '#b58a3a', '#fff2b8', '#fffbe9'],
      scale: 0.94,
      params: { grainSize: 0.046, kernels: 150, rock: 0.055, jostle: 0.35, spill: 0.22, dust: 3, glints: 6 },
    },
    goldRush: {
      about: 'A tipping cart throws a rich spill of golden kernels that bounce across the road.',
      colors: ['#ffd24a', '#8a521a', '#ffe9a0', '#fff8dc'],
      params: { rock: 0.13, jostle: 0.7, grainSize: 0.07, kernels: 138, spill: 1, dust: 16, glints: 20 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
