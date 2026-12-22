import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { gritBed } from '../../shapes/earth-shifting-grit.ts';

type Control = 'push' | 'width' | 'berm' | 'grains' | 'grainSize' | 'clods' | 'speed' | 'spread' | 'dust' | 'claws';

const DURATION = 1.5;
const CLOD_DUR = 1.0;
const SHOVE = 0.26;

/** Builds the normal and reduced-motion (`calm`) plays from the same layers. */
function layGrit(fx: Fx<Control>, calm: boolean): void {
  const { push, width, berm, grains, grainSize, clods, speed, spread, dust, claws } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const calmK = calm ? 0.62 : 1;
  const salt = fx.rand.range(0, 10);
  const wobble = fx.rand.range(-0.08, 0.08);
  const fan = spread * calmK;

  // Geometry of the pushed grit bed, laid flat on the floor.
  const xL = -0.72;
  const xR = push + 0.18;
  const halfX = (xR - xL) / 2;
  const cx = (xL + xR) / 2;
  const halfY = width * 1.32;
  const originU = -cx / halfX;
  const crestU = (push - cx) / halfX;
  // Quick shove, then the piled berm keeps creeping a little forward as the grit settles.
  const shove = (u: number): number => 0.78 * ease.outCubic(clamp01(u / SHOVE)) + 0.22 * ease.smooth(clamp01((u - SHOVE) / 0.36));
  const frontX = (u: number): number => push * shove(u);
  const erode = keys([0, 0], [0.56, 0], [0.78, 0.22], [0.93, 0.52], [0.99, 0.86], [1, 1]);

  // 1. The patch of loose grit shoved over the floor: claw-scored bed behind, pushed-up berm ahead (`gritBed`).
  fx.shape(gritBed, {
    name: 'gritBed',
    space: 'ground',
    dur: DURATION,
    pos: [cx, 0, 0],
    size: [halfX, halfY],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u) => (u >= 0.999 ? 0 : 1),
    glow: 0,
    p: { aspect: halfY / halfX, origin: originU, crest: crestU, shift: shove, berm, claws: Math.round(claws), erode, salt },
  });

  // 2. Bright crest of the pushed-up berm, lifted a little off the floor (`ridge`).
  const ridgeWidth = keys([0, 0], [0.07, 1], [0.5, 0.95], [0.76, 0.45], [0.9, 0], [1, 0]);
  const ridgeLift = keys([0, 0.35], [0.12, 1], [0.55, 0.85], [0.86, 0.3], [1, 0]);
  fx.ribbon({
    name: 'ridge',
    space: 'ground',
    dur: DURATION,
    segments: 22,
    head: keys([0, 0.5], [0.13, 1], [1, 1]),
    tail: keys([0, 0.5], [0.15, 0], [0.86, 0], [0.93, 1], [1, 1]),
    path: (s, u) => {
      const a = 2 * s - 1;
      return [frontX(u) - 0.22 * halfX * a * a, a * width * 1.08, 0.06 + 0.14 * berm * (1 - a * a) * ridgeLift(u)];
    },
    width: (u) => 0.34 * berm * width * ridgeWidth(u),
    taper: (s) => Math.sin(Math.PI * s) ** 0.65,
    color: ['accent', 'core', 'accent'],
    alpha: 1,
    glow: soft ? 0.35 : 0,
  });

  // 3. Faceted clods and pebbles shoved off the berm: solid chunks tumbling and landing in 3D (`clods`).
  const clodCount = Math.max(1, Math.round(clods * fx.intensity * (calm ? 0.5 : 1)));
  const clodSize = (0.078 + 0.038 * grainSize) * k;
  const clodBase = (u: number): number => push * shove(clamp01((0.03 + u * CLOD_DUR) / DURATION));
  fx.mesh({
    name: 'clods',
    geometry: 'chunks',
    at: 0.03,
    dur: CLOD_DUR,
    count: clodCount,
    pos: (u) => [clodBase(u), 0, 0.05],
    radius: width * 0.5,
    size: (u) => clodSize * (0.62 + 0.38 * (1 - u)),
    speed: 0.92 * speed * k * calmK,
    lift: 2.35 * speed * k * calmK,
    gravity: 9.5,
    drag: 1.15,
    spin: calm ? 4 : 9,
    variation: 0.36,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.62,
    emissive: 0.16,
    erode: keys([0, 0], [0.58, 0.02], [0.74, 0.22], [0.94, 0.9], [1, 1]),
    alpha: 1,
    fallback: {
      shape: disc,
      spec: {
        at: 0.03,
        dur: CLOD_DUR,
        pos: (u) => [clodBase(u), 0],
        size: (u) => (0.18 + 0.34 * Math.min(push, 1.2)) * (0.62 + 0.38 * (1 - u)),
        color: 'primary',
        color2: 'secondary',
        alpha: keys([0, 0], [0.1, 1], [0.55, 1], [0.9, 0]),
        p: { radius: 0.72, hole: -0.1, bloom: 0 },
      },
    },
  });

  // 4. Coarse grit flung forward and up off the berm in a fan through space (`grit`).
  const grainK = grainSize * k;
  const grainCount = Math.max(1, Math.round(grains * fx.intensity * (calm ? 0.5 : 1)));
  const launch = speed * k * calmK;
  fx.sprites({
    name: 'grit',
    sprite: 'mote',
    at: 0.03,
    emit: 0.2,
    count: grainCount,
    life: [0.3, 0.55],
    from: { shape: 'disc', r: width * 0.5, at: [0.12, 0.04] },
    flight: { from3d: { shape: 'sphere', at: [0.12, 0.06, 0], r: width * 0.5 }, tilt: 0.55, dragZ: 2.6 },
    dir: 0.3 + wobble,
    spread: fan,
    speed: [1.0 * launch, 3.6 * launch],
    gravity: 6.5,
    drag: 1.6,
    size: [grainK * 0.052, grainK * 0.1],
    sizeOver: keys([0, 0.5], [0.12, 1], [0.68, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.06, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.22 : 0,
  });

  // 5. A wider, finer spray of grit skittering low over the sand (`fineGrit`).
  const fineCount = Math.max(1, Math.round(grains * 2.2 * fx.intensity * (calm ? 0.5 : 1)));
  fx.sprites({
    name: 'fineGrit',
    sprite: 'mote',
    at: 0.02,
    emit: 0.26,
    count: fineCount,
    life: [0.28, 0.56],
    from: { shape: 'disc', r: width * 0.68, at: [0.12, 0.02] },
    flight: { from3d: { shape: 'sphere', at: [0.12, 0.05, 0], r: width * 0.68 }, tilt: 0.42, dragZ: 3.0 },
    dir: 0.18 + wobble * 0.5,
    spread: fan * 1.25,
    speed: [0.6 * launch, 2.1 * launch],
    gravity: 5.0,
    drag: 2.2,
    size: [grainK * 0.032, grainK * 0.062],
    sizeOver: keys([0, 0.5], [0.1, 1], [0.7, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.65, 0.85], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.14 : 0,
  });

  // 6. Loose dust lifting in slow puffs off the shoved grit (`dust`); 0 for none.
  const dustCount = Math.round(dust * 5.5 * fx.intensity * (calm ? 0.5 : 1));
  if (dustCount > 0) {
    fx.sprites({
      name: 'dust',
      sprite: 'puff',
      at: 0.05,
      emit: 0.3,
      count: dustCount,
      life: [0.42, 0.84],
      from: { shape: 'disc', r: width * 0.62, at: [0.1, 0.08] },
      flight: { from3d: { shape: 'sphere', at: [0.1, 0.12, 0], r: width * 0.6 }, tilt: 0.85, dragZ: 2.4 },
      dir: 0.1,
      spread: fan * 1.15,
      speed: [0.3 * launch, 1.0 * launch],
      gravity: -0.35,
      drag: 2.6,
      size: [0.11 * k, 0.22 * k],
      sizeOver: keys([0, 0.5], [0.2, 1], [0.65, 0.9], [0.92, 0], [1, 0]),
      alpha: flat ? 1 : 0.72,
      alphaOver: keys([0, 0], [0.14, 1], [0.6, 0.8], [0.92, 0], [1, 0]),
      rot: [0, 6.28],
      spin: [-1.5, 1.5],
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.12 : 0,
    });
  }

  fx.feel({ at: 0.02, shake: 0.1 });
  fx.sound('whoosh', { pitch: 0.72, volume: 0.34 });
  fx.sound('hiss', { at: 0.16, pitch: 0.86, volume: 0.2 });
}

export default defineEffect({
  id: 'earth.shifting-grit',
  title: 'Shifting grit under pushing lizards',
  category: 'earth',
  use: 'Place on loose sand or gravel under shoving lizards or other braced bodies, so the grit under their feet shifts forward into a pushed-up berm with scattered grains and tumbling clods.',
  find: {
    en: [
      'shifting grit under pushing lizards',
      'grit shoved under pushing feet',
      'lizards pushing sand aside',
      'sand and gravel bulldozed by a shove',
      'grit shifting under a strong push',
      'ground scuffed by pushing claws',
    ],
    zh: ['蜥蜴推挤下的沙石', '脚下砂砾被推挤', '蜥蜴暗暗用力推沙', '泥沙被脚推起', '砂石滑动堆起'],
  },
  events: ['dash', 'footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  extentMax: 3.35,
  center: [0.5, 0],
  kind: 'grains',
  objects: [],
  elemental: true,
  params: {
    push: { default: 0.95, min: 0.55, max: 1.45, about: 'How far the grit under the push is shoved forward along +x, in units.' },
    width: { default: 0.6, min: 0.42, max: 0.8, about: 'Half width of the shifting patch of grit, in units.' },
    berm: { default: 1, min: 0.55, max: 1.45, about: 'Height and thickness of the pushed-up berm and its lit crest.' },
    grains: { default: 64, min: 24, max: 120, about: 'Number of coarse grit grains flung off the berm.' },
    grainSize: { default: 1, min: 0.68, max: 1.45, about: 'Size of the grit grains, clods and flecks.' },
    clods: { default: 12, min: 4, max: 20, about: 'Number of tumbling clods and pebbles shoved off the berm.' },
    speed: { default: 1, min: 0.65, max: 1.3, about: 'Launch speed of the flung grit and clods.' },
    spread: { default: 0.95, min: 0.5, max: 1.25, about: 'Fan angle of the flung grit in radians.' },
    dust: { default: 1, min: 0, max: 1.8, about: 'Amount and size of the dust lifting off the shifted grit; 0 for none.' },
    claws: { default: 5, min: 3, max: 8, about: 'Number of claw drag furrows scored into the shifting grit; rounded to a whole number.' },
  },
  variants: {
    desertSquall: {
      about: 'Warm ochre desert sand: a broad slow shove heaps a tall bright berm under drifting dust.',
      colors: ['#e0a154', '#6e3f25', '#ffe2a0', '#fff4d4'],
      params: { push: 1.15, width: 0.72, berm: 1.32, grains: 92, grainSize: 1.12, clods: 16, speed: 0.86, spread: 1.1, dust: 1.7, claws: 5 },
    },
    quickSkitter: {
      about: 'A quick narrow skitter: small fast lizards snap a short strip of grit forward with little dust.',
      params: { push: 0.62, width: 0.46, berm: 0.72, grains: 38, grainSize: 0.74, clods: 5, speed: 1.28, spread: 0.62, dust: 0.45, claws: 7 },
    },
    giantShove: {
      about: 'Huge slow lizards heave a wide deep bed of gravel into a towering berm of tumbling stones.',
      params: { push: 1.42, width: 0.78, berm: 1.42, grains: 116, grainSize: 1.4, clods: 20, speed: 0.82, spread: 1.18, dust: 0.9, claws: 3 },
    },
    dryGrit: {
      about: 'Dry stone grit with no dust cloud: a long rapid shove throws coarse pebbles and hard flecks.',
      params: { push: 1.25, width: 0.56, berm: 0.9, grains: 110, grainSize: 1.3, clods: 17, speed: 1.22, spread: 1.05, dust: 0, claws: 6 },
    },
    moonlit: {
      about: 'Cool pale grit sliding under dim blue moonlight with a low, quiet dust veil.',
      colors: ['#a9b8d8', '#3d4c73', '#eef6ff', '#ffffff'],
      params: { push: 0.9, width: 0.62, berm: 0.86, grains: 50, grainSize: 0.9, clods: 10, speed: 0.86, spread: 0.86, dust: 1.35, claws: 4 },
    },
  },
  build(fx) {
    layGrit(fx, false);
  },
  reduced(fx) {
    layGrit(fx, true);
  },
});
