import { clamp01, defineEffect, ease, keys, materialPaint, pulse, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { cauldronSurface } from '../../shapes/cauldron.ts';
import { steamPlume } from '../../shapes/steam-plume.ts';

type Params = 'mouth' | 'height' | 'rate' | 'steam' | 'spread' | 'curl' | 'wisps' | 'motes';

// 3 s: a whole number of drawings in both stepped themes (45 at 15 fps, 36 at 12 fps), and a multiple of every
// particle layer's longest life (1.5 s, 1 s), so the loop closes without a jump.
const PERIOD = 3;
// Seconds the brew settles after stop(): every part shrinks cleanly away.
const RELEASE = 0.8;
const UP = Math.PI / 2;
// Height of the rim above the floor, in units of the pot's mouth radius.
const RIM_H = 1.33;

// Turned cauldron pot in local units: belly radius 1, height 1.06, resting on the floor. Rolled rim collar on top.
const POT_BODY = {
  kind: 'lathe' as const,
  segments: 18,
  profile: [
    [0, 0], [0.34, 0], [0.4, 0.04], [0.58, 0.12], [0.82, 0.28], [0.97, 0.5], [1, 0.72], [0.95, 0.92], [0.86, 1.02],
    [0, 1.02],
  ] as const,
};
const POT_RIM = {
  kind: 'lathe' as const,
  segments: 18,
  profile: [
    [0.82, 0.98], [0.96, 1.04], [1.04, 1.12], [1.06, 1.22], [1.0, 1.3], [0.88, 1.33], [0, 1.33],
  ] as const,
};

/** Both versions share one builder; `calm` is the reduced-motion one: slower, gentler steam with fewer wisps. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { mouth, height: H, rate, steam, spread, curl, wisps, motes } = fx.p;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  // Flat themes enlarge small marks by `chunk`; counter part of that on the steam so it stays airy.
  const airy = flat ? 1 / Math.sqrt(fx.look.chunk) : 1;
  const curlNow = curl * (calm ? 0.4 : 1);
  const rise = H * (calm ? 0.74 : 1);
  const mouthY = mouth * RIM_H;
  // Shrink-out curves for stop(): flat themes need size reaching zero, not an alpha ghost.
  const shrinkFast = { size: keys([0, 1], [0.3, 0], [1, 0]) };
  const shrinkCol = { size: keys([0, 1], [0.55, 0], [1, 0]) };
  const shrinkBrew = { size: keys([0, 1], [0.4, 0], [1, 0]) };
  const shrinkWisp = { size: keys([0, 1], [0.28, 0], [1, 0]), alpha: keys([0, 1], [0.45, 1], [0.6, 0]) };
  // One slow breath per 3 s loop, smooth and periodic across the seam.
  const breathe = pulse(1);
  // Wind lean for the ribbon wisps, matching the push the core puts on the particles.
  const lean = clamp01(Math.abs(fx.look.wind) / 40) * Math.sign(fx.look.wind) * 0.9;

  // ---- cauldron: a solid turned iron pot standing on the floor at the play point, its mouth open to the steam.
  fx.mesh({
    name: 'cauldron', geometry: POT_BODY, size: mouth, pos: [0, 0, 0], variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.32, emissive: 0.08,
    fallback: 'none', close: shrinkCol,
  });
  fx.mesh({
    name: 'cauldron', geometry: POT_RIM, size: mouth, pos: [0, 0, 0], variation: 0,
    color: 'primary', color2: 'accent', color3: 'core', rim: 0.4, emissive: 0.12,
    fallback: 'none', close: shrinkCol,
  });

  // ---- brew: the simmering liquid seen in the pot's mouth, swirling once per loop, plus a warm spill on the floor.
  const surf = mouth * 0.68;
  fx.shape(cauldronSurface, {
    name: 'brew', pos: [0, mouth * 1.24], size: [surf / 0.76, (surf * 0.42) / 0.76],
    color: 'primary', color2: 'core', color3: 'accent', glow: soft ? 0.42 : 0.06, alpha: 1,
    p: { radius: 0.76, swirl: 1, underglow: 0.85 + 0.25 * steam, bloom: 1 },
    close: shrinkBrew,
  });
  if (soft) {
    fx.shape(glow, {
      name: 'brew', space: 'ground', pos: [0, 0, 0.02], size: mouth * 1.15, color: 'secondary', color2: 'primary', glow: 0.7,
      alpha: (u) => 0.24 + 0.07 * breathe(u), p: { radius: 0.9, power: 1.9 }, close: shrinkBrew,
    });
  }
  fx.light({
    name: 'brew', pos: [0, mouthY + 0.25], color: 'primary',
    intensity: (u) => (0.34 + 0.1 * breathe(u)) * (0.75 + 0.35 * steam), radius: mouth * 3.2 + rise * 0.6,
    close: { alpha: keys([0, 1], [0.6, 0]) },
  });

  // ---- steam: the rising column body as an upright volume of vapour, its procedural plume shape as fallback.
  const colW = mouth * 0.55 + 0.24 * rise * spread;
  const colH = rise * 0.64;
  fx.volume({
    name: 'steam', fallback: steamPlume, material: 'steam',
    color: 'secondary', color2: 'primary', color3: 'core',
    pos: [0, mouthY + rise * 0.56],
    size: [colW, colH],
    thickness: 0.9,
    density: (u) => (0.9 + 0.45 * steam) * (0.88 + 0.12 * breathe(u)) * (calm ? 0.95 : 1),
    turbulence: (0.85 + 0.32 * curlNow) * (calm ? 0.75 : 1),
    flow: 0.46 * (calm ? 0.62 : 1),
    glow: soft ? 0.15 : 0,
    p: {
      age: (u) => 0.18 + 0.08 * Math.sin(TAU * u),
      relief: (u) => 0.95 + 0.1 * Math.sin(TAU * u + 1.1),
      sway: (u) => 0.05 * curlNow * Math.sin(TAU * u),
    },
    close: shrinkCol,
  });

  // ---- puffs: soft steam clouds boiling out of the round mouth in a 3D cone, rising buoyantly through the column.
  const spreadNow = spread * (calm ? 0.7 : 1);
  const puffScale = (0.7 + 0.45 * steam) * (0.75 + 0.25 * mouth / 0.55);
  const coneH = mouth * 0.75 + 0.25;
  const coneR = mouth * 0.5 * (0.7 + 0.35 * spreadNow);
  fx.field({
    name: 'puffs', sprite: 'puff', material: 'steam', color: materialPaint('steam'),
    rate: rate * n,
    life: [1, 1.5],
    from3d: { shape: 'cone', r: coneR, h: coneH, at: [0, mouthY - 0.05, 0] },
    dir: UP,
    speed: [0.5 * rise, 0.82 * rise],
    gravity: -1.12 * rise,
    drag: 1.7,
    dragZ: 1.7,
    flow: { strength: 0.16 * curlNow, scale: 0.78, scroll: 0.55, z: 0.16 * curlNow },
    size: soft ? [0.18 * puffScale, 0.34 * puffScale] : [0.095 * puffScale * airy, 0.17 * puffScale * airy],
    sizeOver: keys([0, 0.3], [0.16, 0.86], [0.68, 1.08], [1, 1.12]),
    alpha: soft ? 0.5 + 0.12 * steam : 1,
    alphaOver: soft
      ? keys([0, 0], [0.16, 1], [0.68, 0.8], [1, 0])
      : keys([0, 0], [0.12, 1], [0.72, 1], [0.9, 0.4], [1, 0]),
    rot: [-0.5, 0.5], spin: calm ? [-0.15, 0.15] : [-0.5, 0.5],
    glow: soft ? 0.14 : 0,
    close: shrinkFast,
  });

  // ---- wisps: curling ribbon wisps of steam climbing in 3D helices out of the mouth, straight up but for the curl.
  const wispN = Math.max(1, Math.round(wisps * (calm ? 0.6 : 1)));
  const wispBase = (0.08 + 0.035 * mouth) * (0.7 + 0.4 * steam) * (pix ? 1.5 : flat ? 1.22 : 1);
  const helixR = mouth * 0.34 + 0.09 * rise * spread;
  for (let i = 0; i < wispN; i += 1) {
    const offset = wispN === 1 ? 0 : i / wispN;
    const phase = fx.rand.next() * TAU;
    const dirSign = i % 2 === 0 ? 1 : -1;
    const turns = (0.95 + 0.4 * curl) * dirSign;
    const tall = rise * (0.9 + 0.14 * fx.rand.next());
    fx.ribbon({
      name: 'wisps', at: 0, dur: PERIOD, segments: 26,
      path: (s, u) => {
        const w = (u + offset) % 1;
        const a = phase + TAU * turns * s + dirSign * 0.6 * w;
        const rad = helixR * (0.12 + 0.88 * s);
        return [Math.cos(a) * rad + lean * s * s * tall, mouthY + s * tall, Math.sin(a) * rad];
      },
      head: (u) => ease.outCubic(clamp01(((u + offset) % 1) / 0.8)),
      tail: (u) => ease.inOut(clamp01((((u + offset) % 1) - 0.14) / 0.86)),
      width: (u) => {
        const w = (u + offset) % 1;
        const env = Math.sin(Math.PI * w);
        if (env <= 0.001) return 0;
        const shape = flat ? env * (1 - 0.22 * w) : (0.72 + 0.34 * w) * env ** 1.05 * (1 - 0.32 * w * w);
        return wispBase * shape;
      },
      taper: (s) => Math.sin(Math.PI * s) ** 0.85,
      color: materialPaint('steam'), material: 'steam',
      alpha: flat ? 1 : (u) => {
        const w = (u + offset) % 1;
        return 0.72 * Math.sin(Math.PI * w) ** 0.85;
      },
      glow: flat ? 0 : 0.42,
      close: shrinkWisp,
    });
  }

  // ---- motes: bright condensation motes lifted inside the steam in a narrower 3D cone.
  fx.field({
    name: 'motes', sprite: 'mote', material: 'steam', color: materialPaint('steam'),
    rate: motes * n,
    life: [0.5, 1],
    from3d: { shape: 'cone', r: coneR * 0.72, h: coneH * 0.8, at: [0, mouthY - 0.03, 0] },
    dir: UP,
    speed: [0.6 * rise, 0.95 * rise],
    gravity: -1.35 * rise,
    drag: 1.45,
    dragZ: 1.45,
    flow: { strength: 0.12 * curlNow, scale: 0.9, scroll: 0.8, z: 0.12 * curlNow },
    size: flat ? [0.04, 0.06] : [0.044, 0.072],
    sizeOver: keys([0, 0.3], [0.2, 1], [0.8, 0.72], [1, 0]),
    alpha: soft ? 0.85 : 1,
    alphaOver: keys([0, 0], [0.14, 1], [0.7, 0.85], [1, 0]),
    glow: soft ? 0.6 : 0.06,
    close: shrinkFast,
  });

  fx.sound('hiss', { loop: true, volume: 0.24, pitch: 1.15 });
  fx.sound('whoosh', { when: 'stop', volume: 0.18, pitch: 1.35 });
}

export default defineEffect({
  id: 'smoke.cauldron-steam',
  title: 'Cauldron steam',
  category: 'smoke',
  kind: 'vapour',
  objects: ['cauldron'],
  use: 'A cauldron, pot or alchemist\'s brew sending thick steam straight up in a steady loop; place it on the ground at the pot and stop it when the brew settles.',
  find: {
    en: ['cauldron', 'cauldron steam', 'cauldron steam looping upward', 'steam loop', 'rising steam', 'brew steam', 'alchemist pot', 'boiling pot steam', 'potion cauldron'],
    zh: ['坩埚蒸汽', '坩埚', '蒸汽上升', '药锅蒸汽', '炼金锅', '煮沸蒸汽', '冒蒸汽'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.2,
  center: [0, 1.55],
  extentMax: 3.4,
  params: {
    mouth: { default: 0.55, min: 0.38, max: 1.0, about: 'Radius of the cauldron mouth and its pot, in units.' },
    height: { default: 2.2, min: 1.1, max: 3.2, about: 'How high the steam column climbs above the cauldron mouth, in units.' },
    rate: { default: 14, min: 4, max: 36, about: 'Soft steam puffs boiling up out of the cauldron per second.' },
    steam: { default: 1.0, min: 0.5, max: 1.8, about: 'Density and size of the rising steam: 0.5 thin wisps, 1.8 thick billowing clouds.' },
    spread: { default: 1.0, min: 0.35, max: 1.9, about: 'How wide the steam plume billows outward as it climbs.' },
    curl: { default: 1.0, min: 0.2, max: 2.2, about: 'How strongly the steam curls and swirls as it rises: 0.2 nearly straight, 2.2 lively roll.' },
    wisps: { default: 2, min: 1, max: 4, about: 'Curling ribbon wisps of steam rising out of the pot at once; rounded to a whole number.' },
    motes: { default: 5, min: 2, max: 14, about: 'Bright condensation motes lifted inside the steam per second.' },
  },
  variants: {
    witchBrew: {
      about: 'A thick, slow emerald brew: acid-green fumes rolling up lazily in heavy clouds.',
      colors: ['#9cff3d', '#3e8c18', '#d7ff8a'], speed: 0.8,
      params: { steam: 1.5, curl: 1.7, rate: 18, height: 2.4 },
    },
    alchemist: {
      about: 'A violet alchemist\'s cauldron: shimmering purple steam with extra wisps and sparkling motes.',
      colors: ['#ff8ae2', '#8d3cf0', '#fff0ff'],
      params: { wisps: 3, motes: 12, height: 2.6, curl: 1.3 },
    },
    simmer: {
      about: 'A small gentle kitchen pot: a low, slow simmer with thin steam and a single wisp.',
      params: { mouth: 0.42, height: 1.4, rate: 8, spread: 0.6, curl: 0.5, steam: 0.85, wisps: 1, motes: 3 },
      speed: 0.85,
    },
    boilingOver: {
      about: 'An over-hot cauldron at full boil: a fast, tall, dense column of steam with four curling wisps.',
      params: { height: 3.0, rate: 30, spread: 1.5, curl: 1.5, steam: 1.6, wisps: 4, motes: 9 },
      speed: 1.2,
    },
    cauldronMist: {
      about: 'A pale creamy pot: warm white mist billowing wide with four soft wisps.',
      colors: ['#fff4e0', '#e0b98a', '#ffffff'],
      params: { steam: 1.3, rate: 20, wisps: 4, motes: 8, height: 2.0, spread: 1.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
