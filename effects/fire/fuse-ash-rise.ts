import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { fuseSpark } from '../../shapes/fuse-spark.ts';
import { scorch } from '../../shapes/matter.ts';

type Params =
  | 'cordLength' | 'cordWidth' | 'bend'
  | 'sparkRate' | 'sparkSpeed'
  | 'ashRate' | 'ashRise' | 'flakeSize' | 'flutter'
  | 'smokeRate' | 'smokeSize';

/** Seamless loop period: a whole number of drawings in the stepped themes, and a multiple of every particle life. */
const PERIOD = 3;

/** Both the normal and the reduced-motion builds share one body so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const {
    cordLength, cordWidth, bend, sparkRate, sparkSpeed,
    ashRate, ashRise, flakeSize, flutter, smokeRate, smokeSize,
  } = fx.p as Record<Params, number>;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.angle();

  // ---- The fuse cord: a short charred cord rising from the ground at the origin to a burning tip.
  const wave = 0.05;
  const fuseAt = (s: number): Vec2 => {
    const t = clamp01(s);
    const x = k * (bend * t * t + 0.5 * wave * Math.sin(t * Math.PI * 2.4) * Math.sin(t * Math.PI));
    const y = k * (0.02 + cordLength * t);
    return [x, y];
  };
  const tip: Vec2 = fuseAt(1);
  const mid: Vec2 = fuseAt(0.52);
  const cw = cordWidth * k;
  const head = (0.105 + cordWidth * 0.58) * k;
  const tipQuad = head * 1.28;
  const cordR = Math.max(0.08, cordLength * k * 0.42);
  const rise = ashRise * k;
  const flake = flakeSize * k;
  const sway = 0.12 + 0.16 * flutter;
  const swayFreq = 1.5 + 1.2 * flutter;
  const wink = calm ? 0 : 1;

  // ---- 1. Scorched ground where the fuse is planted (floor contact, lies flat in 3D)
  fx.shape(scorch, {
    name: 'scorch',
    space: 'ground',
    dur: PERIOD,
    pos: [0, 0],
    rot: phase * 0.35,
    size: [0.44 + cordWidth * 0.56, (0.44 + cordWidth * 0.56) * 0.62],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.32 : 0.1,
    alpha: flat ? 1 : 0.9,
    p: {
      radius: 0.74,
      heat: (u: number) => 0.42 + 0.12 * wink * Math.sin(u * TAU + phase) + 0.05 * wink * Math.sin(u * TAU * 3 + phase),
      cracks: 11,
    },
    close: { size: keys([0, 1], [0.35, 1], [0.8, 0], [1, 0]) },
  });

  // ---- 2. Smoke rising from the burning tip (3D puffs: negative gravity, ground-view depth through flight.from3d)
  fx.sprites({
    name: 'smoke',
    sprite: 'puff',
    dur: PERIOD,
    rate: smokeRate * n,
    life: [0.75, 1.0],
    from: { shape: 'disc', at: [tip[0], tip[1] + 0.03 * k], r: 0.05 * k },
    dir: Math.PI / 2,
    spread: 0.4,
    speed: [0.7, 1.35],
    gravity: -2.6 * k,
    drag: 1.15,
    flight: { from3d: { shape: 'sphere', at: [tip[0], tip[1], 0], r: 0.06 * k }, tilt: 0.04, dragZ: 1.2, flowZ: 0.24 },
    wobble: calm ? undefined : { amp: 0.08 + 0.1 * flutter, freq: 1.35 },
    size: [smokeSize * 0.72 * k, smokeSize * 1.18 * k],
    sizeOver: keys([0, 0.45], [0.2, 0.82], [0.72, 1.12], [1, 0]),
    rot: [0, TAU],
    spin: calm ? 0 : [-0.32, 0.32],
    alpha: pix ? 0.94 : soft ? 0.62 : 0.86,
    alphaOver: pix
      ? keys([0, 0], [0.12, 1], [0.7, 1], [0.92, 0], [1, 0])
      : keys([0, 0], [0.12, 1], [0.68, 0.92], [1, 0]),
    color: fx.recoloured('smoke')
      ? ['primary', 'secondary', 'accent', 'secondary', 'accent']
      : ['primary', 'secondary', 'secondary', 'dark', 'dark'],
    glow: soft ? 0.06 : 0,
    close: { size: keys([0, 1], [0.25, 1], [0.7, 0.3], [0.9, 0]), alpha: keys([0, 1], [0.25, 1], [0.85, 0]) },
  });

  // ---- 3. The charred fuse cord and its glowing ember seam (object part: 'cord')
  fx.ribbon({
    name: 'cord',
    dur: PERIOD,
    path: (s: number) => fuseAt(s),
    tail: 0,
    head: 1,
    width: (u: number) => cw * (0.94 + 0.06 * wink * Math.sin(u * TAU * 2 + phase)),
    taper: (s: number) => Math.min(1, 0.42 + s * 2.4) * (1 - 0.35 * s * s * s),
    color: ['secondary', 'secondary', 'primary', 'primary'],
    alpha: flat ? 1 : 0.97,
    glow: soft ? 0.55 : 0.3,
    segments: 14,
    close: { size: keys([0, 1], [0.35, 1], [0.82, 0], [1, 0]), alpha: keys([0, 1], [0.5, 1], [0.85, 0], [1, 0]) },
  });
  fx.ribbon({
    name: 'cord',
    dur: PERIOD,
    path: (s: number) => fuseAt(s),
    tail: 0,
    head: 0.97,
    width: (u: number) => cw * (0.34 + 0.15 * wink * Math.sin(u * TAU * 3 + phase)
      + 0.07 * wink * Math.sin(u * TAU * 7 + phase * 2)),
    taper: (s: number) => Math.min(1, 0.3 + s * 2.2) * (1 - 0.55 * s * s * s * s),
    color: ['primary', 'primary', 'core', 'core'],
    alpha: 1,
    glow: soft ? 0.95 : 0.68,
    segments: 14,
    close: { size: keys([0, 1], [0.3, 1], [0.8, 0], [1, 0]), alpha: keys([0, 1], [0.5, 1], [0.85, 0], [1, 0]) },
  });

  // ---- 4. Burning head at the tip: soft halo plus the sputtering spark cluster
  fx.shape(glow, {
    name: 'glow',
    dur: PERIOD,
    pos: [tip[0], tip[1]],
    size: (u: number) => head * (2.1 + wink * (0.26 * Math.sin(u * TAU * 3 + phase)
      + 0.11 * Math.sin(u * TAU * 5 + phase))),
    color: 'primary',
    color2: 'core',
    glow: 1,
    alpha: (u: number) => (flat ? 0.9 : 0.84) * (0.86 + 0.14 * wink * Math.sin(u * TAU * 4 + phase)),
    p: { power: 2 },
    close: { size: keys([0, 1], [0.3, 1], [0.65, 0], [1, 0]), alpha: keys([0, 1], [0.3, 1], [0.65, 0]) },
  });
  fx.shape(fuseSpark, {
    name: 'glow',
    dur: PERIOD,
    pos: [tip[0], tip[1]],
    size: tipQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.95 : flat ? 0 : 0.7,
    alpha: flat ? 1 : 0.96,
    p: {
      radius: (u: number) => 0.68 + wink * (0.13 * Math.sin(u * TAU * 2 + phase)
        + 0.07 * Math.sin(u * TAU * 5 + phase * 1.7)),
      core: 0.26,
      rays: 6,
      crackle: calm ? 0 : 13,
      spin: calm ? 0 : 1.9,
      phase,
      bloom: soft ? 0.85 : 0,
    },
    close: { size: keys([0, 1], [0.3, 1], [0.68, 0], [1, 0]) },
  });

  // ---- 5. Glowing flakes of ash lifting off the cord (3D volume around the cord through flight.from3d)
  fx.sprites({
    name: 'ash',
    sprite: 'shard',
    dur: PERIOD,
    rate: ashRate * n,
    life: [0.65, 1.0],
    from: { shape: 'line', from: fuseAt(0.08), to: fuseAt(0.96) },
    dir: Math.PI / 2,
    spread: 0.8,
    speed: [0.3, 0.95],
    gravity: -rise,
    drag: 0.78,
    flight: { from3d: { shape: 'sphere', at: [mid[0], mid[1], 0], r: cordR }, tilt: 0.08, dragZ: 1.05, flowZ: 0.2 },
    wobble: calm ? undefined : { amp: sway, freq: swayFreq },
    size: [flake * 0.78, flake * 1.22],
    aspect: [1.25, 2.1],
    sizeOver: keys([0, 0.4], [0.12, 1], [0.68, 0.96], [0.9, 0.62], [1, 0]),
    alphaOver: keys([0, 0], [0.09, 1], [0.72, 1], [1, 0]),
    color: ['core', 'primary', 'primary', 'primary', 'accent', 'primary', 'secondary', 'secondary', 'secondary', 'secondary'],
    alpha: soft ? 0.96 : 1,
    glow: 0.95,
    close: { size: keys([0, 1], [0.25, 1], [0.7, 0.35], [0.9, 0]), alpha: keys([0, 1], [0.25, 1], [0.8, 0]) },
    each(p) {
      // A glowing flake tumbling in the updraft: it rolls edge-on to broadside and flickers as it cools.
      const seedY = p.r[0] * TAU;
      const tumble = calm ? p.age * 0.9 * (0.6 + 0.4 * p.r[1]) : p.age * (3.2 + 3.4 * p.r[1]);
      p.rot += tumble;
      p.aspect *= 0.62 + 0.52 * Math.abs(Math.sin(tumble * 0.85 + seedY));
      p.glow *= 0.66 + 0.34 * Math.sin(p.age * (17 + 9 * p.r[2]) + seedY * 1.7);
      p.size *= 0.86 + 0.14 * Math.sin(p.age * (9 + 5 * p.r[3]) + seedY);
    },
  });

  // Hot ash dust and tiny embers that rise faster and brighter around the flakes.
  fx.sprites({
    name: 'ash',
    sprite: 'mote',
    dur: PERIOD,
    rate: ashRate * 0.62 * n,
    life: [0.5, 0.75],
    from: { shape: 'line', from: fuseAt(0.25), to: fuseAt(0.99) },
    dir: Math.PI / 2,
    spread: 0.45,
    speed: [0.35, 1.05],
    gravity: -rise * 1.12,
    drag: 0.7,
    flight: { from3d: { shape: 'sphere', at: [mid[0], mid[1], 0], r: cordR * 0.82 }, tilt: 0.1, dragZ: 1.0, flowZ: 0.26 },
    size: [flake * 0.32, flake * 0.68],
    sizeOver: keys([0, 0.4], [0.14, 1], [0.7, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.7, 1], [1, 0]),
    color: ['core', 'primary', 'primary', 'accent', 'secondary'],
    alpha: soft ? 0.95 : 1,
    glow: 1,
    close: { size: keys([0, 1], [0.2, 1], [0.65, 0], [1, 0]) },
  });

  // ---- 6. Short sparks flung in every direction from the burning tip (3D radial spray through flight.from3d)
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    dur: PERIOD,
    rate: sparkRate * 0.56 * n,
    life: [0.28, 0.5],
    from: { shape: 'disc', at: [tip[0], tip[1]], r: 0.035 * k },
    speed: [sparkSpeed * 0.45 * k, sparkSpeed * k],
    gravity: 6.4 * k,
    drag: 2.8,
    flight: { from3d: { shape: 'sphere', at: [tip[0], tip[1], 0], r: 0.035 * k }, dragZ: 2.2, flowZ: 0.1 },
    rot: 'velocity',
    aspect: [1.4, 2.4],
    velocityStretch: calm ? undefined : { amount: 0.2, max: 2.0 },
    size: [0.035 * k, 0.062 * k],
    sizeOver: keys([0, 0.45], [0.14, 1], [0.68, 0.7], [1, 0]),
    alphaOver: keys([0, 0], [0.06, 1], [0.62, 1], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: flat ? 0.7 : 1,
    close: { size: keys([0, 1], [0.2, 1], [0.7, 0]), alpha: keys([0, 1], [0.25, 1], [0.75, 0]) },
  });
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    dur: PERIOD,
    rate: sparkRate * 0.44 * n,
    life: [0.26, 0.46],
    from: { shape: 'disc', at: [tip[0], tip[1]], r: 0.03 * k },
    speed: [sparkSpeed * 0.38 * k, sparkSpeed * 0.82 * k],
    gravity: 5.8 * k,
    drag: 3.0,
    flight: { from3d: { shape: 'sphere', at: [tip[0], tip[1], 0], r: 0.03 * k }, dragZ: 2.4, flowZ: 0.08 },
    rot: 'velocity',
    aspect: [1.3, 2.2],
    velocityStretch: calm ? undefined : { amount: 0.16, max: 1.8 },
    size: [0.032 * k, 0.056 * k],
    sizeOver: keys([0, 0.45], [0.14, 1], [0.66, 0.7], [1, 0]),
    alphaOver: keys([0, 0], [0.06, 1], [0.6, 1], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0.75 : 1,
    close: { size: keys([0, 1], [0.2, 1], [0.7, 0]), alpha: keys([0, 1], [0.25, 1], [0.75, 0]) },
  });

  // ---- 7. Warm flicker light on the ground and nearby surfaces
  fx.light({
    name: 'glow',
    dur: PERIOD,
    pos: [tip[0], tip[1]],
    color: 'primary',
    intensity: (u: number) => (calm ? 0.95 : 0.85 + 0.15 * Math.sin(u * TAU * 3 + phase))
      * (1.05 + 0.25 * cordWidth),
    radius: 1.4 + cordLength * 0.7,
    close: { alpha: keys([0, 1], [0.4, 1], [0.75, 0]) },
  });

  fx.sound('hiss', { loop: true, volume: 0.22, pitch: 1.35 });
  fx.sound('fire', { loop: true, volume: 0.2, pitch: 1.05 });
}

export default defineEffect({
  id: 'fire.fuse-ash-rise',
  title: 'Glowing ash rising from fuse',
  category: 'fire',
  use: 'Play at a planted burning fuse: short sparks spit in all directions, smoke curls up, and glowing flakes of ash lift off the cord.',
  find: {
    en: ['glowing ash rising from fuse', 'burning fuse ash', 'sputtering fuse embers', 'ash flakes from a fuse', 'fuse ash rise', 'smoldering fuse glow'],
    zh: ['引信升起的发光灰烬', '燃烧引信', '引信火花与灰烬', '导火索灰烬上升', '发光的灰片'],
  },
  events: ['fire.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: 1.05,
  center: [0.1, 1.25],
  extent: 1.7,
  extentMax: 2.8,
  elemental: true,
  kind: 'motes',
  objects: ['cord'],
  params: {
    cordLength: { default: 0.92, min: 0.55, max: 1.35, about: 'Height of the burning fuse cord from its base to the tip, in units.' },
    cordWidth: { default: 0.11, min: 0.065, max: 0.16, about: 'Thickness of the fuse cord and its ember seam.' },
    bend: { default: 0.2, min: 0, max: 0.5, about: 'How far the cord leans sideways toward the burning tip; 0 is a straight upright fuse.' },
    sparkRate: { default: 56, min: 16, max: 110, about: 'Short sparks flung in all directions per second.' },
    sparkSpeed: { default: 3, min: 1.8, max: 4.8, about: 'Launch speed of the sparks in units per second; faster sparks fly wider.' },
    ashRate: { default: 26, min: 8, max: 56, about: 'Glowing ash flakes born on the cord per second.' },
    ashRise: { default: 3.1, min: 1.4, max: 4.6, about: 'Upward buoyancy of the ash flakes, in units per second squared; higher flakes lift further.' },
    flakeSize: { default: 0.11, min: 0.065, max: 0.16, about: 'Width of each glowing ash flake.' },
    flutter: { default: 0.52, min: 0.1, max: 0.95, about: 'How widely the rising flakes swing and wander in the updraft.' },
    smokeRate: { default: 9, min: 2, max: 18, about: 'Smoke puffs rising off the burning tip per second.' },
    smokeSize: { default: 0.2, min: 0.14, max: 0.32, about: 'Size of each smoke puff.' },
  },
  variants: {
    sparkler: {
      about: 'A dazzling sparkler: giant sputtering head flinging a fierce spray of short white-gold sparks and glowing ash, with no smoke.',
      colors: ['#ffe6a8', '#ff9d2e', '#8fe9ff', '#fffdf2'],
      params: { sparkRate: 104, sparkSpeed: 4.6, ashRate: 42, smokeRate: 2, cordLength: 1.05, cordWidth: 0.15 },
      parts: { smoke: { off: true } },
    },
    heavySmoke: {
      about: 'A smothered slow fuse: a thick pitchy plume of smoke rolls up over fat drifting flakes and only a few lazy sparks.',
      params: { smokeRate: 17, smokeSize: 0.31, sparkRate: 16, sparkSpeed: 2.4, ashRate: 38, flakeSize: 0.12, ashRise: 3.4 },
    },
    groundCord: {
      about: 'A low smouldering fuse stub lying low to the ground: almost no sparks or smoke, only a steady stream of glowing ash rising from the cord.',
      params: { cordLength: 0.56, cordWidth: 0.15, bend: 0.46, ashRate: 54, ashRise: 3.8, flakeSize: 0.11, flutter: 0.8, sparkRate: 16, smokeRate: 2 },
      parts: { sparks: { off: true }, smoke: { off: true } },
    },
    witchfire: {
      about: 'A haunted green-blue burning fuse: pale cyan ash and sparks lift from a crooked cord over ghostly bright smoke.',
      colors: ['#9dffc8', '#22a86a', '#e8ff9c', '#f4fff7'],
      params: { ashRate: 46, ashRise: 3.6, flutter: 0.8, smokeRate: 11, bend: 0.36, cordLength: 1.12, sparkRate: 44 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
