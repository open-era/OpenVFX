// A pale gold cloth hangs in a last band of low sunlight: the warm light glides down its pleats, then fades
// and bleaches the cloth pale, the floor pool pales and the cloth lifts away from the hem.
// Built 3D-first: the cloth is a height-field surface lit by a directional sun, the pool lies on the ground
// plane, and the dust motes are emitted in a 3D box with depth and buoyant rise.
import { clamp01, defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { paleDrape, palePool } from '../../shapes/sunlit-cloth-fade.ts';

type Param = 'span' | 'folds' | 'depth' | 'sway' | 'band' | 'hold' | 'pale' | 'sun' | 'pool' | 'motes' | 'glints';

function drape(fx: Fx<Param>, calm: boolean): void {
  const { span, folds, depth, sway, band, hold, pale, sun, pool, motes, glints } = fx.p;
  const phase = fx.rand.angle();
  const own = (part: string, role: Role, plain: Role): Role => (fx.recoloured(part) ? role : plain);
  const dur = fx.duration;

  // The sun holds, then fades over the next 0.4 of the play; the dye bleaches pale as it leaves.
  const fadeEnd = Math.min(0.86, hold + 0.4);
  const sunCurve = keys([0, 0], [0.05, 1], [hold, 1], [fadeEnd, 0], [1, 0]);
  const paleCurve = keys([0, 0], [hold, 0.08], [fadeEnd, 1], [1, 1]);
  const bandPos = keys([0, 0.84], [hold, 0.66], [fadeEnd, 0.2], [1, 0.14]);
  const recedeCurve = keys([0, 0], [0.66, 0], [0.9, 1], [1, 1]);
  const poolSize = keys([0, 0.55], [0.08, 1], [fadeEnd, 0.62], [1, 0.22]);
  const endAlpha = keys([0, 1], [0.84, 1], [0.92, 0], [1, 0]);
  const swing = (calm ? 0.14 : 1) * sway;

  const clothHalf: [number, number] = [span * 1.12, span * 0.92];
  const shared = {
    folds, depth, sway: swing, band, phase,
    sun: (u: number) => sun * sunCurve(u),
    pale: (u: number) => pale * paleCurve(u),
    pos: bandPos,
  };

  // The pool of sunlight thrown on the floor beneath the cloth, behind it.
  fx.shape(palePool, {
    name: 'pool', space: 'ground', pos: [0, -1.2], size: [pool * 1.3, pool * 1.3], glow: 0.3,
    alpha: endAlpha,
    color: own('pool', 'primary', 'gold'), color2: 'core', color3: 'secondary',
    p: {
      radius: (u: number) => 0.9 * poolSize(u),
      sun: (u: number) => clamp01(0.9 * sun * sunCurve(u)),
      pale: (u: number) => pale * paleCurve(u),
      phase,
    },
  });

  // The hanging gold cloth the light falls on.
  fx.shape(paleDrape, {
    name: 'cloth', size: clothHalf, glow: 0, alpha: endAlpha,
    color: own('cloth', 'primary', 'gold'), color2: 'secondary', color3: own('cloth', 'accent', 'core'),
    p: { ...shared, layer: 0, recede: recedeCurve },
  });

  // The band of sunlight gliding down the folds and paling away.
  fx.shape(paleDrape, {
    name: 'sunlight', size: clothHalf, glow: 0.42, alpha: endAlpha,
    color: own('sunlight', 'primary', 'gold'), color2: 'core', color3: own('sunlight', 'accent', 'secondary'),
    p: { ...shared, layer: 1, recede: recedeCurve },
  });

  // Sparkles on the sunlit fold crests, thinning as the light goes.
  const glintCount = Math.round(glints * fx.intensity);
  if (glintCount > 0) {
    fx.sprites({
      name: 'glints', sprite: 'flare', count: glintCount, at: 0.06, emit: 0.62 * dur,
      life: [0.32, 0.66], from: { shape: 'box', w: 1.5 * span, h: 1.5 * span, at: [0, 0.04] },
      speed: [0, 0.04], drag: 1.2, size: [0.07, 0.14], sizeOver: keys([0, 0], [0.35, 1], [1, 0]),
      alphaOver: fade(0.16, 0.45), spin: [-1.6, 1.6],
      color: fx.recoloured('glints') ? ['core', 'primary', 'secondary'] : ['core', 'gold', 'secondary'], glow: 0.95,
    });
  }

  // Dust motes drifting through the beam in three dimensions.
  const moteCount = Math.round(motes * fx.intensity);
  if (moteCount > 0) {
    fx.field({
      name: 'motes', sprite: 'mote', count: moteCount, at: 0.08, emit: 0.48 * dur,
      from3d: { shape: 'box', w: 1.9 * span, h: 1.5 * span, d: 0.9, at: [0, 0.06, 0] },
      life: [0.85, 1.35], speed: [0.02, 0.16], gravity: -0.28, drag: 0.9, dragZ: 0.8,
      flow: { strength: 0.07, scale: 0.6, scroll: 0.5, z: 0.06 },
      size: [0.045, 0.11], sizeOver: keys([0, 0.2], [0.25, 1], [1, 0.3]), alphaOver: fade(0.14, 0.42),
      color: fx.recoloured('motes') ? ['core', 'primary', 'secondary'] : ['core', 'gold', 'secondary'],
      glow: 0.9,
    });
  }

  // A warm light on the scene for hosts that light their world.
  fx.light({
    name: 'sunlight', color: own('sunlight', 'primary', 'gold'),
    intensity: (u: number) => sun * sunCurve(u) * (0.85 + 0.15 * Math.sin(u * 9 + phase)),
    radius: 2.6 * span * 0.55,
  });

  fx.sound('shimmer', { at: 0.04, volume: 0.17, pitch: 0.82 });
  fx.sound('sweep', { at: 0.28, volume: 0.1, pitch: 0.68 });
}

export default defineEffect({
  id: 'light.sunlit-cloth-fade',
  title: 'Sunlight fading on pale gold cloth',
  category: 'light',
  use: 'Place over a hanging cloth or banner when warm sunlight lingers on it, then fades and bleaches the dye pale.',
  find: {
    en: ['sunlight fading on gold cloth', 'pale gold cloth at dusk', 'fading sun on hanging fabric', 'gold cloth bleaching pale', 'last light on a drape'],
    zh: ['阳光渐退的金色布料', '褪成淡色的金布', '暮光中的金色挂布', '逐渐变淡的日光与布'],
  },
  events: ['level.start', 'spawn'],
  timing: 'once',
  duration: 3.4,
  extent: 2.35,
  extentMax: 2.95,
  kind: 'sweep',
  objects: ['cloth'],
  params: {
    span: { default: 1.9, min: 1.35, max: 2.5, about: 'Half-width of the hanging cloth in units.' },
    folds: { default: 4.6, min: 2.4, max: 7.4, about: 'Number of vertical pleats across the cloth.' },
    depth: { default: 0.62, min: 0.25, max: 0.95, about: 'Depth of the folds, from shallow ripples to steep creases.' },
    sway: { default: 0.5, min: 0.1, max: 1, about: 'How far the hem sways in the light breeze.' },
    band: { default: 0.5, min: 0.2, max: 0.9, about: 'Half-width of the band of sunlight crossing the folds.' },
    hold: { default: 0.32, min: 0.15, max: 0.58, about: 'Fraction of the play the sunlight holds before it starts to fade.' },
    pale: { default: 0.86, min: 0.35, max: 1, about: 'How pale and washed out the cloth turns as the sun leaves.' },
    sun: { default: 0.9, min: 0.45, max: 1, about: 'Strength of the sunlight on the cloth and the pool on the floor.' },
    pool: { default: 1, min: 0.45, max: 1.5, about: 'Size of the pool of sunlight on the floor under the cloth.' },
    motes: { default: 72, min: 0, max: 140, about: 'Dust motes drifting in the light; 0 for none.' },
    glints: { default: 16, min: 0, max: 30, about: 'Sparkles catching the fold crests; 0 for none.' },
  },
  variants: {
    dusk: {
      about: 'Heavy velvet pleats in deep amber dim slowly to dusty rose as the sun sets.',
      colors: ['#ff9a3c', '#7a2c3d', '#ffd9a8', '#fff5e0'],
      params: { depth: 0.84, folds: 6.2, band: 0.36, pale: 0.68, hold: 0.44, sway: 0.3 },
      speed: 0.85,
    },
    sheer: {
      about: 'A thin pale linen curtain catches a brief flare of morning sun and bleaches nearly white.',
      colors: ['#fff1cc', '#b9a58a', '#ffe3a1', '#ffffff'],
      params: { folds: 3, depth: 0.38, band: 0.74, hold: 0.2, pale: 1, glints: 6 },
      parts: { pool: { off: true } },
      speed: 1.15,
    },
    lastLight: {
      about: 'Only a narrow sliver of late sun lingers along one fold before the cloth pales and lifts away, with almost no motes.',
      colors: ['#ffcf7a', '#6d5470', '#fff0c4', '#fffaf0'],
      params: { band: 0.24, sun: 0.6, hold: 0.55, pale: 0.92, motes: 14, sway: 0.85, folds: 3.4 },
    },
    heavyVelvet: {
      about: 'A deep crimson velvet drape with thick, slow folds and bright crest glints under a broad warm sun.',
      colors: ['#e0525a', '#4b1738', '#ffc48c', '#fff0da'],
      params: { depth: 0.92, folds: 5.4, band: 0.68, hold: 0.26, pale: 0.55, glints: 26, pool: 1.35, sway: 0.25 },
    },
  },
  build(fx) { drape(fx, false); },
  reduced(fx) { drape(fx, true); },
});
