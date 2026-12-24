import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Pen, Role, RngLike, SimIo } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { maneBlaze, maneRuff } from '../../shapes/mane-blaze.ts';

type Params = 'mane' | 'flame' | 'curl' | 'locks' | 'travel' | 'embers' | 'smoke' | 'flare';

/** Whole play length in seconds. */
const DUR = 2.8;
/** Seconds until the crown catches fire. */
const IGNITE = 0.15;
/** Seconds when the blaze starts to die down. */
const FADE = 2.15;
/** Direction straight up, in radians. */
const UP = Math.PI / 2;

const smooth01 = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Fire front progress 0..1 along the mane, from crown to chin. */
const frontAt = (t: number, travel: number): number => ease.smooth(clamp01((t - IGNITE) / travel));

/** Angle from the crown in radians (0 at the crown, PI at the chin) where the fire front currently sits. */
const frontPhiAt = (t: number, travel: number): number => -0.45 + 4.55 * frontAt(t, travel);

/** World-space radius of the outer lock tips at angle `phi` from the crown. */
const maneRadius = (phi: number, mane: number): number => mane * (1.10 + 0.36 * Math.sin(phi * 0.5) - 0.04 * Math.sin(phi));

/** Three layered upright ruff slices at different depths give the mane thickness in the scene. */
const SLICES = [
  { z: -0.34, scale: 1.74, shade: 0.66, phase: 0.17, lead: 0.07, c0: 'secondary', c1: 'primary', c2: 'core' },
  { z: 0, scale: 1.56, shade: 0.84, phase: 0.63, lead: 0.03, c0: 'primary', c1: 'accent', c2: 'core' },
  { z: 0.30, scale: 1.44, shade: 1.02, phase: 0.41, lead: 0, c0: 'primary', c1: 'accent', c2: 'core' },
] as const;

interface Lick {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  age: number; life: number; size: number; aspect: number; rot: number;
  grav: number; drag: number; sway: number; phase: number;
}
interface LickState { acc: number; parts: Lick[]; }

interface Ember {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  age: number; life: number; size: number; aspect: number;
  grav: number; drag: number;
}
interface EmberState { acc: number; parts: Ember[]; }

