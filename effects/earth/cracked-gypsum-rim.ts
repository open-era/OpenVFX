import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { crustChip, crustRim, sandPatch } from '../../shapes/earth-cracked-gypsum-rim.ts';

type Param =
  | 'rimWidth'
  | 'sandRadius'
  | 'crackWidth'
  | 'plates'
  | 'spreadSpeed'
  | 'flakes'
  | 'dust'
  | 'grains'
  | 'glints';

const DURATION = 2.7;
const UP = Math.PI / 2;

/** Shared builder for both standard and reduced-motion playback. */
function buildRim(fx: Fx<Param>, calm: boolean): void {
  const { rimWidth, sandRadius, crackWidth, plates, spreadSpeed, flakes, dust, grains, glints } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const calmK = calm ? 0.6 : 1;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const phase = fx.rand.next();

  // Geometry in effect units: the clean sand centre inside a cracked crust rim that spreads outward by rimWidth.
  const rimR = sandRadius + rimWidth;
  const quad = rimR * 1.3;
  const innerR = sandRadius * 0.84;
  const innerUv = innerR / quad;
  const outerUv = rimR / quad;
  // The sand patch runs under the whole crust and slightly past its broken outer margin.
  const sandQuad = rimR * 1.443;
  const midR = (innerR + rimR) * 0.5;

  // Rim growth window: faster spreadSpeed opens the crust sooner.
  const growEnd = Math.min(0.62, Math.max(0.22, 0.46 / Math.max(0.3, spreadSpeed)));
  const growSec = growEnd * DURATION;
  const growth = (u: number): number => (calm ? 1 : ease.outCubic(clamp01(u / growEnd)));
  // Reduced motion: the formed cracked patch grows in slowly from small instead of popping in at full size.
  const calmGrow = (u: number): number => 0.16 + 0.84 * ease.outCubic(clamp01(u / 0.46));
  const split = 0.03 + 0.04 * crackWidth;

  // 1. The sand patch: rippled sand under and around the cracked crust rim.
  fx.shape(sandPatch, {
    name: 'sand',
    space: 'ground',
    dur: DURATION,
    size: (u: number): number => sandQuad * (calm ? calmGrow(u) : 1),
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    glow: flat ? 0 : 0.05,
    alpha: calm ? keys([0, 1], [0.82, 1], [0.96, 0], [1, 0]) : keys([0, 0], [0.05, 1], [0.82, 1], [0.96, 0], [1, 0]),
    p: { radius: 0.88, ripple: 5.2, phase },
  });

  // 2. The white cracked gypsum rim: plates grow outward from the sand edge, cracks open to sand, then it recedes.
  fx.shape(crustRim, {
    name: 'rim',
    space: 'ground',
    dur: DURATION,
    size: (u: number): number => quad * (calm ? calmGrow(u) : 1),
    color: 'core',
    color2: 'secondary',
    color3: 'primary',
    glow: soft ? 0.1 : 0.03,
    alpha: keys([0, 1], [0.82, 1], [0.96, 0], [1, 0]),
    p: {
      inner: innerUv,
      outer: (u: number): number => innerUv + (outerUv - innerUv) * growth(u),
      split: (u: number): number => (calm ? split : split * (0.22 + 0.78 * ease.outCubic(clamp01(u / Math.max(0.22, growEnd))))),
      plates,
      breakup: 1,
      retract: 0,
      phase,
      solid: flat ? 1 : 0,
    },
  });

  // 3. Solid crust chips popping off the cracking rim and tumbling back down under gravity in 3D.
  if (flakes > 0) {
    const chipDur = 0.95;
    const chipAt = Math.max(0.12, growSec * 0.52);
    const chipSize = 0.19 * k * Math.sqrt(sandRadius / 0.95);
    const chipShape = keys([0, 0.14], [0.10, 1], [0.72, 0.92], [0.94, 0.12], [1, 0]);
    const chipSlow = calm ? 0.58 : 1;
    fx.mesh({
      name: 'crustChips',
      geometry: 'chunks',
      at: chipAt,
      dur: chipDur,
      count: Math.max(1, Math.round(flakes * calmK * n)),
      pos: [0, 0, 0.06],
      radius: midR,
      speed: 0.95 * k * (0.7 + 0.45 * rimWidth) * chipSlow,
      lift: 3.5 * k * chipSlow,
      gravity: 9.0,
      drag: 0.55,
      spin: calm ? 3.2 : 6.5,
      variation: 0.42,
      tilt: 0.24,
      size: (u: number): number => chipSize * chipShape(u),
      color: 'core',
      color2: 'secondary',
      color3: 'primary',
      rim: 0.65,
      emissive: 0.08,
      fallback: {
        shape: crustChip,
        spec: {
          name: 'crustChips',
          at: chipAt,
          dur: chipDur,
          pos: (u: number): [number, number] => [0, 0.16 + 0.36 * Math.sin(Math.PI * clamp01(u))],
          size: (u: number): number => chipSize * 1.35 * chipShape(u),
          color: 'core',
          color2: 'secondary',
          color3: 'primary',
          glow: 0.08,
          p: { turn: 0.4 + 2.6 * phase },
        },
      },
    });
  }

  // 4. Dry gypsum dust puffs lifting off the fresh cracks through space and settling.
  if (dust > 0) {
    const dustScale = Math.sqrt(sandRadius / 0.95) * k;
    fx.field({
      name: 'dust',
      sprite: 'puff',
      at: Math.max(0.1, growSec * 0.38),
      emit: 0.55,
      count: Math.max(1, Math.round(dust * calmK * n)),
      life: [0.7, 1.12],
      from3d: { shape: 'box', w: rimR * 1.4, h: 0.14, d: rimR * 1.4, at: [0, 0.07, 0] },
      dir: UP,
      spread: 1.15,
      tilt: 0.32,
      speed: calm ? [0.1, 0.32] : [0.16, 0.55],
      gravity: 0.16,
      drag: 1.5,
      size: [0.15 * dustScale, 0.30 * dustScale],
      sizeOver: flat
        ? keys([0, 1], [0.22, 1], [0.72, 0.86], [1, 0])
        : keys([0, 0.45], [0.22, 1.05], [0.72, 0.95], [1, 0.1]),
      alphaOver: keys([0, 0], [0.16, 1], [0.62, 0.8], [0.9, 0.3], [1, 0]),
      rot: [0, TAU],
      spin: [-0.8, 0.8],
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.12 : 0.03,
    });
  }

  // 5. Loose sand grains and crust grit kicked up from the rim and falling back under gravity in 3D.
  if (grains > 0) {
    const grainK = k * Math.sqrt(sandRadius / 0.95);
    const grainSlow = calm ? 0.62 : 1;
    fx.field({
      name: 'grains',
      sprite: 'mote',
      at: Math.max(0.08, growSec * 0.32),
      emit: 0.5,
      count: Math.max(1, Math.round(grains * calmK * n)),
      life: [0.32, 0.62],
      from3d: { shape: 'box', w: rimR * 1.4, h: 0.1, d: rimR * 1.4, at: [0, 0.05, 0] },
      dir: UP,
      spread: 1.45,
      tilt: 0.42,
      speed: [0.55 * grainK * grainSlow, 1.5 * grainK * grainSlow],
      gravity: 6.2,
      drag: 1.1,
      size: [0.034 * k, 0.075 * k],
      aspect: [1, 1.6],
      rot: [0, TAU],
      spin: calm ? [-3, 3] : [-8, 8],
      sizeOver: keys([0, 0.9], [0.16, 1], [0.7, 0.85], [1, 0]),
      alphaOver: keys([0, 1], [0.06, 1], [0.68, 1], [0.94, 0]),
      color: ['core', 'accent', 'primary', 'secondary'],
      glow: soft ? 0.3 : 0.06,
    });
  }

  // 6. Bright selenite glints catching the light along the newly broken rim, lifting slightly off the floor.
  if (glints > 0) {
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      space: 'ground',
      at: Math.max(0.1, growSec * 0.55),
      emit: 0.55,
      count: Math.max(1, Math.round(glints * calmK * n)),
      life: [0.26, 0.52],
      from: { shape: 'ring', r: midR },
      speed: [0.02, 0.28],
      drag: 2.2,
      size: [0.08 * k, 0.165 * k],
      rot: [0, TAU],
      spin: calm ? [-0.5, 0.5] : [-2.4, 2.4],
      sizeOver: keys([0, 0], [0.2, 1], [0.7, 0.62], [1, 0]),
      alphaOver: fade(0.12, 0.3),
      color: ['core', 'accent'],
      glow: 0.9,
      depthOffset: (p): number => 0.03 + (p.r[3] - 0.5) * 0.42 * p.u,
    });
  }

  // Soft light pulse as the fresh broken crust catches the sun.
  fx.light({
    name: 'rim',
    dur: 1.0,
    color: 'core',
    intensity: keys([0, 0.1], [0.26, calm ? 0.45 : 0.85], [1, 0]),
    radius: rimR * 2.3,
  });

  fx.sound('heavy', { at: 0.06, pitch: 0.62, volume: 0.5 });
  fx.sound('hiss', { at: 0.12, pitch: 1.22, volume: 0.22 });
  fx.sound('pop', { at: growSec * 0.72, pitch: 0.72, volume: 0.46 });
  fx.sound('sparkle', { at: Math.max(0.2, growSec * 0.5), pitch: 1.1, volume: 0.28 });
  fx.feel(calm ? { hitstop: 18 } : { shake: 0.22, hitstop: 20 });
}

