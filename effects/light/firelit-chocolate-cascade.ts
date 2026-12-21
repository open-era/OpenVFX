import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { firelitCascade } from '../../shapes/firelit-cascade.ts';

type Param = 'radius' | 'span' | 'folds' | 'pour' | 'gloss' | 'flicker' | 'coverage' | 'embers';

// Four seconds: a whole number of drawings at 15 fps (toon: 60) and 12 fps (pixel: 48), so every loop closes cleanly.
const PERIOD = 4;
const RELEASE = 0.6;

/** Both normal and reduced-motion versions share one builder so they never drift apart. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { radius, span, folds, pour, gloss, flicker, coverage, embers } = fx.p as Record<Param, number>;
  const R = radius * Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, TAU);
  const motion = calm ? 0.22 : 1;
  const flk = flicker * (calm ? 0.28 : 1);
  const lightBg = fx.look.backdrop === 'light';
  // Unstyled, the cascade and its firelight take the warm roles (gold, bad, core) of a hearth; a element or a game's
  // recolour opens the ordinary paint roles so every colour given reaches the chocolate, light and glints.
  const warmCascade = !fx.look.element && !fx.recoloured('cascade');
  const warmLight = !fx.look.element && !fx.recoloured('firelight');
  const warmGlint = !fx.look.element && !fx.recoloured('glints');
  const p = { span, folds, pour, gloss, flicker: flk, coverage, phase, motion };
  const close = {
    size: keys([0, 1], [0.16, 0.93], [0.58, 0.2], [0.74, 0], [1, 0]),
    alpha: keys([0, 1], [0.5, 1], [0.72, 0], [1, 0]),
  };
  fx.shape(firelitCascade, {
    name: 'cascade', dur: PERIOD, size: R, close,
    color: warmCascade ? 'gold' : 'primary',
    color2: warmCascade ? 'bad' : 'secondary',
    color3: warmCascade ? (lightBg ? 'gold' : 'core') : 'accent',
    glow: 0, p: { ...p, pass: 0 },
  });
  fx.shape(firelitCascade, {
    name: 'firelight', dur: PERIOD, size: R, close,
    color: warmLight ? 'gold' : 'primary',
    color2: warmLight ? (lightBg ? 'gold' : 'core') : (lightBg ? 'primary' : 'core'),
    glow: 0.08, p: { ...p, pass: 1 },
  });
  fx.light({
    name: 'firelight', dur: PERIOD, color: warmLight ? 'gold' : 'primary', pos: [0, 0], radius: R * 0.95,
    intensity: u => fx.intensity * (calm ? 0.55 : 0.68 + 0.26 * (0.46 * Math.sin(TAU * u + phase)
      + 0.26 * Math.sin(2 * TAU * u + 1.3 * phase) + 0.16 * Math.sin(3 * TAU * u - 0.4 * phase))),
  });
  fx.shape(firelitCascade, {
    name: 'glints', dur: PERIOD, size: R, close,
    color: warmGlint ? 'gold' : 'accent',
    color2: warmGlint ? (lightBg ? 'gold' : 'core') : (lightBg ? 'accent' : 'core'),
    glow: 0.16, p: { ...p, pass: 2 },
  });
  fx.sprites({
    name: 'embers', sprite: 'mote', rate: Math.round(embers) * fx.intensity, life: [1, 2],
    from: { shape: 'box', w: 0.55 * R, h: 0.45 * R, at: [0, -0.15 * R] },
    dir: Math.PI / 2, spread: 0.85, speed: [0.03 * R, 0.09 * R], gravity: -0.05 * R, drag: 2.4,
    size: [0.03 * R, 0.06 * R],
    sizeOver: keys([0, 0.15], [0.25, 1], [0.8, 0.72], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.65, 0.85], [1, 0]),
    color: warmLight ? (lightBg ? ['gold', 'bad', 'bad'] : ['core', 'gold', 'bad']) : ['core', 'primary', 'secondary'],
    glow: 0.7, close: { size: keys([0, 1], [0.34, 0]) },
  });
  fx.sound('fire', { loop: true, volume: 0.13, pitch: 0.9 });
}

export default defineEffect({
  id: 'light.firelit-chocolate-cascade',
  title: 'Firelight across chocolate cascade',
  category: 'light',
  use: 'Place over a tiered chocolate cascade by a hearth or kitchen fire to cast flickering pools of firelight across its flowing ribbons.',
  find: {
    en: ['firelight flickering across chocolate cascade', 'firelight on flowing chocolate', 'flickering warm light on chocolate waterfall', 'torchlight on chocolate cascade', 'candle glow across cascading chocolate'],
    zh: ['火光在巧克力瀑布上闪烁', '闪烁火光照亮巧克力瀑布', '巧克力喷泉上的火光', '烛光映在流动的巧克力上'],
  },
  events: ['fire.burn'],
  timing: 'loop', duration: PERIOD, attack: 0.18, release: RELEASE,
  extent: 2.5, extentMax: 3.4,
  kind: 'lightcast', objects: ['cascade'], elemental: true, needs: ['light'],
  params: {
    radius: { default: 2.5, min: 1.4, max: 3.4, about: 'Half-size of the cascade and its runout pool in world units.' },
    span: { default: 0.62, min: 0.42, max: 0.78, about: 'Width of the chocolate fall relative to its height.' },
    folds: { default: 4.2, min: 2.6, max: 6.2, about: 'Number of glossy ribbons across the cascade.' },
    pour: { default: 1, min: 0.35, max: 1.8, about: 'How fast the chocolate runs over the tiers.' },
    gloss: { default: 0.9, min: 0.3, max: 1.4, about: 'Strength of the wet shine and glints on the chocolate.' },
    flicker: { default: 1, min: 0.25, max: 1.6, about: 'How far the firelight patches waver and pulse.' },
    coverage: { default: 0.42, min: 0.22, max: 0.68, about: 'How much of the cascade catches the firelight.' },
    embers: { default: 10, min: 0, max: 26, about: 'Embers drifting up per second; 0 for none.' },
  },
  variants: {
    darkFudge: {
      about: 'A slow, heavy dark fudge pours under deep amber firelight with only a few embers.',
      colors: ['#c96a2b', '#26120d', '#e8a05a', '#ffe7c2'],
      params: { pour: 0.6, folds: 3.2, gloss: 0.62, flicker: 1.15, coverage: 0.46, embers: 6 },
    },
    caramel: {
      about: 'A wide, bright caramel cascade races down its tiers in strong golden light.',
      colors: ['#ffab3d', '#8a3c12', '#ffe07a', '#fff6d2'],
      params: { pour: 1.6, span: 0.74, folds: 5.5, gloss: 1.3, coverage: 0.54, embers: 18 },
    },
    whiteChocolate: {
      about: 'A creamy white chocolate fall catches soft pale firelight with sparse embers.',
      colors: ['#e8c49a', '#6b4630', '#fff0d2', '#fffdf4'],
      params: { pour: 0.8, folds: 3.5, gloss: 1.15, coverage: 0.38, embers: 5 },
    },
    hearthGlow: {
      about: 'A big roaring hearth throws heavy wavering firelight across a slower, narrower cascade.',
      colors: ['#ff8a2a', '#4a1e12', '#ffd166', '#fff1bf'],
      params: { span: 0.52, pour: 0.55, gloss: 0.78, flicker: 1.55, coverage: 0.67, embers: 22 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
