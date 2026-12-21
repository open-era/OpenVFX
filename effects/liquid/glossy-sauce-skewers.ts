import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sauceBubbles, sauceCoat, skewerFood } from '../../shapes/glossy-sauce-skewers.ts';

type Params = 'rows' | 'pieces' | 'length' | 'chunkSize' | 'bubbles' | 'bubbleSize' | 'tempo' | 'coat' | 'gloss' | 'drops' | 'glints';

// Three seconds: a whole number of drawings at both 15 fps (toon) and 12 fps (pixel), so the loop never stutters.
const PERIOD = 3;
const RELEASE = 0.75;
const GAP = 0.95;
const TILT = 0.24;
const FAN = 0.045;

// Everything closes solidly by drawing in on itself: flat themes have no fade to hide behind.
const closeShape = { size: keys([0, 1], [0.35, 1.04], [0.72, 0.46], [0.9, 0]) };
const closeDrops = { size: keys([0, 1], [0.28, 0]) };

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const rows = Math.min(4, Math.max(2, Math.round(p.rows)));
  const pieces = Math.min(5, Math.max(3, Math.round(p.pieces)));
  const length = p.length;
  const chunkSize = p.chunkSize;
  const maxTilt = TILT + (rows - 1) * 0.5 * FAN;
  const rowSpan = (rows - 1) * GAP;
  const halfWidth = Math.max(1.11 * length, 0.64 * length + 0.52 * chunkSize, 0.65 * length + 0.95) + 0.08;
  const rowTop = 0.5 * rowSpan + Math.max(Math.sin(maxTilt) * 1.11 * length, Math.sin(maxTilt) * 0.64 * length + 0.36 * chunkSize);
  const dropTop = 0.5 * rowSpan + 1.1;
  const halfHeight = Math.max(rowTop, dropTop) + 0.1;
  const quad = Math.max(halfWidth, halfHeight);
  const seed = fx.rand.next();
  const tempo = calm ? 1 : p.tempo;
  const bubbles = calm ? Math.max(1, Math.round(p.bubbles * 0.62)) : p.bubbles;
  const geo = { q: quad, rows, pieces, len: length, csize: chunkSize, seed };

  // ---- the platter layers: skewers and food, glossy sauce coat, then bubbles on the glaze
  fx.shape(skewerFood, {
    name: 'skewers', size: quad, color: 'primary', color2: 'secondary', color3: 'secondary', glow: 0,
    p: { ...geo, mark: fx.look.chunk }, close: closeShape,
  });
  fx.shape(sauceCoat, {
    name: 'sauce', size: quad, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    p: { ...geo, coat: p.coat, gloss: p.gloss, sheen: calm ? 1 : Math.round(p.glints), mark: fx.look.chunk }, close: closeShape,
  });
  fx.shape(sauceBubbles, {
    name: 'bubbles', size: quad, color: 'accent', color2: 'primary', color3: 'core', glow: 0,
    p: { ...geo, coat: p.coat, bubbles, bsize: p.bubbleSize, tempo, gloss: p.gloss, mark: fx.look.chunk }, close: closeShape,
  });

  // ---- sauce droplets flung up as bubbles pop along the glaze; longest life (0.75 s) divides the 3 s period
  const dropRate = (calm ? 0 : p.drops) * fx.intensity;
  if (dropRate > 0) {
    fx.sprites({
      name: 'drops', sprite: 'drop', rate: dropRate, life: [0.42, 0.75],
      from: { shape: 'box', w: 1.25 * length, h: rowSpan + 1, at: [0, 0.1] },
      dir: Math.PI / 2, spread: 1.35, speed: [1.2, 2.6], gravity: 8.5, drag: 0.18,
      size: [0.045, 0.085], aspect: [1.2, 1.9], rot: 'velocity',
      sizeOver: keys([0, 0.55], [0.18, 1], [0.72, 0.82], [1, 0]),
      alphaOver: keys([0, 0.75], [0.16, 1], [0.68, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: fx.look.edge > 0.2 ? 0.65 : 0.2, close: closeDrops,
    });
  }

  fx.sound('hiss', { loop: true, volume: 0.22, pitch: 1.08 });
  fx.sound('bubble', { at: 0.38, volume: 0.22, pitch: 0.92 });
  fx.sound('bubble', { at: 1.42, volume: 0.18, pitch: 1.16 });
  fx.sound('pop', { at: calm ? 1.9 : 2.32, volume: 0.16, pitch: 1.12 });
}

export default defineEffect({
  id: 'liquid.glossy-sauce-skewers',
  title: 'Glossy sauce on skewers',
  category: 'liquid',
  use: 'Place over a platter of skewered food while a glossy sauce bubbles and sizzles along the glaze; stop it when the platter is served.',
  find: {
    en: ['glossy sauce bubbling on skewers', 'glazed kebab skewers', 'sticky glaze sizzling on kebabs', 'barbecue sauce bubbles on skewers', 'skewered food with shiny sauce'],
    zh: ['串烧上冒泡的亮泽酱汁', '烤串冒泡酱汁', '串串上的油亮酱汁', '刷酱烤串冒泡'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0,
  release: RELEASE,
  extent: 2.5,
  extentMax: 2.9,
  kind: 'bubbles',
  objects: ['skewers'],
  elemental: true,
  params: {
    rows: { default: 3, min: 2, max: 4, about: 'Skewers lying across the platter, rounded to whole skewers.' },
    pieces: { default: 4, min: 3, max: 5, about: 'Pieces of food threaded on each skewer, rounded to whole pieces.' },
    length: { default: 2.15, min: 1.75, max: 2.45, about: 'Half-length of each wooden skewer in effect units.' },
    chunkSize: { default: 1, min: 0.78, max: 1.24, about: 'Size of the glazed food pieces relative to the default.' },
    bubbles: { default: 3, min: 1, max: 4, about: 'Bubbles swelling on the glaze of each piece, rounded to whole bubbles.' },
    bubbleSize: { default: 1, min: 0.65, max: 1.45, about: 'Size of the sauce bubbles relative to the default.' },
    tempo: { default: 2, min: 1, max: 3, about: 'Bubble swell-and-pop cycles in each three-second loop, rounded to whole cycles.' },
    coat: { default: 0.6, min: 0.36, max: 0.88, about: 'Share of each piece covered by glossy sauce from the top down.' },
    gloss: { default: 1, min: 0.4, max: 1.6, about: 'Strength of the wet sheen and bright specular highlights along the glaze.' },
    drops: { default: 6, min: 2, max: 16, about: 'Sauce droplets flung off the bubbling glaze per second.' },
    glints: { default: 3, min: 1, max: 12, about: 'Sweeps of reflected light across the glaze per three-second loop, rounded to whole sweeps.' },
  },
  variants: {
    stickyGlaze: {
      about: 'A thick dark glaze clings to the skewers in slow, heavy bubbles with a deep shine.',
      colors: ['#a83c12', '#4f1608', '#ffd067'], speed: 0.85,
      params: { coat: 0.86, bubbles: 2, bubbleSize: 1.35, tempo: 1, gloss: 1.4, drops: 3, glints: 5 },
    },
    sizzling: {
      about: 'A quick hot sizzle throws bright droplets as small bubbles burst all along the skewers.',
      colors: ['#ff5a1c', '#9d1b0c', '#ffe36b'], speed: 1.35,
      params: { bubbles: 4, bubbleSize: 0.78, tempo: 3, drops: 16, glints: 11, gloss: 1.2 },
    },
    honeyGlaze: {
      about: 'A golden honey glaze coats thick pieces in a few large glossy bubbles with almost no spatter.',
      colors: ['#d8961e', '#7a430b', '#fff0a8'], speed: 0.9,
      params: { pieces: 3, chunkSize: 1.16, coat: 0.78, bubbles: 1, bubbleSize: 1.25, tempo: 1, drops: 2, glints: 6, gloss: 1.45 },
    },
    herbPlatter: {
      about: 'Four slender skewers crowd the platter under a fresh green herb glaze bubbling in quick little blisters.',
      colors: ['#4d9b2d', '#1f4a17', '#e3f08a'],
      params: { rows: 4, pieces: 5, chunkSize: 0.82, length: 2.42, bubbles: 4, bubbleSize: 0.8, tempo: 2, coat: 0.58, drops: 11, glints: 8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