/** Shared builder for the full play and its calm reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { mane, flame, curl, locks, travel, embers, smoke, flare } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const ageOf = (u: number): number => u * DUR;
  const pace = calm ? 0.72 : 1;
  const intensity = fx.intensity;
  const sizeK = Math.sqrt(intensity);
  const flameK = flame * (calm ? 0.88 : 1);

  // ---- 1. Warm halo behind the mane (soft themes only; flat themes stay crisp).
  if (soft) {
    const haloR = 1.56 * mane * (0.84 + 0.16 * flare);
    fx.shape(glow, {
      name: 'glow', pos: [0, 0.02 * mane], size: [haloR * 1.02, haloR * 1.04],
      color: 'secondary', color2: 'primary', glow: 1,
      alpha: (u: number): number => {
        const t = ageOf(u);
        return 0.42 * flare * smooth01(IGNITE, IGNITE + 0.34, t) * (1 - smooth01(FADE, DUR - 0.08, t));
      },
      p: { radius: (u: number): number => 0.64 + 0.22 * frontAt(ageOf(u), travel), power: 1.9 },
    });
  }

  // ---- 2. Smoke: rises off the burning crown in 3D and thins away before the effect ends.
  if (smoke > 0) {
    const smokeCount = Math.max(1, Math.round(15 * smoke * intensity));
    const smokeP = Math.sqrt(mane) / Math.sqrt(fx.look.chunk);
    fx.sprites({
      name: 'smoke', sprite: 'puff',
      at: 0.26, count: smokeCount, emit: 1.42, life: [0.5, 0.85],
      from: { shape: 'box', w: 1.1 * mane, h: 0.34 * mane, at: [0, 0.74 * mane] },
      flight: { from3d: { shape: 'sphere', at: [0, 0.74 * mane, 0], r: 0.55 * mane }, tilt: 0.25, dragZ: 1.1, flowZ: 0.15 },
      dir: UP, spread: 0.78,
      speed: [0.32 * mane, 0.78 * mane],
      gravity: -0.72 * flameK * mane, drag: 1.05,
      size: [0.13 * smokeP, 0.23 * smokeP],
      sizeOver: keys([0, 0.34], [0.26, 1], [1, 1.32]),
      alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.92], [1, 0]),
      rot: [0, Math.PI * 2], spin: [-0.6, 0.6],
      color: fx.recoloured('smoke') ? ['secondary', 'primary', 'secondary'] : ['secondary', 'dark', 'dark'],
      alpha: flat ? 0.62 : 0.34, glow: 0.05,
    });
  }

  // ---- 3. Fire body: a fire volume around the mane (ray-marched in three.js) that expands from the crown down
  //    as the front sweeps the locks; the maneBlaze ring of tongues is its ordinary fallback drawing.
  const sV = 1.50 * mane * (0.82 + 0.18 * flare);
  const lifeEnv = (u: number): number => 1 - smooth01(FADE, DUR - 0.10, ageOf(u));
  const volumeGrow = (u: number): number => frontAt(ageOf(u) - 0.04, travel);
  fx.volume({
    name: 'flames', material: 'fire', fallback: maneBlaze,
    color: 'core', color2: 'primary', color3: 'secondary', glow: 0.65,
    pos: (u: number): readonly [number, number] => [0, mane * (0.06 + 0.60 * (1 - volumeGrow(u)))],
    size: [
      (u: number): number => sV * (0.30 + 0.70 * volumeGrow(u)) * (0.58 + 0.42 * lifeEnv(u)),
      (u: number): number => sV * (0.28 + 0.72 * volumeGrow(u)) * (0.92 + 0.08 * flame) * (0.58 + 0.42 * lifeEnv(u)),
    ],
    thickness: 0.46,
    density: (u: number): number => (0.25 + 0.75 * volumeGrow(u)) * lifeEnv(u) * smooth01(0, 0.05, ageOf(u)),
    turbulence: 0.88, flow: 0.68,
    alpha: (u: number): number => lifeEnv(u),
    p: {
      front: (u: number): number => frontAt(ageOf(u) - 0.06, travel),
      tall: flameK,
      flicker: 1 + 0.3 * Math.max(0, flame - 1),
      phase: 0.13,
    },
  });

  // ---- 4. The mane itself: three layered combed ruff slices at different depths, each burning down from the
  //    crown to the chin. Back slice is longest and darkest, the front slice is the short inner ruff.
  const maneFade = keys([0, 1], [FADE / DUR, 1], [(DUR - 0.06) / DUR, 0], [1, 0]);
  for (const slice of SLICES) {
    const s = mane * slice.scale;
    fx.shape(maneRuff, {
      name: 'mane', pos: [0, 0, slice.z * mane], facing: 'upright',
      size: [s, s], color: slice.c0, color2: slice.c1, color3: slice.c2, glow: 0.32,
      alpha: maneFade,
      p: {
        front: (u: number): number => frontAt(ageOf(u) + slice.lead, travel),
        locks,
        curl,
        phase: slice.phase,
        shade: slice.shade,
      },
    });
  }

  // ---- 5. Flame ribbons: a bright band of fire runs down each side of the mane, hugging the outer lock tips.
  //    The band's head rides the moving front; its path carries depth so it turns with the scene.
  const widthEnv = (u: number): number => smooth01(IGNITE, IGNITE + 0.20, ageOf(u))
    * (1 - smooth01(IGNITE + travel, IGNITE + travel + 0.45, ageOf(u)));
  for (const dir of [1, -1] as const) {
    fx.ribbon({
      name: 'flames',
      width: (u: number): number => 0.32 * flameK * mane * widthEnv(u),
      alpha: (u: number): number => 1 - smooth01(DUR - 0.45, DUR - 0.10, ageOf(u)),
      segments: 32,
      color: ['secondary', 'secondary', 'primary', 'core'],
      glow: 0.88,
      path: (s: number, u: number): readonly [number, number, number] => {
        const t = ageOf(u);
        const fphi = frontPhiAt(t, travel);
        const head = Math.min(Math.PI + 0.06, Math.max(-0.02, fphi - 0.05));
        const catchUp = clamp01((t - (IGNITE + travel)) / 0.5);
        const tail = Math.max(-0.02, Math.min(head, head - 0.85 + catchUp * 0.85));
        const phi = tail + (head - tail) * s;
        const wob = flameK * (0.05 * Math.sin(phi * 5.0 + dir * 1.1 - t * 3.4) + 0.035 * Math.sin(phi * 11.0 - dir * 0.7 - t * 5.2));
        const rad = maneRadius(phi, mane) + wob;
        const a = UP - dir * phi;
        const z = mane * (0.36 + 0.05 * Math.sin(phi * 3.1 + dir * 0.6 - t * 2.0));
        return [Math.cos(a) * rad, Math.sin(a) * rad, z];
      },
    });
  }

  // ---- 6. Licking flame puffs: stepped particles born along the moving front at varied depths, drifting up
  //    and outward. Shrink to nothing at the end of life so flat themes leave no ghost.
  const lickRate = 27 * flameK * pace;
  const lickEmitEnd = Math.min(IGNITE + travel + 0.55, DUR - 0.62);
  fx.sim<LickState>({
    name: 'flames', facing: 'upright',
    init: (): LickState => ({ acc: 0, parts: [] }),
    step: (st: LickState, dt: number, t: number, rng: RngLike, io: SimIo): void => {
      const parts = st.parts;
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const p = parts[i]!;
        p.age += dt;
        if (p.age >= p.life) {
          parts[i] = parts[parts.length - 1]!;
          parts.pop();
        } else {
          const decay = Math.exp(-p.drag * dt);
          p.vy += p.grav * io.gravity * dt;
          p.vx = p.vx * decay + io.wind * 0.46 * dt + p.sway * Math.sin(p.age * 9.5 + p.phase) * dt;
          p.vy *= decay;
          p.vz *= decay;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          if (io.floor && p.y < io.floor.y) {
            p.y = io.floor.y;
            p.vy = Math.abs(p.vy) * io.floor.bounce * 0.5;
            p.vx *= io.floor.friction;
            p.vz *= io.floor.friction;
          }
        }
      }
      if (t >= IGNITE && t < lickEmitEnd) {
        const rate = lickRate * io.density;
        st.acc += rate * dt;
        while (st.acc >= 1) {
          st.acc -= 1;
          const maxPhi = Math.min(Math.PI - 0.05, Math.max(0.05, frontPhiAt(t, travel) - 0.14));
          const phi = 0.05 + (maxPhi - 0.05) * Math.pow(rng.next(), 0.62);
          const side = rng.sign();
          const a = UP - side * phi;
          const rad = maneRadius(phi, mane) * rng.range(0.56, 0.96);
          const out = rng.range(0.08, 0.32) * mane;
          const up = rng.range(0.24, 0.66) * flameK * mane;
          parts.push({
            x: Math.cos(a) * rad, y: Math.sin(a) * rad, z: rng.range(-0.28, 0.36) * mane,
            vx: Math.cos(a) * out + rng.range(-0.08, 0.08) * mane,
            vy: Math.sin(a) * out * 0.45 + up,
            vz: rng.range(-0.16, 0.16) * mane,
            age: 0, life: rng.range(0.30, 0.56),
            size: rng.range(0.058, 0.105) * mane * flameK * (0.78 + 0.22 * flare) * sizeK,
            aspect: rng.range(1.35, 1.95), rot: UP + rng.range(-0.42, 0.42),
            grav: -1.15 * flameK * mane, drag: 1.9,
            sway: rng.range(-0.14, 0.14), phase: rng.angle(),
          });
        }
      }
    },
    draw: (st: LickState, pen: Pen, _t: number, io: SimIo): void => {
      if (io.partOff('flames')) return;
      for (const p of st.parts) {
        const u = clamp01(p.age / p.life);
        const rise = Math.min(1, u / 0.16);
        const size = p.size * Math.sqrt(rise) * Math.pow(1 - u, 0.55);
        if (size >= 0.006) {
          const alpha = flat ? 1 : Math.min(1, u / 0.1) * Math.pow(1 - u, 0.52);
          const color: Role = u < 0.2 ? 'core' : u < 0.5 ? 'primary' : 'secondary';
          pen.mark({ x: p.x, y: p.y, z: p.z, size, sprite: 'mote', color, alpha, aspect: p.aspect, rot: p.rot, glow: 0.9 });
        }
      }
    },
  });

  // ---- 7. Embers: glowing motes kicked off the burning locks that tumble down under the game's gravity,
  //    bouncing on its floor and drifting with its wind.
  const emberRate = embers * pace;
  const emberEmitEnd = Math.min(IGNITE + travel + 0.45, DUR - 0.93);
  fx.sim<EmberState>({
    name: 'embers', facing: 'upright',
    init: (): EmberState => ({ acc: 0, parts: [] }),
    step: (st: EmberState, dt: number, t: number, rng: RngLike, io: SimIo): void => {
      const parts = st.parts;
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const p = parts[i]!;
        p.age += dt;
        if (p.age >= p.life) {
          parts[i] = parts[parts.length - 1]!;
          parts.pop();
        } else {
          p.vy += p.grav * io.gravity * dt;
          p.vx += io.wind * 0.72 * dt;
          const decay = Math.exp(-p.drag * dt);
          p.vx *= decay;
          p.vy *= decay;
          p.vz *= decay;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          if (io.floor && p.y < io.floor.y) {
            p.y = io.floor.y;
            p.vy = Math.abs(p.vy) * io.floor.bounce;
            p.vx *= io.floor.friction;
            p.vz *= io.floor.friction;
          }
        }
      }
      if (t >= IGNITE && t < emberEmitEnd) {
        const rate = emberRate * io.density;
        st.acc += rate * dt;
        while (st.acc >= 1) {
          st.acc -= 1;
          const maxPhi = Math.min(Math.PI - 0.04, Math.max(0.04, frontPhiAt(t, travel) - 0.16));
          const phi = 0.04 + (maxPhi - 0.04) * rng.next();
          const side = rng.sign();
          const a = UP - side * phi;
          const rad = maneRadius(phi, mane) * rng.range(0.72, 1.02);
          parts.push({
            x: Math.cos(a) * rad, y: Math.sin(a) * rad, z: rng.range(-0.30, 0.38) * mane,
            vx: Math.cos(a) * rng.range(0.10, 0.52) * mane + rng.range(-0.14, 0.14) * mane,
            vy: Math.sin(a) * rng.range(0.16, 0.52) * mane + rng.range(0.16, 0.50) * mane,
            vz: rng.range(-0.20, 0.20) * mane,
            age: 0, life: rng.range(0.50, 0.86),
            size: rng.range(0.042, 0.085) * mane * sizeK,
            aspect: rng.range(1.7, 2.7),
            grav: 2.35 * mane, drag: 1.5,
          });
        }
      }
    },
    draw: (st: EmberState, pen: Pen, _t: number, io: SimIo): void => {
      if (io.partOff('embers')) return;
      for (const p of st.parts) {
        const u = clamp01(p.age / p.life);
        const size = p.size * Math.pow(1 - u, 0.6) * Math.min(1, 0.4 + u * 7);
        if (size >= 0.005) {
          const alpha = flat ? 1 : Math.pow(1 - u, 0.5) * 0.96;
          const color: Role = u < 0.14 ? 'core' : u < 0.42 ? 'primary' : 'secondary';
          const rot = Math.atan2(p.vy, p.vx);
          pen.mark({ x: p.x, y: p.y, z: p.z, size, sprite: 'spark', color, alpha, aspect: p.aspect, rot, glow: 1 });
        }
      }
    },
  });

  fx.feel({ at: IGNITE, shake: 0.09 });
  fx.sound('whoosh', { at: 0.01, volume: 0.32, pitch: 1.15 });
  fx.sound('fire', { at: IGNITE, volume: 0.68 });
  fx.sound('fire', { at: IGNITE + travel * 0.55, volume: 0.4, pitch: 1.18 });
}

export default defineEffect({
  id: 'fire.mane-blaze',
  title: 'Blazing mane',
  category: 'fire',
  use: 'Place on a lion-like beast\'s mane when the hair catches at the crown and fire races down the locks to the chin.',
  find: {
    en: ['flames spread down lion mane', 'fire running down a lion mane', 'lion mane catching fire', 'burning mane blaze', 'flames creeping down a mane'],
    zh: ['火焰顺着狮鬃向下蔓延', '狮鬃起火', '鬃毛燃烧', '火焰爬满鬃毛'],
  },
  events: ['spell.cast', 'hit.heavy'],
  timing: 'once',
  duration: DUR,
  extent: 1.92,
  extentMax: 2.38,
  center: [0, 0],
  kind: 'flame',
  objects: ['mane'],
  params: {
    mane: { default: 1, min: 0.78, max: 1.22, about: 'Radius of the mane ruff.' },
    flame: { default: 1, min: 0.65, max: 1.4, about: 'Height and reach of the flame tongues.' },
    curl: { default: 1, min: 0.3, max: 1.8, about: 'How far the mane locks droop downward from the crown.' },
    locks: { default: 18, min: 12, max: 24, about: 'Number of locks combed around the mane.' },
    travel: { default: 1.35, min: 0.85, max: 1.95, about: 'Seconds the fire takes to run down from the crown to the chin.' },
    embers: { default: 26, min: 8, max: 44, about: 'Embers shed per second while the mane burns.' },
    smoke: { default: 0.7, min: 0, max: 1, about: 'Amount of smoke rising off the burn; 0 for none.' },
    flare: { default: 1, min: 0.65, max: 1.35, about: 'Size of the crown blaze, halo and licking flame puffs.' },
  },
  variants: {
    infernal: {
      about: 'A furious hot blaze with taller flames, faster spread and a heavy shower of embers.',
      colors: ['#ff6a1a', '#8a1500', '#fff0c4'],
      params: { flame: 1.28, travel: 0.95, embers: 40, smoke: 0.5, flare: 1.22, curl: 1.2 },
    },
    ghostfire: {
      about: 'Cold spectral fire that creeps slowly down the mane in thin blue-green flames and drifting smoke.',
      colors: ['#4fe8ff', '#1a3fa8', '#f2ffff'],
      params: { flame: 1.12, travel: 1.65, embers: 14, smoke: 0.85, locks: 16, curl: 1.25 },
    },
    mini: {
      about: 'A small quick flare for a young cub, with a compact mane and short reach.',
      params: { mane: 0.78, flame: 0.72, embers: 10, smoke: 0.35, flare: 0.8, locks: 14, travel: 0.9 },
    },
    smolder: {
      about: 'A slow low smoulder that creeps down the mane under thick smoke with a few glowing embers.',
      params: { flame: 0.68, travel: 1.9, embers: 12, smoke: 1, flare: 0.75 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
