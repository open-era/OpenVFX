import { bump, clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { iceGeyser, iceRipple, iceShardFan, ringBand } from '../../shapes/planetary-ring-ice-geyser.ts';

type Params =
  | 'height'
  | 'width'
  | 'riseTime'
  | 'spray'
  | 'shards'
  | 'mist'
  | 'glints'
  | 'ripple'
  | 'band'
  | 'fan'
  | 'speed';

const DURATION = 2.6;
const UP = Math.PI / 2;
const END_FROM = 1.9;
const END_TO = 2.5;
const SPRAY_G = 4;
const MESH_G = 6.5;

/** Shared builder for the full and reduced-motion plays: both keep the shock ripples, the ice plume, the spray
 *  and the raining shards; reduced motion only calms the drift and thins the counts. */
function make(fx: Fx<Params>, calm: boolean): void {
  const height = fx.p.height;
  const width = fx.p.width;
  const riseTime = fx.p.riseTime;
  const spray = fx.p.spray;
  const shards = fx.p.shards;
  const mist = fx.p.mist;
  const glints = fx.p.glints;
  const ripple = fx.p.ripple;
  const band = fx.p.band;
  const fan = fx.p.fan;
  const speed = fx.p.speed;

  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const solidP = flat ? 1 : 0;

  // Per-play character so twelve seeds draw twelve different plays: the lean of the geyser, the turn of the
  // ripple fractures and the chunk fan, and the spin of the ice glints.
  const phase = fx.rand.next();
  const lean = fx.rand.range(-1, 1) * 0.16;
  const shardPhase = fx.rand.next();
  const spinSeed = fx.rand.range(-1, 1);
  const calmK = calm ? 0.65 : 1;

  const vanishAt = (t: number): number => 1 - ease.inOut(clamp01((t - END_FROM) / (END_TO - END_FROM)));
  const riseAt = (t: number): number => ease.outCubic(clamp01(t / riseTime));
  const openStart = riseTime * 0.45;
  const openDur = Math.max(0.28, riseTime * 0.75);
  const openAt = (t: number): number => ease.outCubic(clamp01((t - openStart) / openDur));
  const softGlow = (g: number): number => (soft ? g : flat ? g * 0.12 : 0);

  // ---- 1. Ring: the icy planetary ring band lies flat along the ring plane through the impact, and the
  //         collision tears a ragged breach open in it. Off with objects: false, the ripples and plume remain.
  const bandHalfW = 2.75 * k;
  const bandHalfD = 1.2 * k;
  fx.shape(ringBand, {
    name: 'ring',
    space: 'ground',
    at: 0,
    dur: DURATION,
    pos: [0, 0],
    size: [bandHalfW, bandHalfD],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: softGlow(0.32),
    alpha: keys([0, 0.95], [0.78, 1], [0.94, 0], [1, 0]),
    p: {
      width: band,
      breach: (u) => ease.outCubic(clamp01(u * 2.4)),
      phase,
      solid: solidP,
    },
  });

  // ---- 2. Ripple: shock ripples freeze outward across the ring plane from the impact, flat on the ground.
  const rippleR = ripple * k;
  fx.shape(iceRipple, {
    name: 'ripple',
    space: 'ground',
    at: 0,
    dur: DURATION,
    pos: [0, 0],
    size: (u) => rippleR * 1.06 * (0.35 + 0.65 * vanishAt(u * DURATION)),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: softGlow(0.42),
    alpha: keys([0, 0], [0.05, 1], [0.52, 1], [0.92, 0], [1, 0]),
    p: {
      front: (u) => ease.outCubic(clamp01((u * DURATION) / (DURATION * 0.62))),
      width: 0.05,
      phase: shardPhase,
      solid: solidP,
    },
  });

  // ---- 3. Plume: the upright geyser of ice vapour and crystals. A 3D host ray-marches the box; every other
  //         host draws the leaning, flaring iceGeyser fallback. It climbs in 3D above the ring plane.
  const H = 0.54 * height * k;
  const halfW = width * 1.875 * k;
  const plumeDur = DURATION - 0.02;
  const tVol = (u: number): number => 0.02 + u * plumeDur;
  fx.volume({
    name: 'plume',
    material: 'ice',
    fallback: iceGeyser,
    at: 0.02,
    dur: plumeDur,
    pos: (u) => [lean * 0.16 * H * openAt(tVol(u)), 0.796 * H * (0.55 + 0.45 * riseAt(tVol(u))) * (0.45 + 0.55 * vanishAt(tVol(u)))],
    size: [
      (u) => halfW * (0.4 + 0.6 * openAt(tVol(u))) * (0.45 + 0.55 * vanishAt(tVol(u))),
      (u) => H * (0.55 + 0.45 * riseAt(tVol(u))) * (0.45 + 0.55 * vanishAt(tVol(u))),
    ],
    thickness: 0.95,
    density: 1,
    turbulence: 1.25 + 0.45 * Math.min(1, width),
    flow: 0.8 + (calm ? 0.15 : 0.3),
    alpha: keys([0, 0], [0.07, 1], [0.72, 1], [0.94, 0], [1, 0]),
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: softGlow(0.28),
    p: {
      width,
      grow: (u) => riseAt(tVol(u)),
      open: (u) => openAt(tVol(u)),
      billow: 0.5 + 0.22 * lengthOf(width),
      curl: 0.42 + 0.26 * lengthOf(width),
      lean,
      phase,
      solid: solidP,
    },
  });

  // ---- 4. Spray: thousands of ice grains thrown up in a 3D cone from the vent, arcing under gravity and
  //         raining back onto the ring plane around it.
  const coneH = 0.15;
  const coneR = coneH * Math.tan(fan);
  const coneR2 = 0.16 * Math.tan(Math.min(1.1, fan + 0.24));
  const vBase = Math.sqrt(2 * SPRAY_G * height);
  fx.field({
    name: 'spray',
    sprite: 'spark',
    material: 'ice',
    at: 0,
    emit: 0.30,
    count: Math.max(1, Math.round(spray * fx.intensity * calmK)),
    life: [0.6, 1.3],
    from3d: { shape: 'cone', r: coneR, h: coneH, at: [0, 0.05, 0] },
    dir: UP,
    tilt: 0,
    speed: [0.6 * vBase * speed, 1.35 * vBase * speed],
    gravity: SPRAY_G,
    drag: 1.1,
    size: [0.055 * k, 0.115 * k],
    aspect: [1.2, 2.2],
    rot: 'velocity',
    sizeOver: keys([0, 0.55], [0.12, 1], [0.70, 0.72], [1, 0]),
    alpha: soft ? 0.95 : 1,
    alphaOver: keys([0, 0], [0.06, 1], [0.62, 0.85], [1, 0]),
    flow: { strength: 0.26 * (calm ? 0.4 : 1), scale: 0.75, scroll: 1.3, z: 0.15 },
    color: ['core', 'core', 'accent', 'accent', 'primary', 'secondary'],
    glow: softGlow(0.75),
  });

  // ---- 5. Mist: soft puffs of frost vapour billow up in a wider 3D cone, drift out and thin to nothing.
  fx.field({
    name: 'mist',
    sprite: 'puff',
    material: 'ice',
    at: 0.05,
    emit: riseTime * 0.55,
    count: Math.max(1, Math.round(mist * fx.intensity * (calm ? 0.7 : 1))),
    life: [0.75, 1.3],
    from3d: { shape: 'cone', r: coneR2, h: 0.16, at: [0, 0.06, 0] },
    dir: UP,
    tilt: 0,
    speed: [height * 0.34 * speed, height * 0.86 * speed],
    gravity: -0.45,
    drag: 1.5,
    dragZ: 1.3,
    size: [0.21 * k, 0.44 * k],
    sizeOver: keys([0, 0.18], [0.22, 1], [0.70, 1.12], [1, 0.14]),
    alpha: soft ? 0.68 : 1,
    alphaOver: keys([0, 0], [0.12, 1], [0.62, 0.86], [1, 0]),
    flow: { strength: 0.32 * (calm ? 0.4 : 1), scale: 0.8, scroll: 0.9, z: 0.16 },
    color: ['core', 'core', 'accent', 'accent', 'primary', 'secondary'],
    glow: softGlow(0.3),
  });

  // ---- 6. Shards: solid ice chunks tumble up and outward in 3D on the ring plane, spinning under gravity.
  //         In 2D hosts the shard fan shape carries the same burst.
  const shardSize = 0.145 * k;
  const fanR = 1.85 * k * (0.8 + 0.45 * width);
  fx.mesh({
    name: 'shards',
    geometry: 'shards',
    at: 0.02,
    dur: 1.15,
    count: Math.max(1, Math.round(shards * fx.intensity * (calm ? 0.7 : 1))),
    pos: [0, 0.05, 0.06],
    radius: 0.09 * k,
    size: (u) => shardSize * (1 - u * u * u),
    variation: 0.45,
    speed: 1.7 * speed * k,
    lift: 4.6 * speed * k * Math.sqrt(height / 2.4),
    gravity: MESH_G,
    drag: 1.1,
    spin: calm ? 5 : 9,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.6,
    emissive: 0.24,
    fallback: {
      shape: iceShardFan,
      spec: {
        at: 0.02,
        dur: 1.15,
        pos: [0, height * 0.36 * k],
        size: (u) => fanR * (0.45 + 0.55 * (1 - u * u * u)),
        color: 'primary',
        color2: 'secondary',
        color3: 'core',
        glow: softGlow(0.45),
        alpha: keys([0, 0], [0.05, 1], [0.62, 1], [0.93, 0], [1, 0]),
        p: {
          spread: (u) => 0.22 + 0.78 * (1 - (1 - clamp01(u * 1.18)) ** 2),
          width: 0.5,
          phase: shardPhase,
          solid: solidP,
        },
      },
    },
  });

  // ---- 7. Glints: bright ice crystals sparkle out around the crown in 3D, bobbling upward as the spray falls.
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    material: 'ice',
    at: 0.04,
    emit: riseTime * 0.75,
    count: Math.max(1, Math.round(glints * fx.intensity * calmK)),
    life: [0.5, 0.9],
    flight: { from3d: { shape: 'sphere', at: [0, 0.5 * height * k, 0], r: 0.45 * width * k }, tilt: 0.25, dragZ: 1.5 },
    from: { shape: 'disc', r: 0.22 * width * k, at: [0, 0.5 * height * k] },
    dir: UP,
    spread: 1.5,
    speed: [0.35, 1.25],
    gravity: -0.3,
    drag: 1.7,
    wobble: calm ? undefined : { amp: 0.05 * width, freq: 1.8 },
    size: [0.07 * k, 0.135 * k],
    sizeOver: bump(0.4),
    alpha: soft ? 0.95 : 1,
    alphaOver: fade(0.12, 0.4),
    spin: [-2 + spinSeed, 2 + spinSeed],
    color: ['core', 'accent', 'accent'],
    glow: soft ? 0.95 : 0.25,
  });

  // ---- 8. Flash: a brief cold star where the impactor strikes the ring, in front of the vent.
  fx.shape(burst, {
    name: 'flash',
    at: 0,
    dur: 0.34,
    pos: [0, 0.08],
    size: (1.05 + 0.45 * width) * k * (calm ? 0.8 : 1),
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.9 : 0.3,
    alpha: keys([0, 0.95], [0.2, 1], [0.62, 0.5], [1, 0]),
    p: {
      radius: keys([0, 0.3], [0.38, 0.95], [1, 0.7]),
      spikes: 7 + Math.round(1.5 * phase),
      sharp: 1.8,
      inner: 0.16,
      jitter: 0.34,
    },
  });

  fx.sound('heavy', { at: 0, volume: 0.58, pitch: 1.12 });
  fx.sound('rise', { at: 0.03, volume: 0.42, pitch: 1.35 });
  fx.sound('hiss', { at: 0.14, volume: 0.26, pitch: 1.45 });
  fx.sound('sparkle', { at: 0.42, volume: 0.4, pitch: 1.4 });
  if (!calm) fx.feel({ at: 0, shake: 0.16, hitstop: 20, zoom: 0.03 });
}