export default defineEffect({
  id: 'earth.cracked-gypsum-rim',
  title: 'Cracked gypsum rim on sand',
  category: 'earth',
  kind: 'creep',
  objects: ['sand'],
  use: 'Play on a patch of sand when a pale gypsum crust spreads outward and cracks into a broken rim around the sand, shedding crust chips, dust and glints.',
  find: {
    en: [
      'white cracked rim on sand',
      'cracked gypsum rim',
      'white crust ring',
      'salt crust border',
      'cracked rim on sand',
      'gypsum ring around sand',
      'desert crust rim',
    ],
    zh: ['沙地白色裂纹边', '石膏裂纹环', '白色龟裂边缘', '沙地盐壳圈', '沙地白边裂开'],
  },
  events: ['break.stone', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 3.4,
  // With sandRadius 1.35 and rimWidth 1.9 the sand margin reaches about 4.3 units; flying grains stay inside 4.5.
  extentMax: 4.7,
  elemental: true,
  params: {
    rimWidth: {
      default: 1.35,
      min: 0.7,
      max: 1.9,
      about: 'Width of the cracked gypsum crust rim beyond the sand patch edge in units.',
    },
    sandRadius: {
      default: 0.95,
      min: 0.7,
      max: 1.35,
      about: 'Radius of the clean sand centre surrounded by the cracked rim in units.',
    },
    crackWidth: {
      default: 0.85,
      min: 0.35,
      max: 1.3,
      about: 'How wide the cracks between the crust plates open: 0.35 is tight hairlines, 1.3 is broad fissures.',
    },
    plates: {
      default: 3,
      min: 2.2,
      max: 5,
      about: 'How many crust plates pack around the rim: lower makes big slabs, higher makes small mosaic plates.',
    },
    spreadSpeed: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'How fast the crust rim spreads outward and its cracks open: 0.55 creeps slowly, 1.8 snaps out at once.',
    },
    flakes: {
      default: 14,
      min: 0,
      max: 28,
      about: 'Solid crust chips that pop off the cracking rim and tumble back down; 0 for none.',
    },
    dust: {
      default: 12,
      min: 0,
      max: 26,
      about: 'Dry gypsum dust puffs lifting from the opening cracks; 0 for none.',
    },
    grains: {
      default: 90,
      min: 0,
      max: 200,
      about: 'Loose sand grains and crust grit kicked up from the rim; 0 for none.',
    },
    glints: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Bright fresh-edge glints twinkling along the broken rim; 0 for none.',
    },
  },
  variants: {
    whiteRim: {
      about: 'A bright chalk-white gypsum rim on warm pale sand with crisp cracks and a light scatter of dust.',
      colors: ['#f2efe6', '#8e877b', '#e8c88c', '#ffffff'],
      params: { rimWidth: 1.35, crackWidth: 0.95, plates: 3, flakes: 16, dust: 12, grains: 90, glints: 12 },
    },
    saltPan: {
      about: 'A wide, slow salt-pan crust with fine dense plates, hairline cracks, few chips and quiet dust.',
      colors: ['#dfe9ef', '#6f8898', '#d8c59b', '#f6fbfd'],
      speed: 0.9,
      glow: 0.3,
      params: { rimWidth: 1.6, crackWidth: 0.42, plates: 4.4, spreadSpeed: 0.62, flakes: 5, dust: 8, grains: 70, glints: 16 },
    },
    shatter: {
      about: 'A violent crust shatter: a thick cracked rim, wide fissures, many flung crust chips and heavy dust.',
      params: { rimWidth: 1.85, crackWidth: 1.28, spreadSpeed: 1.75, plates: 2.6, flakes: 26, dust: 22, grains: 180, glints: 8 },
      shake: 1.4,
    },
    clayRim: {
      about: 'A dry terracotta mud-crack rim on dark earth with warm dust and no mineral glints.',
      colors: ['#e0a070', '#5c2f1d', '#8c5c3c', '#d4895a'],
      glow: 0.1,
      params: { plates: 3.6, crackWidth: 1.12, rimWidth: 1.5, dust: 18, grains: 120, glints: 0 },
      parts: { glints: { off: true } },
    },
    quiet: {
      about: 'A modest small rim forming slowly with only a few chips and a faint dust puff.',
      scale: 0.8,
      speed: 0.85,
      params: { sandRadius: 0.78, rimWidth: 0.95, spreadSpeed: 0.72, flakes: 7, dust: 5, grains: 36, glints: 4 },
    },
  },
  build(fx) {
    buildRim(fx, false);
  },
  reduced(fx) {
    buildRim(fx, true);
  },
});
