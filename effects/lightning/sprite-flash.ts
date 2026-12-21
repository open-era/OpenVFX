import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { screenTint } from '../../shapes/basic.ts';
import { spriteArms, spriteColumn, spriteTendrils, stormBank } from '../../shapes/sprite-lightning.ts';

type Param = 'height' | 'width' | 'tendrils' | 'dangle' | 'splay' | 'forks' | 'reach' | 'jag' | 'storm' | 'sparks';

/** Total length of the sprite flash. */
const DURATION = 1.15;
/** Height of the foot of the column, just above the storm cloud bank. */
const BASE = 1.0;
/** Seconds after the start when the flash peaks. */
const HIT = 0.055;
const s = (sec: number): number => sec / DURATION;

/**
 * Both versions share one builder. `calm` is the reduced-motion version: no crackle, no filament wobble, a slower
 * rise, no screen flash or shake, and a dimmer light.
 */
function spriteFlash(fx: Fx<Param>, calm: boolean): void {
  const { height: H, width, tendrils, dangle, splay, forks, reach, jag, storm, sparks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  // Sizes follow the play's intensity a little, like a lightning bolt's width does.
  const W = width * fx.look.chunk * k;
  const D = dangle * k;
  const S = splay * k;
  const R = reach * k;
  const J = jag * (1 + 0.35 * fx.look.jitter);
  // One gentle lean for the whole play, shared by every layer so roots stay on the column.
  const lean = fx.rand.range(-0.28, 0.28) * (H / 4.4);

  // ---- Timing: one flash with a short flicker, dangling filaments extending below it, then a cool fade.
  const colAlpha = calm
    ? keys([0, 0.75], [s(0.06), 1], [s(0.32), 0.88], [s(0.64), 0.5], [s(0.78), 0.34], [s(0.88), 0])
    : keys([0, 0.45], [s(0.045), 1], [s(0.12), 1], [s(0.17), 0.62], [s(0.21), 0.95], [s(0.30), 0.8],
      [s(0.54), 0.6], [s(0.74), 0.42], [s(0.87), 0.18], [s(0.95), 0]);
  const columnGlow = calm
    ? keys([0, 0.55], [s(0.06), 1], [s(0.4), 0.62], [s(0.8), 0.22])
    : keys([0, 0.35], [s(0.05), 1], [s(0.14), 0.75], [s(0.2), 0.35], [s(0.25), 0.85], [s(0.45), 0.55], [s(0.75), 0.25]);
  const columnGrow = calm ? keys([0, 0.45], [s(0.16), 1]) : keys([0, 0.35], [s(0.08), 1]);
  const columnCool = keys([0, 0], [s(0.3), 0], [s(0.85), 1]);
  const tendrilAlpha = calm
    ? keys([0, 0.7], [s(0.08), 1], [s(0.4), 0.82], [s(0.62), 0.5], [s(0.78), 0.22], [s(0.88), 0])
    : keys([0, 0.4], [s(0.05), 1], [s(0.2), 1], [s(0.4), 0.8], [s(0.58), 0.52], [s(0.72), 0.25], [s(0.84), 0]);
  const tendrilGrow = calm ? keys([0, 0.18], [s(0.16), 1]) : keys([0, 0.04], [s(0.06), 0.3], [s(0.24), 1]);
  const armAlpha = calm
    ? keys([0, 0.72], [s(0.1), 1], [s(0.42), 0.8], [s(0.62), 0.5], [s(0.78), 0.2], [s(0.88), 0])
    : keys([0, 0.45], [s(0.07), 1], [s(0.22), 1], [s(0.42), 0.78], [s(0.6), 0.52], [s(0.74), 0.22], [s(0.86), 0]);
  const armGrow = calm ? keys([0, 0.12], [s(0.18), 1]) : keys([0, 0.02], [s(0.08), 0.35], [s(0.28), 1]);
  const stormAlpha = calm
    ? keys([0, 0.85], [s(0.08), 1], [s(0.45), 0.95], [s(0.72), 0.55], [s(0.88), 0])
    : keys([0, 0.8], [s(0.06), 1], [s(0.32), 1], [s(0.52), 0.88], [s(0.7), 0.5], [s(0.82), 0]);
  const stormLit = calm
    ? keys([0, 0.25], [s(0.08), 0.9], [s(0.35), 0.55], [s(0.75), 0.15])
    : keys([0, 0.2], [s(0.05), 1], [s(0.16), 0.55], [s(0.22), 0.85], [s(0.38), 0.35], [s(0.7), 0.12]);

  // ---- 1. Storm bank below: scenery under the sprite, wrapped in roles so a recolour reaches it.
  const stormHW = 2.6 * storm * k;
  const stormHH = 0.85 * Math.sqrt(storm) * k;
  fx.shape(stormBank, {
    name: 'storm', dur: DURATION, pos: [0, 0.02], size: [stormHW, stormHH],
    color: 'accent', color2: 'secondary', color3: 'core', alpha: stormAlpha, glow: 0.25,
    p: { lit: stormLit, hump: 0.55 },
  });

  // ---- 2. The vertical luminous column.
  const colHalo = 0.85 * k;
  const colMid = BASE + H * 0.5;
  const colHW = W + 0.6 * Math.abs(lean) + J + colHalo + 0.28;
  const colHH = H * 0.5 + colHalo + 0.32;
  fx.shape(spriteColumn, {
    name: 'column', dur: DURATION, pos: [0, colMid], size: [colHW, colHH],
    color: 'core', color2: 'primary', color3: 'secondary', alpha: colAlpha, glow: soft ? 0.92 : 0.5,
    p: {
      hw: colHW, hh: colHH, mid: colMid, base: BASE, len: H, width: W, jag: J, lean, grow: columnGrow,
      crackle: calm ? 0 : 18, settle: 0.22, halo: colHalo, glow: columnGlow, cool: columnCool,
    },
  });

  // ---- 3. Dangling filaments hanging below the lower half of the column.
  const tTop = BASE + H * 0.72 + 0.32;
  const tBot = -0.08;
  const tMid = (tTop + tBot) / 2;
  const tHH = (tTop - tBot) / 2;
  const tHW = 0.7 * W + 0.55 * Math.abs(lean) + 2.0 * J + S + 0.3;
  const TW = Math.max(0.032, W * 0.115);
  fx.shape(spriteTendrils, {
    name: 'tendrils', dur: DURATION, pos: [0, tMid], size: [tHW, tHH],
    color: 'core', color2: 'primary', color3: 'secondary', alpha: tendrilAlpha, glow: soft ? 0.85 : 0.3,
    p: {
      hw: tHW, hh: tHH, mid: tMid, base: BASE, colLen: H, colW: W, colLean: lean, colJag: J, width: TW,
      count: Math.round(tendrils), len: D, splay: S, jag: J, grow: tendrilGrow, motion: calm ? 0 : 1, glow: 0.85,
    },
  });

  // ---- 4. Forking arms: crooked branches that leave the upper column, arc out and droop down.
  const aTop = BASE + H * 0.86 + 0.4;
  const aBot = Math.min(0.0, BASE - 1.3 * R - 0.25);
  const aMid = (aTop + aBot) / 2;
  const aHH = (aTop - aBot) / 2;
  const aHW = 0.72 * W + 0.5 * Math.abs(lean) + 1.2 * J + 1.3 * R + 0.35;
  const AW = Math.max(0.032, W * 0.13);
  fx.shape(spriteArms, {
    name: 'arms', dur: DURATION, pos: [0, aMid], size: [aHW, aHH],
    color: 'core', color2: 'primary', color3: 'secondary', alpha: armAlpha, glow: soft ? 0.85 : 0.3,
    p: {
      hw: aHW, hh: aHH, mid: aMid, base: BASE, colLen: H, colW: W, colLean: lean, colJag: J,
      count: Math.round(forks), reach: R, width: AW, jag: J, grow: armGrow, motion: calm ? 0 : 1, glow: 0.85,
    },
  });

  // ---- 5. Glowing sparks shed along the column during the flash, falling under real gravity.
  fx.sprites({
    name: 'sparks', sprite: 'spark', at: HIT - 0.02, count: sparks * n, emit: 0.12,
    from: { shape: 'line', from: [-0.6 * W, BASE + H * 0.25], to: [0.6 * W, BASE + H * 0.8] },
    dir: Math.PI / 2, spread: 1.7, speed: [0.9 * k, 2.7 * k], gravity: 2.8, drag: 1.1,
    life: [0.35, 0.72], size: [0.048 * k, 0.085 * k], aspect: [2.4, 4.2],
    sizeOver: keys([0, 0.3], [0.14, 1], [0.62, 0.78], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  // ---- 6. One brief whole-screen flash as the sprite fires; reduced motion drops it, and it is left out over a
  // light backdrop where a pale flash would darken the scene.
  if (!calm && fx.look.backdrop !== 'light') {
    fx.post(screenTint, {
      name: 'flash', at: HIT, dur: 0.09, flash: true, color: 'core',
      alpha: keys([0, 0.28], [0.3, 0.16], [1, 0]),
    });
  }
  fx.light({
    name: 'flash', dur: DURATION, color: 'primary', intensity: (u) => (calm ? 1.3 : 2.7) * columnGlow(u),
    radius: 5.2 * k, pos: [0, BASE + H * 0.6],
  });
  fx.feel({ at: HIT, shake: calm ? 0.06 : 0.18, hitstop: calm ? 12 : 26 });
  fx.sound('zap', { volume: 0.72 });
  fx.sound('thunder', { at: HIT + 0.02, volume: calm ? 0.6 : 0.85 });
}

export default defineEffect({
  id: 'lightning.sprite-flash',
  title: 'Red sprite flash',
  category: 'lightning',
  use: 'Place high above a storm when a red sprite flashes: a vertical luminous column with dangling filaments and forking arms over a cloud bank.',
  find: {
    en: ['red sprite lightning', 'vertical red sprite flash', 'red sprite lightning flash', 'sprite lightning flash',
      'high altitude red sprite', 'dangling filament lightning', 'forking red sprite', 'transient luminous event',
      'storm sprite flash', 'upper atmosphere lightning'],
    zh: ['红色精灵闪电', '垂直红色精灵闪电', '红色精灵', '高空红色闪电', '精灵闪电'],
  },
  events: ['strike.lightning', 'spell.lightning', 'weather.thunder'],
  timing: 'once',
  duration: DURATION,
  extent: 4.1,
  extentMax: 6.0,
  center: [0, 2.5],
  elemental: true,
  kind: 'branch',
  objects: ['storm'],
  params: {
    height: { default: 4.4, min: 3, max: 6.2, about: 'Height of the vertical sprite column above the storm, in units.' },
    width: { default: 0.42, min: 0.24, max: 0.72, about: 'Half-width of the column at its widest point, in units.' },
    tendrils: { default: 10, min: 3, max: 16, about: 'Number of dangling filaments hanging below the column.' },
    dangle: { default: 1.9, min: 0.8, max: 2.8, about: 'Length of the longest dangling filaments, in units.' },
    splay: { default: 0.5, min: 0.05, max: 1, about: 'How far the tips of the dangling filaments spread sideways, in units.' },
    forks: { default: 2, min: 0, max: 5, about: 'Forking arms that branch out from the column and droop downward; 0 for none (a plain vertical column).' },
    reach: { default: 1.3, min: 0.6, max: 2.2, about: 'How far the forking arms reach sideways from the column, in units.' },
    jag: { default: 0.16, min: 0.04, max: 0.4, about: 'Sideways wiggle of the column, filaments and arms, in units.' },
    storm: { default: 1, min: 0.7, max: 1.45, about: 'Width of the storm cloud bank below the sprite, relative to the default bank.' },
    sparks: { default: 12, min: 3, max: 24, about: 'Glowing sparks shed along the column during the flash.' },
  },
  variants: {
    forked: {
      about: 'A forking red sprite: five crooked crimson arms branch sideways and droop while long red filaments hang over the storm.',
      colors: ['#ff3a2f', '#a80f1c', '#ff9a5c', '#fff0e4'],
      params: { forks: 5, reach: 2, tendrils: 14, dangle: 2.2, splay: 0.72, width: 0.48, height: 4.8 },
    },
    red: {
      about: 'A classic crimson red sprite: a scarlet column, blood-red dangling filaments and a warm glowing storm bank.',
      colors: ['#ff3a2f', '#a80f1c', '#ff9a5c', '#fff0e4'],
      params: { width: 0.46, tendrils: 11 },
    },
    jellyfish: {
      about: 'A wide jellyfish sprite with no forking arms, many long violet filaments and a broad low storm.',
      colors: ['#c86bff', '#5a24b8', '#ff8ae0', '#fff0ff'],
      params: { forks: 0, reach: 0.6, tendrils: 16, dangle: 2.6, splay: 0.95, width: 0.36, height: 5.2, storm: 1.25, jag: 0.28 },
    },
    distant: {
      about: 'A far-off sprite glimpsed over the storm: small, dim, slow and quiet, with no screen flash or shake.',
      scale: 0.58, opacity: 0.85, flash: 0, shake: 0, hitstop: 0, volume: 0.42, speed: 0.85,
      params: { sparks: 6, tendrils: 7, dangle: 1.3, width: 0.32, jag: 0.1 },
    },
  },
  build(fx) {
    spriteFlash(fx, false);
  },
  reduced(fx) {
    spriteFlash(fx, true);
  },
});
