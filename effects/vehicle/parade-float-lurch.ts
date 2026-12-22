import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Role } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Params = 'stride' | 'lurches' | 'jerk' | 'floatScale' | 'bounce' | 'dust' | 'confetti' | 'skid';
type Solid = Extract<MeshSpec['geometry'], { kind: string }>;

/** Play length in seconds: a whole number of drawings in the stepped themes (30 at 15 fps, 24 at 12 fps). */
const D = 2.0;
/** Share of the play the lurches fill; the short tail lets the dust and confetti settle before the floats leave. */
const SPAN = 0.86;
/** One lurch, as a share of its cycle: windup [0, A], forward yank [A, B], hard stop and settle [B, 1]. */
const A = 0.1;
const B = 0.38;
/** Seconds the lead float's lurches run ahead of the chase float trailing behind it. */
const LAG = 0.07;
/** The hull's pivot sits at axle height: its outline runs from HULL_BOTTOM below the origin to HULL_TOP above it. */
const HULL_BOTTOM = 0.16;
const HULL_TOP = 0.17;
/** Distance between the two floats' centres, per unit of floatScale. */
const SPACING = 1.55;

/** A float's side profile, cut across the lane: a low hull with a raised prow and a stepped deck. Local axes: right, away, up. */
const HULL: Solid = {
  kind: 'extrude',
  outline: [
    [-0.68, -0.16], [0.68, -0.16], [0.84, -0.03], [0.78, 0.11],
    [0.48, 0.16], [0.1, 0.17], [-0.3, 0.19], [-0.56, 0.15], [-0.68, 0.0],
  ],
  depth: 0.68,
  bevel: 0.04,
};

/** The tiered carousel crown turned on the lathe with a ball topper, its origin at the middle of its base. */
const CROWN: Solid = {
  kind: 'lathe',
  profile: [
    [0.38, 0], [0.44, 0.06], [0.42, 0.13], [0.3, 0.16], [0.2, 0.18],
    [0.3, 0.25], [0.3, 0.36], [0.18, 0.4], [0.14, 0.44], [0.2, 0.5],
    [0.18, 0.58], [0.06, 0.62], [0.07, 0.68], [0.03, 0.73], [0, 0.74],
  ],
  segments: 12,
};

const DUST_SIZE = keys([0, 0.1], [0.18, 1], [0.6, 0.88], [1, 0]);

interface Puff {
  birth: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  rot: number;
  spin: number;
  alpha: number;
  color: Role;
}

interface Scrap {
  birth: number;
  life: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  aspect: number;
  rot: number;
  spin: number;
  phase: number;
  color: Role;
}

