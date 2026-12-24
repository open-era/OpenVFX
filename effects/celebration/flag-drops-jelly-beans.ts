import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Param = 'count' | 'size' | 'flutter' | 'beats' | 'cascade' | 'spread' | 'bounce' | 'spin' | 'fly';

/** Whole play, seconds. */
const DURATION = 2.8;
/** The cloth furls into the pole and vanishes at this time, before the play ends. */
const FLAG_END = 2.56;
/** The pole and its foot shadow retract at this time, before the play ends. */
const POLE_END = 2.72;
/** X of the hoist edge beside the pole. */
const X0 = 0.085;
/** Top of the flag cloth and its bottom hem. */
const FLAG_TOP = 2.62;
const HEM_Y = 1.62;
/** Downward pull on the loose beans, units per second squared (scaled by the game's gravity). */
const PULL = 8.8;
/** Horizontal stripes of the flag: role and height in units, top to bottom. */
const STRIPES: readonly { role: Role; h: number; y: number }[] = [
  { role: 'accent', h: 0.30, y: 2.47 },
  { role: 'primary', h: 0.40, y: 2.12 },
  { role: 'secondary', h: 0.24, y: 1.80 },
  { role: 'core', h: 0.06, y: 1.65 },
];
/** The roles the beans are painted with, laid in turn so a colour list shows all of them. */
const BEAN_ROLES: readonly Role[] = ['primary', 'accent', 'secondary'];
/** A slender brass pole on a collar with a ball finial, turned around the up axis. */
const POLE_SOLID = {
  kind: 'lathe' as const, segments: 8,
  profile: [[0.05, 0], [0.05, 2.55], [0.075, 2.59], [0.062, 2.63], [0.11, 2.72], [0.10, 2.80], [0, 2.86]] as const,
} as const;

interface BeanSpec {
  /** Half-width of the bean. */
  r: number;
  /** Place along the hem, 0 at the pole to 1 at the free tip. */
  s: number;
  /** Release time, seconds. */
  t0: number;
  vx: number;
  vy: number;
  vz: number;
  z0: number;
  role: Role;
  phi: number;
  spinV: number;
  tumble: number;
  tumbleV: number;
}

interface Bean {
  active: boolean;
  start: number;
  hit: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  phi: number;
  spinV: number;
  tumble: number;
  tumbleV: number;
  rest: boolean;
}

interface Spill {
  beans: Bean[];
}

