import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { shieldFracture } from '../../shapes/shield-fracture.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'radius' | 'shards' | 'cracks' | 'crackTime' | 'throwSpeed' | 'shardSize' | 'ringReach' | 'fall';

// Sphere radius inside shieldFracture's quad, leaving margin for rim glow.
const SPHERE = 0.8;
// Margin around ring quads so soft-theme halos are never clipped into square edges.
const ROOM = 1.28;

/**
 * Pure 3D-tumble foreshortening for spinning shards: widens and narrows as each shard turns edge-on,
 * keeping shards bold and glinting without touching `p.glow` or `p.rgb`.
 */
const tumble = (p: Particle): void => {
  const face = 0.62 + 0.55 * Math.abs(Math.cos(p.rot * 1.4 + p.r[3] * TAU));
  p.aspect *= face;
};

/**
 * Shared builder for normal and reduced-motion versions.
 * `calm` keeps the cracked dome, rim ring, tumbling shards and glassy crash without harsh flashes or shake.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.radius;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const tCrack = fx.p.crackTime;
  const quad = R / SPHERE;

  // ---- 1. Cracking dome (0.00..crackTime + 0.03 s): full-brightness dome with jagged faceted glass cracks
  // racing across it and flaring bright right before bursting apart.
  const domeDur = Math.max(0.08, tCrack + 0.03);
  fx.shape(shieldFracture, {
    name: 'dome', dur: domeDur,
    size: ramp(quad, quad * (calm ? 1.04 : 1.08), ease.inCubic),
    color: 'primary', color2: 'accent', color3: 'secondary',
    glow: calm ? 0.65 : 0.92,
    alpha: flat ? keys([0, 1], [0.94, 1], [1, 0]) : keys([0, 0.95], [0.78, 1], [1, 0]),
    p: {
      radius: SPHERE,
      rim: 0.052 * Math.sqrt(chunk),
      cracks: Math.round(fx.p.cracks),
      grow: ramp(0.24, 1, ease.outCubic),
      split: keys([0, 0], [0.55, 0.28], [0.92, 1]),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Quick flash in the main colour right as the dome shatters (at crackTime).
  const snapAt = tCrack;
  if (!calm) {
    fx.shape(burst, {
      name: 'flash', at: snapAt, dur: 0.095,
      size: ramp(R * 0.95 * k, R * 1.48 * k, ease.outExpo),
      rot: fx.rand.angle(),
      color: 'accent', color2: 'core', glow: 0.95,
      alpha: soft ? fall(0.25) : keys([0, 1], [0.7, 1], [0.75, 0]),
      p: {
        spikes: Math.round(fx.p.cracks) + 1,
        sharp: 1.75,
        inner: keys([0, 0.48], [0.55, 0.22], [0.95, 0]),
        radius: keys([0, 0.92], [0.55, 0.88], [0.92, 0]),
        jitter: 0.42,
      },
    });
  }
  if (soft) {
    fx.shape(glow, {
      name: 'flash', at: snapAt, dur: calm ? 0.16 : 0.13,
      size: ramp(R * 1.15 * k, R * 1.65 * k, ease.outCubic),
      color: 'primary', color2: 'core', glow: calm ? 0.7 : 1,
      alpha: keys([0, calm ? 0.5 : 0.82], [0.3, calm ? 0.4 : 0.58], [1, 0]),
      p: { power: 1.75 },
    });
  }

  // ---- 3. Bright ring snapping outward from the shield rim (at crackTime).
  const ringMaxR = R * fx.p.ringReach;
  const ringQuad = ringMaxR * ROOM;
  const startFrac = Math.min(0.85, (R * 0.96) / ringQuad);
  const endFrac = Math.min(0.95, ringMaxR / ringQuad);
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', at: snapAt, dur: 0.22,
      size: ringQuad, facing: 'upright', pos: [0, 0, 0.08 * R],
      color: 'secondary', color2: 'accent', glow: 0,
      p: {
        radius: ramp(startFrac, endFrac, ease.outCubic),
        width: keys([0, 0.16 / ROOM], [0.65, 0.1 / ROOM], [0.88, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', at: snapAt, dur: 0.25,
      size: ringQuad, facing: 'upright', pos: [0, 0, 0.08 * R],
      color: 'secondary', color2: 'accent', glow: 0.95,
      alpha: keys([0, 0.96], [0.35, 0.82], [1, 0]),
      p: {
        radius: ramp(startFrac, endFrac, ease.outCubic),
        width: ramp(0.14 / ROOM, 0.025 / ROOM, ease.out),
        bloom: 0.88,
      },
    });
  }

  // ---- 4. 20 to 30 bold curved shards bursting outward, spinning, glinting, and falling under real gravity.
  // Compensate gently for theme `chunk` so neon glass shards read just as boldly as cartoon/pixel shards.
  const totalShards = fx.p.shards * fx.intensity;
  const topSpeed = fx.p.throwSpeed * (0.45 + 0.55 * R) * (calm ? 0.5 : 1);
  const grav = fx.p.fall * (calm ? 0.65 : 1);
  const sz = (fx.p.shardSize * Math.sqrt(R / 1.2)) / Math.pow(chunk, 0.42);
  const shardLife: readonly [number, number] = [0.38, Math.max(0.42, 0.68 - snapAt)];

  const rimCount = totalShards * 0.45;
  const faceCount = totalShards * 0.55;

  // Curved outer dome shards from the rim, bursting out across a full 3D sphere.
  fx.sprites({
    name: 'shards', sprite: 'petal', at: snapAt, count: rimCount, emit: 0.02,
    life: shardLife,
    from: { shape: 'ring', r: R * 0.92 },
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * (R * 0.72 + topSpeed * 0.16 * p.u),
    speed: [topSpeed * 0.52, topSpeed * 1.02], drag: 2.2, gravity: grav,
    size: [0.145 * sz, 0.23 * sz], aspect: [1.65, 2.4],
    rot: [0, TAU], spin: calm ? [-2.5, 2.5] : [-12, 12],
    sizeOver: keys([0, 0.88], [0.12, 1], [0.76, 0.9], [1, 0]),
    alphaOver: fade(0.05, 0.28),
    color: ['primary', 'secondary', 'secondary', 'secondary'], glow: 0.98,
    each: calm ? undefined : tumble,
  });

  // Sharp angular glass shards from across the dome face, scattering through depth.
  fx.sprites({
    name: 'shards', sprite: 'shard', at: snapAt, count: faceCount, emit: 0.025,
    life: shardLife,
    from: { shape: 'disc', r: R * 0.85 },
    depthOffset: (p) => (p.r[3] - 0.5) * 2 * (R * 0.85 + topSpeed * 0.18 * p.u),
    speed: [topSpeed * 0.35, topSpeed * 0.9], drag: 2.3, gravity: grav,
    size: [0.14 * sz, 0.22 * sz], aspect: [1.35, 2.15],
    rot: [0, TAU], spin: calm ? [-2.5, 2.5] : [-14, 14],
    sizeOver: keys([0, 0.88], [0.12, 1], [0.76, 0.9], [1, 0]),
    alphaOver: fade(0.05, 0.28),
    color: ['accent', 'primary', 'primary', 'primary'], glow: 0.98,
    each: calm ? undefined : tumble,
  });

  // ---- 5. Crisp twinkling glints & fine glass-dust sparks flying out with the shards.
  const glintCount = Math.max(8, Math.round(totalShards * 0.5));
  fx.sprites({
    name: 'glints', sprite: 'star', at: snapAt + 0.01, count: glintCount, emit: 0.04,
    life: [0.24, Math.max(0.32, 0.62 - snapAt)],
    from: { shape: 'disc', r: R * 0.95 },
    depthOffset: (p) => (p.r[3] - 0.5) * 2 * (R * 0.8 + topSpeed * 0.14 * p.u),
    speed: [topSpeed * 0.35, topSpeed * 0.85], drag: 2.5, gravity: grav * 0.65,
    size: [0.125 * sz, 0.205 * sz],
    rot: [-0.25, 0.25], spin: calm ? 0 : [-4, 4],
    sizeOver: keys([0, 0.35], [0.18, 1], [0.5, 0.6], [0.75, 0.95], [1, 0]),
    alphaOver: fade(0.05, 0.35),
    color: ['core', 'accent', 'accent'], glow: 1,
  });
  fx.sprites({
    name: 'glints', sprite: 'spark', at: snapAt, count: Math.max(6, Math.round(totalShards * 0.4)), emit: 0.02,
    life: [0.16, 0.32],
    from: { shape: 'ring', r: R * 0.95 },
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * (R * 0.78 + topSpeed * 0.16 * p.u),
    speed: [topSpeed * 0.65, topSpeed * 1.2], drag: 4.5, gravity: grav * 0.6,
    size: [0.055, 0.09], aspect: [2.4, 4.4], rot: 'velocity',
    sizeOver: fall(0.35), alphaOver: fall(0.45),
    color: ['core', 'accent', 'accent'], glow: 1,
  });

  // ---- 6. Light, glassy crash audio, and crisp shatter shake.
  fx.light({
    name: 'light', dur: snapAt + 0.3, color: 'primary',
    intensity: keys([0, 1.4], [snapAt / (snapAt + 0.3), calm ? 1.8 : 3.0], [1, 0]),
    radius: (R * 3.6 + 1.2) * k,
  });
  if (!calm) {
    fx.feel({ at: snapAt, shake: 0.34, hitstop: 40 });
  }
  fx.sound('shield', { at: 0, pitch: 1.35, volume: 0.55 });
  fx.sound('hit', { at: snapAt, pitch: 1.55, volume: 0.9 });
  fx.sound('sparkle', { at: snapAt + 0.02, pitch: 1.4, volume: 0.72 });
}

export default defineEffect({
  id: 'shield.break',
  title: 'Shield break',
  category: 'shield',
  kind: 'debris',
  objects: ['dome'],
  use: 'An energy shield is overwhelmed by damage and shatters violently into falling shards. Play it centred on the shielded character.',
  find: {
    en: ['shield break', 'barrier shatter', 'force field break', 'guard break', 'bubble burst', 'shield shatter', 'broken shield'],
    zh: ['护盾破碎', '破盾', '护盾击碎', '防护罩破裂', '屏障破碎', '碎盾'],
  },
  events: ['shield.break'],
  timing: 'once',
  duration: 0.85,
  extent: 2.9,
  center: [0, -0.4],
  // At radius 2.4, ringReach 2.8, throwSpeed 12, fall 14.
  extentMax: 8.6,
  params: {
    radius: { default: 1.2, min: 0.6, max: 2.4, about: 'Radius of the shattering shield dome in units; 1.2 wraps one character.' },
    shards: { default: 26, min: 8, max: 48, about: 'Number of curved shards bursting outward from the broken dome.' },
    cracks: { default: 7, min: 3, max: 12, about: 'Number of radial fracture lines racing across the dome before it bursts; rounded to a whole number.' },
    crackTime: { default: 0.11, min: 0.05, max: 0.22, about: 'Seconds the cracks run across the dome before it shatters outward.' },
    throwSpeed: { default: 6.5, min: 3, max: 12, about: 'Outward burst speed of the flying shards in units per second at radius 1.' },
    shardSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of the shattered dome shards, as a multiple of the usual fragment size.' },
    ringReach: { default: 1.9, min: 1.25, max: 2.8, about: 'How far the snapping rim ring expands, as a multiple of the dome radius.' },
    fall: { default: 7.5, min: 3, max: 14, about: 'Downward gravity pulling the spinning shards toward the ground, in units per second squared.' },
  },
  variants: {
    crystal: {
      about: 'A crystalline ice-blue shatter: fine spiderweb fractures and a dense storm of bright spinning diamond shards.',
      colors: ['#7cf0ff', '#2a8cff', '#ffffff'],
      shapes: { shard: 'diamond' },
      params: { cracks: 11, shards: 42, shardSize: 0.85, throwSpeed: 7.5 },
    },
    aegis: {
      about: 'A heavy golden boss barrier breaking: wide dome, dramatic slow fracture, oversized shards and heavy camera recoil.',
      colors: ['#ffd447', '#ff8c1a', '#fff7cc'],
      params: { radius: 1.9, crackTime: 0.18, shards: 36, shardSize: 1.45, ringReach: 2.3 },
      shake: 1.8, pitch: 0.75,
    },
    arcane: {
      about: 'A violet mystic ward snapping cleanly: zero gravity lets glowing shards drift outward and vanish without falling.',
      colors: ['#b56bff', '#5b2dff', '#f0d9ff'],
      gravity: 0,
      params: { cracks: 6, shards: 22, throwSpeed: 5.5, ringReach: 2.2 },
    },
    overload: {
      about: 'A volatile crimson shield exploding: instant burst with fast-flung fragments, wide shock ring and no lingering glints.',
      colors: ['#ff4757', '#a8142a', '#ffe066'],
      params: { crackTime: 0.05, throwSpeed: 10.5, ringReach: 2.5, shards: 32 },
      parts: { glints: { off: true } },
      shake: 1.6,
    },
    buckler: {
      about: 'A small personal ward popping quickly: compact radius, few shards and a gentle crack.',
      params: { radius: 0.65, shards: 12, cracks: 4, throwSpeed: 4.8 },
      shake: 0.45, volume: 0.7,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