/** Small bounded helper so the width never inflates the billow past 1. */
function lengthOf(width: number): number {
  return Math.min(1, Math.max(0, width));
}

export default defineEffect({
  id: 'cosmic.planetary-ring-ice-geyser',
  title: 'Planetary ring ice geyser',
  category: 'cosmic',
  use: 'Play where a meteoroid or ship strikes a planet\'s icy ring: the ring band tears open, shock ripples race across the ring plane and a geyser of ice erupts from the collision point.',
  find: {
    en: [
      'planetary ring impact ice geyser',
      'ice geyser erupting from a planetary ring collision',
      'ring collision ejects an ice plume',
      'icy ring impact geyser',
      'meteor strikes icy planetary ring',
      'ice plume bursts from ring impact',
    ],
    zh: ['行星环撞击喷冰柱', '冰环撞击喷发冰泉', '行星环碰撞冰喷泉', '陨石击中冰环冒起冰柱', '星环撞击冰雾喷涌'],
  },
  events: ['hit.heavy', 'explode.small'],
  timing: 'once',
  duration: DURATION,
  extent: 2.85,
  extentMax: 3.6,
  center: [0, 0.35],
  kind: 'spray',
  objects: ['ring'],
  elemental: true,
  params: {
    height: { default: 2.4, min: 1.5, max: 3.2, about: 'How high the ice geyser climbs, in units.' },
    width: { default: 0.95, min: 0.55, max: 1.4, about: 'Thickness of the geyser column and the width of its frozen crown.' },
    riseTime: { default: 0.85, min: 0.5, max: 1.2, about: 'Seconds the geyser takes to climb to its full height.' },
    spray: { default: 320, min: 100, max: 700, about: 'Ice grains thrown up in the erupting spray.' },
    shards: { default: 12, min: 4, max: 26, about: 'Solid ice chunks tumbling out of the impact.' },
    mist: { default: 26, min: 8, max: 46, about: 'Soft puffs of frost vapour billowing up with the geyser.' },
    glints: { default: 26, min: 8, max: 48, about: 'Twinkling ice glints sparkling around the crown.' },
    ripple: { default: 2, min: 1.1, max: 2.9, about: 'Radius the ground shock ripples reach across the ring, in units.' },
    band: { default: 1, min: 0.5, max: 1.35, about: 'Width of the icy ring band the impact strikes.' },
    fan: { default: 0.36, min: 0.22, max: 0.5, about: 'Half angle of the spray cone in radians: small is a tight jet, large a wide fountain.' },
    speed: { default: 1, min: 0.55, max: 1.3, about: 'How fast the ice spray and chunks are ejected.' },
  },
  variants: {
    geyser: {
      about: 'A tall, tight, fast geyser: a narrow jet shoots skyward and throws bright ice high above the ring.',
      colors: ['#e6faff', '#3f86d8', '#9fe9ff'],
      speed: 1.1,
      params: { height: 3.1, width: 0.66, fan: 0.27, riseTime: 0.58, speed: 1.22, spray: 420, mist: 12, shards: 9, glints: 26, ripple: 1.8, band: 0.72 },
    },
    powder: {
      about: 'A low, wide, soft billow: pale icy powder rolls out slowly with heavy mist and only a few chunks.',
      colors: ['#f2f9ff', '#8aa9c6', '#dfeef8'],
      speed: 0.85,
      params: { height: 1.65, width: 1.32, fan: 0.48, riseTime: 1.15, speed: 0.72, spray: 160, mist: 40, shards: 4, glints: 12, ripple: 2.9, band: 1.2 },
    },
    shardStorm: {
      about: 'A violent shard storm: a fierce spray and many tumbling ice chunks scatter wide through thin mist.',
      colors: ['#f4ffff', '#2a63e0', '#9be9ff'],
      speed: 1.08,
      params: { height: 2.7, width: 1.1, fan: 0.44, riseTime: 0.7, speed: 1.25, spray: 560, mist: 8, shards: 26, glints: 40, ripple: 2.5, band: 1.12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