/** Build the full and the calm (reduced-motion) play from one body. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { count, size, flutter, beats, cascade, spread, bounce, spin, fly } = fx.p as Record<Param, number>;
  const flatLook = fx.look.solid > 0;
  const amp = flutter * (calm ? 0.32 : 1);
  const phase = fx.rand.range(0, TAU);
  const beatsN = Math.max(1, Math.round(beats));
  const k = TAU * 1.85;

  // The cloth: anchored at the hoist (s = 0), a travelling ripple deepens to the free tip (s = 1), and at the end
  // the whole flag furls back against the pole before it goes.
  const furl = (u: number): number => 1 - ease.inOut(clamp01((u - 0.78) / 0.16));
  const waveZ = (s: number, u: number): number => {
    const env = Math.pow(clamp01(s), 0.9);
    const f = furl(u);
    return amp * env * f * (Math.sin(k * s - TAU * beatsN * u + phase) + 0.3 * Math.sin(1.9 * k * s - 1.55 * TAU * beatsN * u + phase * 1.3)) / 1.3;
  };
  const waveY = (s: number, u: number): number =>
    0.2 * amp * Math.pow(clamp01(s), 1.2) * furl(u) * Math.sin(k * s - TAU * beatsN * u + phase + 0.9);
  const xAt = (s: number, u: number): number => X0 + fly * s * furl(u);

  // 1. The fluttering flag: four horizontal ribbons in space, each a vertical stripe of cloth riding the same
  //    travelling wave in depth, so the bands tile into one rippling surface seen from any angle.
  for (const stripe of STRIPES) {
    fx.ribbon({
      name: 'flag', dur: FLAG_END, segments: 18, taper: () => 1, glow: 0.16, alpha: 1, color: stripe.role,
      width: (u) => stripe.h * 1.03 * furl(u),
      path: (s, u) => [xAt(s, u), stripe.y + waveY(s, u), waveZ(s, u)],
    });
  }
  // A little jelly-bean badge rides the middle of the cloth.
  fx.shape(disc, {
    name: 'flag', dur: FLAG_END, facing: 'upright',
    pos: (u) => [xAt(0.46, u), 2.12 + waveY(0.46, u), waveZ(0.46, u) + 0.025],
    size: [u => 0.27 * furl(u), u => 0.175 * furl(u)],
    rot: (u) => -0.42 + 0.09 * Math.sin(k * 0.46 - TAU * beatsN * u + phase),
    color: 'accent', color2: 'core', glow: 0.2,
    p: { radius: 0.86, hole: -0.1, bloom: 0.3 },
  });

  // 2. The pole: a solid turned post planted on the ground, retracting into the ground as the play ends.
  const poleScale = (u: number): number => 1 - ease.inOut(clamp01((u - 0.88) / 0.12));
  fx.mesh({
    name: 'pole', geometry: POLE_SOLID, dur: POLE_END, pos: [0, 0, 0],
    size: poleScale, variation: 0, spin: 0, gravity: 0, lift: 0, speed: 0,
    color: 'gold', color2: 'secondary', color3: 'core', rim: 0.62, emissive: 0.2, fallback: 'none',
  });
  // Its contact mark on the floor. Flat themes draw it as a solid ink-dark oval; soft styles as a quiet shadow.
  fx.shape(disc, {
    name: 'pole', space: 'ground', dur: POLE_END, pos: [0, 0],
    size: [u => 0.16 * poleScale(u), u => 0.085 * poleScale(u)],
    color: 'dark', color2: 'dark', alpha: flatLook ? 1 : 0.34, glow: 0,
    p: { radius: 0.86, hole: -0.1, bloom: 0.35 },
  });

  // 3. Release plans: fixed once from the play's seed, so the simulation is a pure replay. A pool three deep covers
  //    intensity up to 3; the simulation draws as many as the play's intensity and density ask for.
  const pool = Math.max(6, Math.round(count * 3));
  const specs: BeanSpec[] = [];
  for (let i = 0; i < pool; i += 1) {
    const s = fx.rand.range(0.10, 0.92);
    specs.push({
      r: size * fx.rand.range(0.84, 1.18),
      s,
      t0: 0.42 + cascade * (0.65 * fx.rand.next() + 0.35 * (i / Math.max(1, pool - 1))),
      vx: 0.06 + 0.22 * s + fx.rand.range(0, 0.26),
      vy: fx.rand.range(-0.25, 0.32),
      vz: spread * fx.rand.range(-0.65, 0.65),
      z0: spread * fx.rand.range(-0.22, 0.22),
      role: BEAN_ROLES[i % BEAN_ROLES.length]!,
      phi: fx.rand.angle(),
      spinV: spin * fx.rand.range(0.55, 1.25) * fx.rand.sign(),
      tumble: fx.rand.angle(),
      tumbleV: fx.rand.range(3.5, 8.5) * fx.rand.sign(),
    });
  }
  const showBean = (b: Bean, t: number): number => ease.out(clamp01((t - b.start) / 0.10));

  // The loose jelly beans: released from the waving hem in space, falling and tumbling under the game's gravity and
  // wind, bouncing and rolling to rest on the floor, each with a contact shadow in soft styles.
  fx.sim<Spill>({
    name: 'beans', facing: 'upright',
    init: () => ({
      beans: specs.map(() => ({
        active: false, start: 0, hit: -10, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
        phi: 0, spinV: 0, tumble: 0, tumbleV: 0, rest: false,
      })),
    }),
    step(state, dt, t, _rng, io) {
      const target = Math.min(specs.length, Math.max(1, Math.round(count * io.intensity * io.density)));
      const floorY = io.floor ? io.floor.y : 0;
      const restBounce = io.floor ? io.floor.bounce : bounce;
      const fric = io.floor ? io.floor.friction : 0.35;
      for (let i = 0; i < state.beans.length; i += 1) {
        const b = state.beans[i]!;
        const sp = specs[i]!;
        if (!b.active) {
          if (i < target && t >= sp.t0) {
            const u0 = clamp01(sp.t0 / FLAG_END);
            b.active = true; b.start = t; b.hit = -10; b.rest = false;
            b.x = xAt(sp.s, u0);
            b.y = HEM_Y + waveY(sp.s, u0) + sp.r * 0.15;
            b.z = waveZ(sp.s, u0) + sp.z0;
            b.vx = sp.vx; b.vy = sp.vy; b.vz = sp.vz;
            b.phi = sp.phi; b.spinV = sp.spinV; b.tumble = sp.tumble; b.tumbleV = sp.tumbleV;
          }
        }
        if (b.active) {
          const rh = sp.r * 0.62;
          if (!b.rest) {
            b.vy -= PULL * io.gravity * dt;
            b.vx += io.wind * dt;
            b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
            b.phi += b.spinV * dt; b.tumble += b.tumbleV * dt;
            if (b.y <= floorY + rh && b.vy < 0) {
              b.y = floorY + rh;
              const impact = -b.vy;
              b.hit = t;
              if (impact > 0.8 && restBounce > 0.02) {
                b.vy = impact * restBounce;
                b.vx *= 0.84 - 0.22 * fric;
                b.vz *= 0.86;
                b.spinV *= 0.76; b.tumbleV *= 0.78;
              } else {
                b.vy = 0; b.rest = true;
              }
            }
          } else {
            b.vx += io.wind * 0.3 * dt;
            const spd = Math.hypot(b.vx, b.vz);
            if (spd > 1e-4) {
              const ns = Math.max(0, spd - (2.0 + 4.0 * fric) * dt) / spd;
              b.vx *= ns; b.vz *= ns;
            }
            b.x += b.vx * dt; b.z += b.vz * dt; b.y = floorY + rh;
            b.spinV *= Math.exp(-7 * dt); b.phi += b.spinV * dt;
            b.tumbleV *= Math.exp(-7 * dt); b.tumble += b.tumbleV * dt;
          }
        }
      }
    },
    draw(state, pen, t, io) {
      const floorY = io.floor ? io.floor.y : 0;
      const out = 1 - ease.in(clamp01((t - (DURATION - 0.38)) / 0.38));
      if (out <= 0.001) return;
      if (!flatLook) {
        for (let i = 0; i < state.beans.length; i += 1) {
          const b = state.beans[i]!;
          if (b.active) {
            const sp = specs[i]!;
            const born = showBean(b, t);
            const hfrac = clamp01((b.y - floorY) / 1.65);
            const shS = sp.r * 0.85 * (0.42 + 0.58 * (1 - hfrac)) * born * out;
            const shA = 0.27 * (0.30 + 0.70 * (1 - hfrac)) * born * out;
            if (shS > 0.002 && shA > 0.004) {
              pen.mark({ x: b.x, y: floorY + 0.012, z: b.z, size: shS * 0.5, aspect: 1.95, rot: 0, sprite: 'disc', color: 'dark', alpha: shA, glow: 0 });
            }
          }
        }
      }
      for (let i = 0; i < state.beans.length; i += 1) {
        const b = state.beans[i]!;
        if (b.active) {
          const sp = specs[i]!;
          const born = showBean(b, t);
          const hitAge = Math.max(0, t - b.hit);
          const wob = b.hit > -1 ? Math.exp(-11 * hitAge) * Math.cos(24 * hitAge) : 0;
          const cross = 0.78 + 0.22 * Math.abs(Math.cos(b.tumble));
          const w = sp.r * born * out * cross * (1 + 0.30 * wob);
          if (w > 0.002) {
            const asp = 1.52 * (1 - 0.16 * wob);
            pen.mark({ x: b.x, y: b.y, z: b.z, size: w, aspect: asp, rot: b.phi, sprite: 'disc', color: sp.role, glow: 0.12 });
            const cr = Math.cos(b.phi), sr = Math.sin(b.phi);
            const ux = -0.16 * sp.r * born * out;
            const uy = 0.34 * w;
            pen.mark({
              x: b.x + cr * ux - sr * uy, y: b.y + sr * ux + cr * uy, z: b.z + 0.012,
              size: Math.max(0.003, w * 0.27), aspect: 1.25, rot: b.phi, sprite: 'disc', color: 'core', glow: 0.45,
            });
          }
        }
      }
    },
  });

  // 4. Sugar sparkles shaken loose from the cloth beside the beans, spread through the same volume in space.
  const sparkN = Math.max(4, Math.round(count * 0.9));
  fx.field({
    name: 'sparkles', at: 0.36, dur: 2.0, sprite: 'mote',
    count: sparkN, emit: Math.min(1.0, cascade * 0.75), life: [0.42, 0.82],
    from: { shape: 'box', at: [X0 + fly * 0.5, HEM_Y + 0.06], w: fly * 0.68, h: 0.24 },
    from3d: { shape: 'box', at: [X0 + fly * 0.5, HEM_Y + 0.08, 0], w: fly * 0.68, h: 0.3, d: 0.9 + spread * 0.6 },
    dir: -Math.PI / 2, spread: 1.7, speed: [0.3, 1.0], gravity: 2.4, drag: 1.4,
    size: [0.045, 0.085], sizeOver: keys([0, 0.35], [0.16, 1], [0.72, 0.62], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.74, 0.8], [1, 0]),
    spin: [-3, 3], color: ['core', 'accent', 'primary'], glow: 0.55,
  });

  // 5. Sounds: the cloth snaps in the wind, the beans shake loose, and a few tick as they land.
  fx.sound('whoosh', { at: 0, volume: 0.34, pitch: 1.05 });
  fx.sound('sparkle', { at: 0.38, volume: 0.22, pitch: 1.2 });
  const ticks = Math.min(4, pool);
  for (let j = 0; j < ticks; j += 1) {
    const sp = specs[Math.min(pool - 1, j * 3)]!;
    const fall = Math.sqrt(Math.max(0.05, 2 * (HEM_Y - sp.r * 0.62) / PULL));
    fx.sound('tick', { at: sp.t0 + fall, volume: 0.15, pitch: 0.92 + j * 0.06 });
  }
}

export default defineEffect({
  id: 'celebration.flag-drops-jelly-beans',
  title: 'Fluttering flag drops jelly beans',
  category: 'celebration',
  use: 'Place the pole on the ground at a candy stall or reward moment so a fluttering flag shakes loose a shower of jelly beans.',
  find: {
    en: ['fluttering flag drops jelly beans', 'flag dropping candy beans', 'jelly bean shower from a flag', 'banner shakes loose jelly beans', 'sweet flag candy drop'],
    zh: ['飘动的旗帜掉落果冻豆', '旗帜抖落糖豆', '旗帜掉落软糖', '果冻豆掉落'],
  },
  events: ['reward.big'],
  timing: 'once', duration: DURATION, center: [0.92, 1.44], extent: 1.56, extentMax: 1.9,
  kind: 'debris', objects: ['flag', 'pole'],
  params: {
    count: { default: 14, min: 6, max: 22, about: 'Number of jelly beans the flag shakes loose.' },
    size: { default: 0.13, min: 0.085, max: 0.17, about: 'Half-width of one jelly bean in units.' },
    flutter: { default: 0.42, min: 0.14, max: 0.78, about: 'Depth of the cloth ripple toward the free tip.' },
    beats: { default: 5, min: 2, max: 8, about: 'Whole flap cycles the cloth travels through during the play.' },
    cascade: { default: 0.68, min: 0.25, max: 1, about: 'Seconds over which the beans shake loose from the hem.' },
    spread: { default: 0.55, min: 0.25, max: 0.85, about: 'How widely the drop fans out in depth.' },
    bounce: { default: 0.45, min: 0.15, max: 0.7, about: 'Share of their speed a bean keeps on each bounce.' },
    spin: { default: 5.5, min: 1.5, max: 9.5, about: 'Tumbling speed of the beans in radians per second.' },
    fly: { default: 1.72, min: 1.3, max: 2.15, about: 'Length of the flag from pole to free edge.' },
  },
  variants: {
    berryParade: {
      about: 'A burst of berry-coloured beans shaken loose by a strong, quick flutter.',
      colors: ['#ff4d79', '#b0215f', '#ffd166', '#fff1e0'],
      params: { count: 20, flutter: 0.68, beats: 7, cascade: 0.45, bounce: 0.58 },
    },
    slowHoney: {
      about: 'A lazy, heavy flutter that drops a few large golden beans which barely bounce.',
      colors: ['#ffb347', '#c96a1b', '#ffe9a8', '#fff6da'],
      params: { count: 8, flutter: 0.26, beats: 3, cascade: 0.9, bounce: 0.22, spin: 3, size: 0.145 },
      speed: 0.92,
    },
    tinySprinkle: {
      about: 'Many small cool-toned beans scattering in depth from a brisk fluttering banner.',
      colors: ['#4ad4ff', '#3b64ff', '#ff7cd6', '#f2fbff'],
      params: { size: 0.085, flutter: 0.6, beats: 6, cascade: 0.9, spread: 0.85, bounce: 0.62, spin: 8, fly: 2.05 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