/** Both versions share one builder; `calm` is reduced motion: the floats glide forward smoothly and nothing shakes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { stride, lurches: rawLurches, jerk, floatScale: rawScale, bounce, dust, confetti, skid } = fx.p;
  const lurches = Math.max(2, Math.min(4, Math.round(rawLurches)));
  const sc = rawScale;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  // The ground shadow takes the game's own colour only when it was recoloured; otherwise it is plain shade.
  const shade: Role = fx.recoloured() || fx.recoloured('shadow', true) ? 'secondary' : 'dark';

  const C = (D * SPAN) / lurches;
  const tail = (1 - B) * C;
  const ringLife = Math.min(0.34, tail * 0.92);
  const travel = stride * lurches;
  const spacing = SPACING * sc;
  const baseX = (i: number): number => -travel / 2 + (i === 1 ? spacing : 0);
  const dly = (i: number): number => (i === 0 ? LAG : 0);

  // A settle window that is zero at both ends of the post-stop tail, so the rocking never jumps at the next lurch.
  const win = (tt: number): number => (tt <= 0 || tt >= tail ? 0 : Math.sin((Math.PI * tt) / tail));
  const surge = (phi: number): number => (phi <= A ? 0 : phi >= B ? 1 : ease.outCubic((phi - A) / (B - A)));
  const glide = (tau: number): number => travel * ease.inOut(clamp01(tau / (D * SPAN)));

  const advanceAt = (tau: number): number => {
    if (tau <= 0) return 0;
    const u = tau / C;
    const kk = Math.min(lurches - 1, Math.floor(u));
    const phi = u - kk;
    if (phi < B) return stride * (kk + surge(phi));
    const tt = (phi - B) * C;
    const kick = calm ? 0 : 0.06 * stride * Math.exp(-6 * tt) * Math.sin(20 * tt) * win(tt);
    return stride * (kk + 1) + kick;
  };
  const advance = (tau: number): number => (calm ? glide(tau) : advanceAt(tau));
  const xAt = (i: number, t: number): number => baseX(i) + advance(t - dly(i));

  const hopAt = (tau: number): number => {
    if (calm) return bounce * 0.12 * Math.sin(Math.PI * clamp01(tau / (D * SPAN)));
    if (tau <= 0) return 0;
    const u = tau / C;
    const kk = Math.min(lurches - 1, Math.floor(u));
    const phi = u - kk;
    if (phi < B) return 0;
    const tt = (phi - B) * C;
    return bounce * 1.8 * Math.exp(-4 * tt) * Math.abs(Math.sin(14 * tt)) * win(tt);
  };

  const tiltAt = (tau: number): number => {
    if (calm) return 0.02 * jerk * Math.sin(Math.PI * clamp01(tau / (D * SPAN)));
    if (tau <= 0) return 0;
    const u = tau / C;
    const kk = Math.min(lurches - 1, Math.floor(u));
    const phi = u - kk;
    if (phi < A) return -0.09 * jerk * Math.sin((Math.PI * phi) / A);
    if (phi < B) return -0.16 * jerk * Math.sin((Math.PI * (phi - A)) / (B - A));
    const tt = (phi - B) * C;
    return 0.55 * jerk * Math.exp(-4 * tt) * Math.sin(13 * tt) * win(tt);
  };

  const pulseAt = (tau: number): number => {
    if (calm) {
      const p = tau / (D * SPAN);
      return p >= 1 ? -1 : Math.max(0, p);
    }
    if (tau <= B * C) return -1;
    const u = tau / C;
    const kk = Math.min(lurches - 1, Math.floor(u));
    const phi = u - kk;
    if (phi < B) return -1;
    const p = ((phi - B) * C) / ringLife;
    return p >= 1 ? -1 : p;
  };

  // Leave cleanly: soft themes fade alpha and flat ones shrink, all finishing before the last drawing; the floor marks
  // always shrink, so their glow has nothing left to trace.
  const endK = (u: number): number => 1 - ease.in(clamp01((u - 0.8) / 0.15));
  const shrink = (u: number): number => Math.max(0.001, endK(u));
  const sizeClose = (u: number): number => (flat ? shrink(u) : 1);
  const fadeClose = (u: number): number => (flat ? 1 : endK(u));

  // ---- 1. Contact shadows lying on the ground under each float, sliding along with it.
  for (let i = 0; i < 2; i += 1) {
    fx.shape(disc, {
      name: 'shadow',
      space: 'ground',
      dur: D,
      pos: (u: number): [number, number] => [xAt(i, u * D) + 0.05 * sc, 0],
      size: [(u: number): number => 0.88 * sc * shrink(u), (u: number): number => 0.3 * sc * shrink(u)],
      color: shade,
      color2: shade,
      alpha: (u: number): number => 0.52 * fadeClose(u),
      glow: 0,
      p: { radius: 0.86, hole: -0.2, bloom: 0 },
    });
  }

  // ---- 2. Scuff rings on the ground that burst outward under each float as it slams to a stop.
  for (let i = 0; i < 2; i += 1) {
    fx.shape(ring, {
      name: 'skid',
      space: 'ground',
      dur: D,
      pos: (u: number): [number, number] => [xAt(i, u * D) + 0.06 * sc, 0],
      size: [(u: number): number => 1.24 * sc * skid * shrink(u), (u: number): number => 0.46 * sc * skid * shrink(u)],
      color: 'accent',
      color2: 'primary',
      alpha: 1,
      glow: soft ? 0.5 : 0,
      p: {
        radius: (u: number): number => {
          const p = pulseAt(u * D);
          return p < 0 ? 0.18 : 0.18 + 0.74 * ease.outCubic(clamp01(p));
        },
        width: (u: number): number => {
          const p = pulseAt(u * D);
          return p < 0 ? 0 : (flat ? 0.15 : 0.11) * (1 - clamp01(p)) ** 1.3;
        },
        bloom: 0.8,
      },
    });
  }

  // ---- 3. The two floats themselves: solid extruded hulls with lathe-turned crowns, standing on the ground.
  for (let i = 0; i < 2; i += 1) {
    const xPos = (u: number): number => xAt(i, u * D);
    const hop = (u: number): number => hopAt(u * D - dly(i));
    const tilt = (u: number): number => tiltAt(u * D - dly(i));
    fx.mesh({
      name: 'float',
      geometry: HULL,
      size: (u: number): number => sc * sizeClose(u),
      pos: (u: number): [number, number, number] => [xPos(u), 0, HULL_BOTTOM * sc + hop(u)],
      variation: 0,
      spin: 0,
      rot: 0,
      tilt,
      alpha: fadeClose,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      rim: 0.5,
      emissive: 0.1,
      fallback: 'none',
    });
    fx.mesh({
      name: 'float',
      geometry: CROWN,
      size: (u: number): number => sc * sizeClose(u),
      pos: (u: number): [number, number, number] => [xPos(u) + 0.05 * sc, 0, (HULL_BOTTOM + HULL_TOP) * sc + hop(u)],
      variation: 0,
      spin: 0,
      rot: 0,
      tilt,
      alpha: fadeClose,
      color: 'accent',
      color2: 'primary',
      color3: 'core',
      rim: 0.55,
      emissive: 0.14,
      fallback: 'none',
    });
  }

  // ---- 4. Dust kicked up around the wheels at every stop, billowing out in space and drifting back.
  const dustCount = Math.max(1, Math.round(dust * n * (calm ? 0.5 : 1)));
  const dustRoles: readonly Role[] = ['primary', 'accent', 'secondary', 'core'];
  fx.sim({
    name: 'dust',
    facing: 'upright',
    init(rng) {
      const out: Puff[] = [];
      const speedK = k * (calm ? 0.45 : 1);
      for (let i = 0; i < dustCount; i += 1) {
        const li = i % lurches;
        const fi = Math.floor(i / lurches) % 2;
        const born = calm
          ? ((i + rng.range(0.1, 0.9)) / dustCount) * D * SPAN * 0.9
          : (li + B) * C + dly(fi) + rng.range(-0.02, 0.07);
        const birth = Math.max(0.02, born);
        const maxLife = D - 0.09 - birth;
        const life = Math.max(0.16, Math.min(rng.range(0.34, 0.66), maxLife));
        out.push({
          birth,
          life,
          x: xAt(fi, birth) + rng.range(-0.64, 0.28) * sc,
          y: rng.range(0.04, 0.14) * sc,
          z: rng.range(-0.44, 0.44) * sc,
          vx: rng.range(-1.5, 0.4) * speedK,
          vy: rng.range(0.35, 1.0) * speedK,
          vz: rng.range(-0.4, 0.4) * speedK,
          size: rng.range(0.18, 0.32) * sc * (pixel ? 1.1 : 1),
          rot: rng.range(0, TAU),
          spin: rng.range(-1.6, 1.6) * (calm ? 0.2 : 1),
          alpha: rng.range(0.8, 1),
          color: dustRoles[i % 4]!,
        });
      }
      return out;
    },
    step(puffs, dt, t, _rng, io) {
      for (const q of puffs) {
        const age = t - q.birth;
        if (age > 0 && age < q.life) {
          const damp = Math.exp(-2.2 * dt);
          q.vx = q.vx * damp + io.wind * dt * 0.5;
          q.vz *= damp;
          q.vy = q.vy * damp - 0.9 * io.gravity * dt;
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          q.z += q.vz * dt;
          if (q.y < 0.02) {
            q.y = 0.02;
            q.vy = 0;
          }
        }
      }
    },
    draw(puffs, pen, t, io) {
      const shown = Math.round(puffs.length * io.density);
      for (let i = 0; i < shown; i += 1) {
        const q = puffs[i]!;
        const age = t - q.birth;
        if (age > 0 && age < q.life) {
          const u = age / q.life;
          const size = q.size * Math.min(1, age * 14) * DUST_SIZE(u);
          if (size > 0.001) {
            const alpha = flat ? 1 : q.alpha * Math.min(1, u * 7) * (1 - u * u);
            pen.mark({
              x: q.x,
              y: q.y,
              z: q.z,
              size,
              sprite: 'puff',
              color: q.color,
              alpha,
              rot: q.rot + q.spin * age,
              aspect: 0.9,
              glow: soft ? 0.5 : 0,
            });
          }
        }
      }
    },
  });

  // ---- 5. Confetti and streamer scraps shaken loose at every stop, tumbling down under real gravity.
  const confCount = Math.max(1, Math.round(confetti * n * (calm ? 0.5 : 1)));
  const confRoles: readonly Role[] = ['primary', 'accent', 'core', 'secondary'];
  fx.sim({
    name: 'confetti',
    facing: 'upright',
    init(rng) {
      const out: Scrap[] = [];
      const speedK = k * (calm ? 0.35 : 1);
      for (let i = 0; i < confCount; i += 1) {
        const li = i % lurches;
        const fi = Math.floor(i / lurches) % 2;
        const born = calm
          ? ((i + rng.range(0.1, 0.9)) / confCount) * D * SPAN * 0.85
          : (li + B) * C + dly(fi) + rng.range(-0.02, 0.09);
        const birth = Math.max(0.02, born);
        const maxLife = D - 0.1 - birth;
        const life = Math.max(0.18, Math.min(rng.range(0.42, 0.64), maxLife));
        out.push({
          birth,
          life,
          x: xAt(fi, birth) + 0.05 * sc + rng.range(-0.42, 0.46) * sc,
          y: rng.range(0.34, 1.0) * sc,
          z: rng.range(-0.34, 0.34) * sc,
          vx: rng.range(-0.35, 1.35) * speedK,
          vy: rng.range(0.9, 2.3) * speedK,
          vz: rng.range(-0.5, 0.5) * speedK,
          size: rng.range(0.085, 0.15) * sc,
          aspect: rng.range(1.6, 2.6),
          rot: rng.range(0, TAU),
          spin: rng.range(-8, 8) * (calm ? 0.12 : 1),
          phase: rng.range(0, TAU),
          color: confRoles[i % 4]!,
        });
      }
      return out;
    },
    step(scraps, dt, t, _rng, io) {
      for (const q of scraps) {
        const age = t - q.birth;
        if (age > 0 && age < q.life) {
          const damp = Math.exp(-1.3 * dt);
          q.vx = q.vx * damp + io.wind * dt;
          q.vz *= damp;
          q.vy = q.vy * damp - 4.4 * io.gravity * dt;
          const sway = calm ? 0.1 : 1;
          q.x += (q.vx + Math.sin(q.phase + age * 6.5) * 0.38 * sway) * dt;
          q.y += q.vy * dt;
          q.z += (q.vz + Math.cos(q.phase + age * 5.1) * 0.28 * sway) * dt;
          const fy = io.floor ? io.floor.y + 0.03 : 0.05;
          if (q.y < fy) {
            q.y = fy;
            q.vy = io.floor ? Math.abs(q.vy) * io.floor.bounce : 0;
            q.vx *= io.floor ? 1 - io.floor.friction : 0.6;
            q.vz *= io.floor ? 1 - io.floor.friction : 0.6;
          }
        }
      }
    },
    draw(scraps, pen, t, io) {
      const shown = Math.round(scraps.length * io.density);
      for (let i = 0; i < shown; i += 1) {
        const q = scraps[i]!;
        const age = t - q.birth;
        if (age > 0 && age < q.life) {
          const u = age / q.life;
          const size = q.size * Math.min(1, u * 12) * (1 - ease.in(clamp01((u - 0.68) / 0.32)));
          if (size > 0.001) {
            const alpha = flat ? 1 : Math.min(1, u * 8) * (1 - ease.in(clamp01((u - 0.5) / 0.5)));
            pen.mark({
              x: q.x,
              y: q.y,
              z: q.z,
              size,
              sprite: 'shard',
              color: q.color,
              alpha,
              rot: q.rot + q.spin * age,
              aspect: q.aspect,
              glow: soft ? 0.8 : 0.08,
            });
          }
        }
      }
    },
  });

  // ---- 6. Sounds and camera feel: one whoosh and one thump per lurch, a small sparkle as the dust settles.
  for (let li = 0; li < lurches; li += 1) {
    fx.sound('whoosh', { at: li * C + A * C, pitch: 0.68 + 0.07 * li, volume: 0.36 });
    fx.sound('step', { at: li * C + B * C, pitch: 0.6 + 0.05 * li, volume: 0.32 });
    if (!calm) fx.feel({ at: li * C + B * C, shake: 0.05 + 0.04 * jerk });
  }
  fx.sound('sparkle', { at: (lurches - 1 + B) * C + 0.28, volume: 0.3 });
}

export default defineEffect({
  id: 'vehicle.parade-float-lurch',
  title: 'Lurching parade float',
  category: 'vehicle',
  use: 'A pair of parade floats lurches forward in jerky stop-and-go surges, pitching and hopping at each halt with dust and confetti; play it at road level ahead of the parade when the floats start moving.',
  find: {
    en: [
      'parade floats jerking forward',
      'parade float lurching forward',
      'float jerking forward',
      'lurching parade float',
      'parade float stop and go',
      'carnival float lurch',
      'festival float jerks',
      'parade float convoy',
    ],
    zh: ['花车向前猛冲', '巡游花车颠簸前行', '花车顿挫前进', '游行彩车向前窜动', '花车走走停停'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: D,
  extent: 3.0,
  extentMax: 4.6,
  center: [0.75, 0.85],
  elemental: true,
  kind: 'jolt',
  objects: ['float'],
  params: {
    stride: { default: 0.62, min: 0.34, max: 0.86, about: 'Distance in units each float lurches forward on every jerk.' },
    lurches: { default: 3, min: 2, max: 4, about: 'Whole forward jerks in the play; more is a busier stop-and-go.' },
    jerk: { default: 0.75, min: 0.25, max: 1, about: 'How hard the floats pitch and rock as they are yanked and halted; 1 is the wildest.' },
    floatScale: { default: 1, min: 0.75, max: 1.3, about: 'Overall size of the two floats and their tiered crowns.' },
    bounce: { default: 0.16, min: 0.06, max: 0.3, about: 'How high in units a float hops on its suspension as it slams to a stop.' },
    dust: { default: 16, min: 4, max: 36, about: 'Dust puffs kicked up at the stops across the play.' },
    confetti: { default: 18, min: 4, max: 40, about: 'Scraps of confetti shaken off the floats across the play.' },
    skid: { default: 1, min: 0.45, max: 1.7, about: 'Spread of the scuff rings the floats leave on the ground at each stop.' },
  },
  variants: {
    grand: {
      about: 'A grand festival pair in green, gold and blue lurching in four long strides with a storm of confetti and dust.',
      colors: ['#00a859', '#ffd400', '#1e56d6', '#fff6c8'],
      params: { stride: 0.78, lurches: 4, floatScale: 1.22, bounce: 0.22, dust: 28, confetti: 34, jerk: 0.9 },
    },
    mini: {
      about: 'A pair of small toy floats with short quick jerks and only a little dust, for a distant street.',
      scale: 0.8,
      params: { floatScale: 0.85, stride: 0.42, lurches: 2, dust: 10, confetti: 12, bounce: 0.12 },
      volume: 0.65,
      shake: 0.4,
    },
    heavy: {
      about: 'A slow, heavy float that pitches hard and hops on its suspension at every stop, throwing thick dust.',
      params: { stride: 0.55, lurches: 2, jerk: 1, bounce: 0.3, dust: 34, confetti: 10, floatScale: 1.15 },
      speed: 0.8,
      pitch: 0.85,
    },
    night: {
      about: 'A glowing night-parade pair in violet, cyan and lime with bright shimmering confetti.',
      colors: ['#7c3aed', '#06b6d4', '#a3e635', '#ecfeff'],
      glow: 1.4,
      params: { confetti: 30, dust: 12, bounce: 0.2 },
    },
    stopGo: {
      about: 'A stop-and-go float taking four short sharp tugs forward with little pitch and quick dust puffs.',
      params: { lurches: 4, stride: 0.38, jerk: 0.5, bounce: 0.1, dust: 20 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
