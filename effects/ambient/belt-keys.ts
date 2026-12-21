import { bump, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { beltKeys } from '../../shapes/belt-keys.ts';

type Params = 'keyCount' | 'swing' | 'swingRate' | 'fan' | 'keyLength' | 'ringDrop' | 'lag' | 'glints' | 'jingle';

/** Two seconds, so whole swings land on whole drawings in the stepped themes. */
const PERIOD = 2;
// The shape quad is square: the belt, ring and keys are drawn inside it in quad-height units.
const Q = 1.85;

/** Both versions share one builder; `calm` is the reduced-motion one: the keys barely sway and fewer marks fly off. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const rate = calm ? 1 : Math.max(1, Math.round(fx.p.swingRate));
  const swing = calm ? fx.p.swing * 0.4 : fx.p.swing;
  const lag = calm ? 0 : fx.p.lag;
  const pix = fx.look.theme.pixel > 0;
  const flat = fx.look.solid > 0;
  const p = {
    keys: Math.max(1, Math.round(fx.p.keyCount)),
    swing,
    swingRate: rate,
    fan: calm ? fx.p.fan * 0.6 : fx.p.fan,
    keyLength: fx.p.keyLength,
    ringDrop: fx.p.ringDrop,
    lag,
    beltReach: 0.68,
    beltY: 0.46,
    beltThick: 0.125,
  };
  const shrink = { size: fall(0.16, ease.in) };

  // The belt section: leather in accent, its shade in secondary, buckle and stitching in primary.
  fx.shape(beltKeys, {
    name: 'belt',
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    p: { ...p, part: 0 },
    size: Q,
    glow: 0.2,
    close: shrink,
  });
  // The key ring and the keys hanging from the belt loop: bright metal in primary, shine in core, shade in secondary.
  fx.shape(beltKeys, {
    name: 'keys',
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    p: { ...p, part: 1 },
    size: Q,
    glow: 0.45,
    close: shrink,
  });

  // Glints twinkling over the metal, each a brief flare.
  const out = keys([0, 1], [0.35, 0]);
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    rate: fx.p.glints * n * (calm ? 0.5 : 1),
    life: [0.3, 0.5],
    from: { shape: 'box', w: 1.7, h: 1.2, at: [0, 0.05] },
    speed: 0,
    size: [0.09, 0.15],
    sizeOver: bump(0.4),
    alphaOver: pix ? undefined : bump(0.4),
    spin: calm ? 0 : [-2, 2],
    color: ['core', 'primary'],
    glow: 1,
    close: { size: out },
  });
  // Tiny sparks shaken off the key tips as the bunch swings.
  fx.sprites({
    name: 'jingle',
    sprite: 'spark',
    rate: fx.p.jingle * n * (calm ? 0.5 : 1),
    life: [0.25, 0.5],
    from: { shape: 'line', from: [-0.42, -0.72], to: [0.42, -0.72] },
    dir: -Math.PI / 2,
    spread: 1.8,
    speed: [0.5, 1.2],
    drag: 2.5,
    gravity: 2.2,
    size: [0.035, 0.055],
    aspect: [1.8, 3],
    sizeOver: fall(0.25),
    alphaOver: pix || flat ? undefined : fade(0.1, 0.5),
    color: ['core', 'primary'],
    glow: 1,
    close: { size: out },
  });

  fx.sound('sparkle', { loop: true, volume: 0.3 });
}

export default defineEffect({
  id: 'ambient.belt-keys',
  title: 'Belt keys',
  category: 'ambient',
  kind: 'jolt',
  objects: ['belt', 'keys'],
  use: 'A ring of keys hangs from a belt loop and swings together at the hip; play it on a guard, keeper or walker for as long as they stand or walk.',
  find: {
    en: ['keys swinging from belt', 'belt keys', 'key ring', 'jingle keys', 'keys at hip', 'hanging keys', 'guard keys', 'key chain'],
    zh: ['腰间钥匙', '钥匙串', '腰带钥匙', '摆动的钥匙', '叮当钥匙'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  attack: 0.25,
  extent: 1.5,
  extentMax: 1.85,
  params: {
    keyCount: { default: 4, min: 3, max: 8, about: 'Keys hanging on the ring. Rounded to a whole number.' },
    swing: { default: 0.45, min: 0.08, max: 0.56, about: 'How far the bunch swings from side to side, in radians: 0.08 barely moves, 0.56 throws it wide.' },
    swingRate: { default: 2, min: 1, max: 4, about: 'Swings of the bunch every 2 s. Rounded to a whole number.' },
    fan: { default: 0.46, min: 0.08, max: 0.54, about: 'How widely the keys fan out either side of straight down, in radians.' },
    keyLength: { default: 0.52, min: 0.36, max: 0.64, about: 'Length of the keys from the ring to the tip.' },
    ringDrop: { default: 0.22, min: 0.1, max: 0.25, about: 'How far the key ring hangs below the belt.' },
    lag: { default: 0.08, min: 0, max: 0.2, about: 'How much later each key swings than the one before it, as a share of the swing; 0 swings them all together.' },
    glints: { default: 6, min: 0, max: 12, about: 'Glints twinkling on the metal per second; 0 for none.' },
    jingle: { default: 4, min: 0, max: 9, about: 'Tiny sparks shaken off the key tips per second; 0 for none.' },
  },
  variants: {
    brass: {
      about: 'Bright brass keys on a red-brown leather belt with extra glints and sparks, for a flashy guard.',
      colors: ['#ffcf4a', '#6e2c1f', '#b8462a', '#fff3c4'],
      params: { glints: 10, jingle: 6 }, pitch: 1.15,
    },
    heavy: {
      about: 'A heavy bunch of big long iron keys swinging slowly and trailing behind one another, for a jailer or gatekeeper.',
      colors: ['#8fa3b8', '#3a4657', '#5b3a29', '#dfe9f2'],
      params: { keyCount: 8, keyLength: 0.58, ringDrop: 0.24, swing: 0.48, swingRate: 1, fan: 0.46, lag: 0.16, jingle: 5 },
      pitch: 0.7,
    },
    quick: {
      about: 'Many short keys on a tight ring swinging fast and chattering, for a quick runner or a nimble rogue.',
      params: { keyCount: 8, keyLength: 0.36, swing: 0.54, swingRate: 4, fan: 0.54, lag: 0, glints: 9, jingle: 9 },
      pitch: 1.35,
    },
    still: {
      about: 'Pale silver keys hanging almost still with only a few glints and no sparks, for a quiet or ghostly watchman.',
      colors: ['#cfe3ff', '#3c4f7a', '#7c8aa6', '#ffffff'],
      params: { swing: 0.1, swingRate: 1, lag: 0, glints: 2, jingle: 0 },
      parts: { jingle: { off: true } },
      speed: 0.8, pitch: 1.25, volume: 0.15,
    },
    rust: {
      about: 'Rusty iron keys on a worn leather belt shedding a steady fall of orange rust flakes as the bunch swings, for a neglected or rain-worn guard.',
      colors: ['#a8552b', '#5c2d18', '#593a26', '#e09a5e'],
      params: { swing: 0.4, swingRate: 1, glints: 0, jingle: 9, lag: 0.12 },
      parts: {
        jingle: { colors: ['#d0742f', '#8a3f1c'], size: 2.3, glow: 0 },
      },
      intensity: 2,
      gravity: 1.6,
      speed: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
