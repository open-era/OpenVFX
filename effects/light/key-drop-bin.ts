import { clamp01, defineEffect, ease, fall, fade, keys, materialShape, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { binBeam, binMouth, binPool } from '../../shapes/key-drop-bin.ts';

type Knob = 'binSize' | 'keySize' | 'dropHeight' | 'fallTime' | 'spin' | 'glowRadius' | 'spill' | 'sparks' | 'motes' | 'afterglow';

const DURATION = 2.35;
/** Seconds the bin and its light take to shrink away at the end. */
const EXIT = 0.42;
/** Flat hosts draw ground meshes foreshortened by cos(30°) (0.866); shapes ride at this share of height. */
const RIDE = 0.94;

function circleOutline(n: number, cx: number, cy: number, rx: number, ry: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}

// The round bin is a tapered lathe bucket: flat base, slightly flared wall and a thick rim lip.
const BIN_PROFILE: [number, number][] = [[0, 0], [0.58, 0], [0.62, 0.05], [0.8, 0.86], [0.86, 0.96], [0.86, 1.04]];
const BIN_BODY = { kind: 'lathe' as const, profile: BIN_PROFILE, segments: 20 };

// A skeleton key cut from a flat outline: a round bow and a blade with a collar and two teeth.
const KEY_BOW = { kind: 'extrude' as const, outline: circleOutline(16, -0.55, 0, 0.37, 0.37), depth: 0.24, bevel: 0.055 };
const KEY_BLADE_OUTLINE: [number, number][] = [
  [-0.24, 0.08], [0.02, 0.08], [0.02, 0.17], [0.14, 0.17], [0.14, 0.08],
  [0.98, 0.08], [0.98, -0.08], [0.9, -0.08], [0.9, -0.36], [0.78, -0.36],
  [0.78, -0.1], [0.7, -0.1], [0.7, -0.28], [0.58, -0.28], [0.58, -0.08],
  [0.14, -0.08], [0.14, -0.17], [0.02, -0.17], [0.02, -0.08], [-0.24, -0.08],
];
const KEY_BLADE = { kind: 'extrude' as const, outline: KEY_BLADE_OUTLINE, depth: 0.16, bevel: 0.03 };

/** Shared builder for the full and the calm reduced-motion play, so the two cannot drift apart. */
function make(fx: Fx<Knob>, calm: boolean): void {
  const p = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const B = p.binSize * k;
  const rimY = 1.04 * B;
  const T = p.fallTime;
  const D = fx.duration;
  const g = (2 * p.dropHeight) / (T * T);
  const grav = fx.look.gravity;
  const flat = fx.look.solid > 0;
  const turn = fx.rand.angle();
  const phase = fx.rand.angle();
  const keyX0 = fx.rand.sign() * 0.12 * B;
  const turns = calm ? 0.22 * p.spin : p.spin;

  const uT = (u: number): number => u * D;
  const exitStart = D - EXIT - 0.02;
  const tail = (t: number): number => 1 - ease.in(clamp01((t - exitStart) / EXIT));

  // Light envelope after the key lands at T: snap on, hold, then fade over afterglow.
  const litAt = (t: number): number => {
    if (t < T) return 0;
    const a = t - T;
    const rise = ease.outCubic(clamp01(a / 0.07));
    const hold = 0.7 * p.afterglow;
    const down = 1 - ease.smooth(clamp01((a - hold) / Math.max(0.05, p.afterglow - hold)));
    return clamp01(rise * down);
  };
  const pulseAt = (t: number): number => {
    const a = t - T;
    if (a < 0) return 0;
    const q = a / 0.1;
    return Math.exp(-q * q);
  };
  // Size envelope of every light layer: swells out at contact, then closes before the end.
  const glowAt = (t: number): number => {
    if (t < T) return 0;
    const grow = ease.outCubic(clamp01((t - T) / 0.34));
    const fadeLen = Math.max(0.07, p.afterglow * 0.3);
    const down = 1 - ease.in(clamp01((t - (T + p.afterglow - fadeLen)) / fadeLen));
    return clamp01(grow * down) * tail(t);
  };

  // ---- Contact shadow under the bin: a dark oval on the floor that spreads a little as the light spills out.
  const shadowRole: Role = fx.recoloured('shadow', true) ? 'secondary' : 'dark';
  fx.shape(disc, {
    name: 'shadow', space: 'ground', dur: D, pos: [0, 0],
    size: (u: number) => B * (0.94 + 0.14 * litAt(uT(u))) * tail(uT(u)),
    color: shadowRole, color2: shadowRole, color3: shadowRole,
    alpha: 0.24, glow: 0, p: { radius: 0.82, hole: -0.1, bloom: 0.4 },
  });

  // ---- Pool of warm light thrown on the floor around the lit bin.
  const R = p.glowRadius * k;
  fx.shape(binPool, {
    name: 'glow', space: 'ground', dur: D, pos: [0, 0],
    size: (u: number) => R * glowAt(uT(u)),
    color: 'primary', color2: 'accent', color3: 'core', glow: flat ? 0.35 : 0.78,
    p: {
      lit: (u: number) => litAt(uT(u)),
      pulse: (u: number) => pulseAt(uT(u)),
      turn, rays: Math.round(10 + 3 * p.spill),
    },
  });

  // ---- The round bin itself: a lathe bucket with a metal rim ring. It stays until the light closes and then shrinks away.
  fx.mesh({
    name: 'bin', dur: D, geometry: BIN_BODY, pos: [0, 0, 0],
    size: (u: number) => B * tail(uT(u)),
    color: 'secondary', color2: 'primary', color3: 'accent',
    emissive: 0.14, rim: 0.5, fallback: 'none',
  });
  const rimSize = (u: number): number => 0.84 * B * tail(uT(u)) * (1 + 0.12 * pulseAt(uT(u)));
  fx.mesh({
    name: 'bin', dur: D, geometry: 'ring3',
    pos: (u: number): [number, number, number] => [0, 0, 1.03 * B * tail(uT(u))],
    size: rimSize,
    color: 'primary', color2: 'secondary', color3: 'accent',
    emissive: 0.24, rim: 0.62,
    fallback: {
      shape: ring,
      spec: {
        name: 'bin', dur: D, pos: (u: number) => [0, (rimY - 0.1 * B) * tail(uT(u))],
        size: [(u: number) => rimSize(u), (u: number) => rimSize(u) * 0.3] as const,
        color: 'primary', color2: 'secondary', glow: flat ? 0.12 : 0.3,
        p: { radius: 0.82, width: 0.14, bloom: 1 },
      },
    },
  });

  // ---- The falling key: two solid parts tumbling under real gravity into the open mouth, then gone as it lands.
  const keyS = p.keySize * k;
  const keySize = (u: number): number => keyS * (u < 0.86 ? 1 : Math.max(0, 1 - (u - 0.86) / 0.14));
  const spinRate = (calm ? 2.6 : 11) * turns;
  for (const geo of [KEY_BOW, KEY_BLADE] as const) {
    fx.mesh({
      name: 'key', at: 0, dur: T, geometry: geo,
      pos: [keyX0, 0, rimY + p.dropHeight],
      size: keySize, gravity: g, rot: (u: number) => phase + spinRate * u,
      tilt: (u: number) => 0.55 + 0.45 * Math.sin(phase + 2.4 * u),
      spin: spinRate * 0.62,
      color: 'gold', color2: 'accent', color3: 'core',
      emissive: 0.38, rim: 0.85, fallback: 'none',
    });
  }

  // ---- Light welling up out of the lit bin: a spatial haze box in three.js (its fallback is the same fan shape),
  //      plus a glowing orb in the mouth and a bright burst as the key strikes.
  const spillW = 0.68 * p.spill * B;
  const spillH = 0.84 * p.spill * B;
  const beamBase = rimY * RIDE - 0.06 * B;
  const beamPosY = beamBase + spillH * 0.62;
  const glowSize = (u: number): number => glowAt(uT(u));
  fx.volume({
    name: 'glow', dur: D, fallback: binBeam,
    ...materialShape('holy'),
    pos: (u: number): [number, number, number] => [0, beamPosY * (0.4 + 0.6 * tail(uT(u))), 0],
    size: [(u: number) => spillW * glowSize(u), (u: number) => spillH * glowSize(u)] as const,
    thickness: 0.85,
    density: (u: number) => flat ? 1 : 0.45 + 0.55 * litAt(uT(u)),
    turbulence: 0.3, flow: 0.5, glow: 0.95,
    p: {
      lit: (u: number) => 0.2 + 0.8 * litAt(uT(u)),
      pulse: (u: number) => pulseAt(uT(u)),
      turn, rays: Math.round(7 + 2 * p.spill), spill: p.spill,
    },
  });
  const mouthRide = rimY * RIDE;
  fx.shape(binMouth, {
    name: 'glow', dur: D, pos: (u: number) => [0, mouthRide * (0.4 + 0.6 * tail(uT(u))), 0], facing: 'floor',
    size: (u: number) => 0.52 * B * glowSize(u) * (1 + 0.22 * pulseAt(uT(u))),
    color: 'primary', color2: 'accent', color3: 'core', glow: 0.95,
    p: { lit: (u: number) => litAt(uT(u)), pulse: (u: number) => pulseAt(uT(u)) },
  });
  const burstSize = (u: number): number => 0.85 * B * (0.35 + 0.75 * ease.outCubic(u)) * (1 - ease.in(clamp01((u - 0.55) / 0.45)));
  fx.shape(burst, {
    name: 'glow', at: T, dur: 0.4,
    pos: [0, mouthRide, 0],
    size: burstSize,
    rot: (u: number) => turn + 0.5 * u,
    color: 'accent', color2: 'core', glow: 0.9,
    p: { spikes: 8, sharp: 2.4, inner: 0.16, jitter: 0.35, radius: 0.92 },
  });

  // ---- Expanding ring of light on the floor around the bin foot at the moment of contact.
  const ringReach = (0.5 + 0.45 * p.spill) * B;
  fx.shape(ring, {
    name: 'ring', at: T, dur: 0.62, space: 'ground', pos: [0, 0],
    size: (u: number) => ringReach * (0.35 + 0.8 * ease.outCubic(u)) * (1 - ease.in(clamp01((u - 0.72) / 0.28))),
    color: 'accent', color2: 'core', alpha: 1, glow: flat ? 0 : 0.6,
    p: { radius: ramp(0.28, 0.86, ease.outCubic), width: ramp(0.2, 0.025, ease.out), bloom: 1 },
  });

  // ---- Sparks kicked up out of the mouth in a 3D ball, and buoyant motes that drift up from the lit bin.
  fx.field({
    name: 'sparks', at: T, sprite: 'spark', count: Math.max(2, Math.round(p.sparks * fx.intensity * (calm ? 0.55 : 1))),
    emit: 0.08, life: [0.32, 0.62],
    from: { shape: 'ring', r: 0.38 * B, at: [0, mouthRide] },
    from3d: { shape: 'sphere', r: 0.32 * B, at: [0, rimY + 0.02 * B, 0] },
    dir: Math.PI / 2, spread: 0.75, speed: [1.0 * k, 2.4 * k], gravity: 4.2, drag: 1.2,
    size: [0.045 * k, 0.085 * k], sizeOver: keys([0, 1], [1, 0]),
    alphaOver: fall(0.25, ease.out), aspect: [1.6, 2.8],
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });
  const emitSpan = Math.min(0.85, Math.max(0.2, p.afterglow * 0.65));
  const latest = D - 0.2 - (T + 0.03) - emitSpan;
  const moteLife = Math.min(0.95, Math.max(0.35, latest));
  fx.field({
    name: 'motes', at: T + 0.03, sprite: 'mote', emit: emitSpan,
    count: Math.max(2, Math.round(p.motes * fx.intensity * (calm ? 0.6 : 1))),
    life: [0.55 * moteLife, moteLife],
    from: { shape: 'disc', r: 0.46 * B, at: [0, mouthRide] },
    from3d: { shape: 'sphere', r: 0.38 * B, at: [0, rimY + 0.1 * B, 0] },
    dir: Math.PI / 2, spread: 0.7, speed: [0.35 * k, 0.95 * k], gravity: -0.8, drag: 0.85,
    size: [0.045 * k, 0.09 * k], sizeOver: keys([0, 0.45], [0.2, 1], [1, 0]),
    alphaOver: fade(0.1, 0.5),
    color: ['core', 'primary', 'accent'], glow: 0.9,
    flow: { strength: 0.12, z: 0.2, scale: 0.6, scroll: 0.8 },
  });

  // ---- A short-lived point light at the mouth for hosts that light their scene.
  const lightDur = Math.max(0.2, p.afterglow + 0.1);
  fx.light({
    name: 'glow', at: T, dur: lightDur, pos: [0, rimY * 0.95], color: 'accent',
    radius: p.glowRadius * 1.3 * k,
    intensity: (u: number) => {
      const t = T + u * lightDur;
      return 1.35 * litAt(t) * (1 + 0.5 * pulseAt(t)) * tail(t);
    },
  });

  // ---- Sound, feel and the beat the game can listen for.
  fx.sound('whoosh', { at: 0.02, pitch: 1.15, volume: 0.16 });
  fx.sound('coin', { at: T, pitch: 1.12, volume: 0.5 });
  fx.sound('chime', { at: T + 0.02, pitch: 0.95, volume: 0.42 });
  fx.sound('sparkle', { at: T + 0.08, pitch: 1.05, volume: 0.28 });
  fx.feel({ at: T, shake: 0.14 });
  fx.signal('lit', T);
}

export default defineEffect({
  id: 'light.key-drop-bin',
  title: 'Key drop lights up bin',
  category: 'light',
  use: 'Place at a round collection bin on the floor when a key drops into it and a warm light snaps on as it lands.',
  find: {
    en: ['key drop lights up bin', 'key falls into bin and light turns on', 'dropping a key lights a bin', 'key into bin triggers a lamp', 'glowing bin after key drop'],
    zh: ['钥匙掉进箱子亮灯', '钥匙落入箱子点亮', '掉钥匙点亮收纳箱', '钥匙投箱触发灯光'],
  },
  events: ['pickup.key', 'item.drop', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.8], extent: 1.97, extentMax: 2.75,
  elemental: true,
  kind: 'glow', objects: ['bin', 'key'],
  params: {
    binSize: { default: 1, min: 0.78, max: 1.22, about: 'Scale of the round bin.' },
    keySize: { default: 0.44, min: 0.32, max: 0.56, about: 'Half-length of the falling key.' },
    dropHeight: { default: 1.15, min: 0.8, max: 1.6, about: 'How far above the bin rim the key begins to fall.' },
    fallTime: { default: 0.56, min: 0.42, max: 0.74, about: 'Seconds the key takes to drop into the bin.' },
    spin: { default: 1, min: 0.35, max: 1.8, about: 'Turns the key makes while it tumbles down.' },
    glowRadius: { default: 1.15, min: 0.9, max: 1.55, about: 'Reach of the pool of light spilled on the ground.' },
    spill: { default: 0.85, min: 0.4, max: 1.2, about: 'How far the light wells up and out of the lit bin.' },
    sparks: { default: 16, min: 6, max: 30, about: 'Sparks thrown up when the key strikes the bin.' },
    motes: { default: 12, min: 4, max: 24, about: 'Glowing motes that drift up from the lit bin.' },
    afterglow: { default: 1.35, min: 0.85, max: 1.5, about: 'Seconds the bin stays lit after the key lands.' },
  },
  variants: {
    brassQuick: {
      about: 'A compact brass key drops fast into a smaller bin with a short, bright warm flash.',
      colors: ['#ffcf5a', '#a35b12', '#fff3c4'],
      speed: 1.08,
      params: { binSize: 0.9, keySize: 0.42, dropHeight: 0.95, fallTime: 0.44, spin: 1.7, glowRadius: 1.15, spill: 0.55, sparks: 10, motes: 6, afterglow: 0.85 },
    },
    midnightVault: {
      about: 'A tall slow fall into a wide blue-white glow while pale motes drift upward.',
      colors: ['#8fd4ff', '#2a3f9e', '#eaf6ff'],
      speed: 0.92,
      params: { binSize: 1.08, keySize: 0.52, dropHeight: 1.55, fallTime: 0.74, spin: 1.35, glowRadius: 1.5, spill: 1.15, sparks: 20, motes: 24, afterglow: 1.3 },
    },
    tinyChime: {
      about: 'A small quick bin that snaps on with a tiny chime, few sparks and a short glow.',
      scale: 0.82,
      speed: 1.12,
      params: { binSize: 0.82, keySize: 0.38, dropHeight: 1, fallTime: 0.48, spin: 0.5, glowRadius: 1.15, spill: 0.55, sparks: 6, motes: 5, afterglow: 0.85 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
