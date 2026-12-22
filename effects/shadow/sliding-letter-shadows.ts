import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { wallFloorSpill, wallLampLight, wallLetterShadow } from '../../shapes/wall-letter-shadow.ts';

type Controls = 'width' | 'height' | 'letterSize' | 'weight' | 'spacing' | 'slide' | 'slant' | 'softness' | 'dust';

/** Whole seconds: an exact number of drawings at 15 fps (toon) and 12 fps (pixel), and a multiple of 1/3 s. */
const PERIOD = 3;
const RELEASE = 0.6;
/** The word the sliding letters spell, one letter per cell of the scroll. */
const WORD = 'SHADOW';
const WALL_DEPTH = 0.14;

/** Flat-theme shrink over the release (0 at stop, 1 at end), cleanly gone well before the release ends. */
function flatClose(finish = 0.5): (e: number) => number {
  return (e) => {
    const k = Math.max(0, 1 - ease.in(Math.min(1, e / finish)));
    return k < 0.35 ? 0 : k;
  };
}

/** A wall slab outline in the [right, up] plane: square base on the ground, soft rounded top corners. */
function wallSlab(w: number, h: number, rTop: number, y0: number): [number, number][] {
  const hw = w * 0.5;
  const r = Math.min(rTop, hw * 0.5, h * 0.4);
  const pts: [number, number][] = [[-hw, y0], [hw, y0]];
  for (let i = 0; i <= 3; i++) {
    const a = (Math.PI * 0.5 * i) / 3;
    pts.push([hw - r + Math.cos(a) * r, y0 + h - r + Math.sin(a) * r]);
  }
  for (let i = 0; i <= 3; i++) {
    const a = Math.PI * 0.5 + (Math.PI * 0.5 * i) / 3;
    pts.push([-hw + r + Math.cos(a) * r, y0 + h - r + Math.sin(a) * r]);
  }
  return pts;
}

function make(fx: Fx<Controls>, calm: boolean): void {
  const { width, height, letterSize, weight, spacing, slide, slant, softness, dust } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;
  const W = width * k;
  const H = height * k;
  const cy = H * 0.5;
  const baseShift = fx.rand.range(0, 1);
  const phase = fx.rand.next();
  const swayPhase = phase * TAU;
  const seed = fx.rand.range(0.5, 8.5);
  const motion = calm ? 0.35 : 1;

  const closeSize = flat
    ? { size: flatClose(0.5) }
    : { size: keys([0, 1], [0.4, 0.7], [1, 0.15]), alpha: keys([0, 1], [0.72, 0]) };
  const closeFoot = flat
    ? { size: flatClose(0.48) }
    : { size: keys([0, 1], [0.92, 0.14]), alpha: keys([0, 1], [0.72, 0]) };

  // ---- 1. The plaster wall standing upright in space: slab, base plinth and top cap (`wall`, an object).
  fx.mesh({
    name: 'wall',
    geometry: { kind: 'extrude', outline: wallSlab(W, H, 0.15, 0), depth: WALL_DEPTH, bevel: 0.03 },
    size: 1, pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.2, emissive: soft ? 0.04 : 0.02, variation: 0,
    close: closeSize, fallback: 'none',
  });
  fx.mesh({
    name: 'wall',
    geometry: { kind: 'extrude', outline: wallSlab(W + 0.16, 0.2, 0.04, 0), depth: WALL_DEPTH + 0.1, bevel: 0.02 },
    size: 1, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.26, emissive: soft ? 0.04 : 0.02, variation: 0,
    close: closeSize, fallback: 'none',
  });
  fx.mesh({
    name: 'wall',
    geometry: { kind: 'extrude', outline: wallSlab(W + 0.12, 0.14, 0.03, H - 0.1), depth: WALL_DEPTH + 0.08, bevel: 0.02 },
    size: 1, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.26, emissive: soft ? 0.04 : 0.02, variation: 0,
    close: closeSize, fallback: 'none',
  });

  // ---- 2. The lamp's pool of light on the wall face and its short light (`lampGlow`), swaying gently.
  const wallFront = WALL_DEPTH * 0.5;
  fx.shape(wallLampLight, {
    name: 'lampGlow',
    pos: [0, cy, wallFront + 0.012],
    facing: 'upright',
    size: [W * 0.5, H * 0.5],
    color: 'accent', color2: 'core', color3: 'primary',
    alpha: flat ? 1 : 0.9,
    glow: soft ? 0.12 : 0,
    p: {
      sway: (u: number) => slant * 0.4 + motion * 0.3 * softness * Math.sin(TAU * u + swayPhase),
      soft: softness, grain: 0.65, solid, seed,
    },
    close: closeSize,
  });
  fx.light({
    name: 'lampGlow',
    pos: [-W * 0.34, cy + H * 0.22, wallFront + 1.1],
    color: 'accent',
    intensity: (u: number) => (0.42 + 0.14 * Math.sin(TAU * u + swayPhase)) * k,
    radius: Math.max(W, H) * 0.95,
    close: { alpha: keys([0, 1], [0.62, 0]) },
  });

  // ---- 3. The scrolling row of letter shadows. One word span (six cells) per cycle keeps the loop exact.
  const cell = letterSize * spacing;
  const period = WORD.length * cell;
  const spans = Math.max(1, Math.round(slide));
  const shiftAt = (u: number, off: number): number => {
    const shift0 = baseShift * period;
    const travel = calm ? period * (0.5 - 0.5 * Math.cos(TAU * u)) : spans * period * u;
    return shift0 + off * period + travel;
  };
  const slideY = 0.02;
  const shapeHw = W * 0.5 + 0.14;
  const shapeHh = H * 0.5 + 0.14;

  // The pale penumbra fringe of a nearer lamp, a touch larger and offset behind the crisp shadow (`shadowFringe`).
  fx.shape(wallLetterShadow, {
    name: 'shadowFringe',
    pos: [0.048, cy - 0.032, wallFront + 0.022],
    facing: 'upright',
    size: [shapeHw, shapeHh],
    color: 'accent', color2: 'core', color3: 'primary',
    alpha: flat ? 1 : 0.5,
    glow: 0,
    p: {
      shift: (u: number) => shiftAt(u, 0.07) + motion * 0.02 * Math.sin(TAU * u + 1.3),
      letter: letterSize, weight, cell, baseY: slideY, slant: slant + 0.06,
      soft: Math.min(1.2, softness * 0.5 + 0.55), dilate: 0.045,
      solid, seed: seed + 3.1, pad: 0.14,
    },
    close: closeSize,
  });

  // The crisp letter shadows themselves (`letterShadows`), sliding left to right across the lamp pool.
  fx.shape(wallLetterShadow, {
    name: 'letterShadows',
    pos: [0, cy, wallFront + 0.03],
    facing: 'upright',
    size: [shapeHw, shapeHh],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: 1,
    glow: 0,
    p: {
      shift: (u: number) => shiftAt(u, 0),
      letter: letterSize, weight, cell, baseY: slideY, slant,
      soft: softness, dilate: 0,
      solid, seed, pad: 0.14,
    },
    close: closeSize,
  });

  // ---- 4. Lamp spill and the wall foot's contact shadow on the floor in front of the wall (`floorSpill`).
  fx.shape(wallFloorSpill, {
    name: 'floorSpill',
    space: 'ground',
    pos: [0, 0],
    size: [W * 0.54, Math.max(0.26, W * 0.105)],
    color: 'primary', color2: 'accent', color3: 'secondary',
    alpha: 1,
    glow: soft ? 0.22 : 0,
    p: { soft: softness, solid, seed },
    close: closeFoot,
  });

  // ---- 5. Dust motes hanging in the lamp light before the wall (`dust`), drifting slowly in three dimensions.
  if (dust > 0) {
    fx.field({
      name: 'dust',
      sprite: 'mote',
      rate: dust * fx.intensity,
      life: [0.75, 1.5],
      from3d: { shape: 'box', w: W * 0.84, h: H * 0.74, d: 0.5, at: [0, cy, wallFront + 0.34] },
      dir: 0.12, spread: 1.1,
      speed: [0.05 * k, 0.3 * k],
      drag: 1.15,
      gravity: 0.06,
      gravityZ: 0.02,
      flow: { strength: calm ? 0.03 : 0.07, scale: 0.65, scroll: 0.45, z: 0.03 },
      size: [0.036, 0.072],
      sizeOver: flat
        ? keys([0, 0.2], [0.3, 1], [0.75, 0.85], [0.96, 0.5], [1, 0])
        : keys([0, 0.22], [0.25, 1], [0.78, 0.85], [1, 0.12]),
      alphaOver: flat ? fade(0, 0) : fade(0.18, 0.38),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.66 : 0,
      close: { size: flatClose(0.2) },
    });
  }

  fx.sound('wind', { loop: true, volume: 0.16, pitch: 0.72 });
  fx.sound('sweep', { when: 'stop', volume: 0.2, pitch: 0.64 });
}

export default defineEffect({
  id: 'shadow.sliding-letter-shadows',
  title: 'Shadow letters sliding across a wall',
  category: 'shadow',
  use: 'Place on a lamp-lit wall as large cut-out letter shadows slide across the plaster from one side to the other.',
  find: {
    en: ['shadow letters sliding across wall', 'sliding letter shadows', 'letters shadow on wall', 'cast shadow lettering',
      'word shadow sliding', 'wall shadow text', 'moving letter silhouette', 'projected shadow letters'],
    zh: ['字母影子滑过墙面', '墙上滑动的字母阴影', '投影字母滑动', '墙面字母剪影', '滑动字影'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  center: [0, 1.15],
  extent: 2.0,
  extentMax: 2.7,
  kind: 'shadow',
  objects: ['wall'],
  params: {
    width: { default: 3.5, min: 2.4, max: 4.6, about: 'Width of the plaster wall in units.' },
    height: { default: 2.4, min: 1.6, max: 3.2, about: 'Height of the wall in units.' },
    letterSize: { default: 0.58, min: 0.48, max: 1.05, about: 'Height of the sliding letters in units.' },
    weight: { default: 0.16, min: 0.1, max: 0.22, about: 'Stroke thickness of the letter silhouettes in units.' },
    spacing: { default: 1.0, min: 0.92, max: 1.5, about: 'Letter spacing as a multiple of the letter height.' },
    slide: { default: 1, min: 1, max: 3, about: 'Whole word spans the letters slide across the wall each cycle.' },
    slant: { default: 0.2, min: -0.35, max: 0.35, about: 'Lean of the cast letter shadows from the lamp height.' },
    softness: { default: 0.5, min: 0.08, max: 1, about: 'Softness of the shadow penumbra and the lamp pool edge.' },
    dust: { default: 10, min: 0, max: 22, about: 'Dust motes drifting in the lamp light per second; 0 for none.' },
  },
  variants: {
    dusk: {
      about: 'Warm amber lamp light casts large, soft letter shadows that lean and slide slowly across the plaster.',
      colors: ['#ffb056', '#5a2a44', '#fff0c0'], speed: 0.8,
      params: { slant: 0.3, softness: 0.82, letterSize: 0.88, dust: 16 },
    },
    twinLamp: {
      about: 'A second lamp offsets the pale fringe shadow further from the dark letters for a doubled silhouette.',
      colors: ['#c8d8ff', '#3a3a6b', '#ffffff'],
      params: { softness: 0.68, spacing: 1.24, slant: -0.1 },
      parts: { shadowFringe: { offset: [-0.14, 0.06], size: 1.35 } },
    },
    quick: {
      about: 'Cool moonlight races smaller, slimmer letters swiftly across a wide wall with crisp edges.',
      colors: ['#8fb8ff', '#2e3f77', '#eaf2ff'], speed: 1.15,
      params: { slide: 3, letterSize: 0.64, spacing: 1.02, weight: 0.12, softness: 0.3, slant: -0.18 },
    },
    grand: {
      about: 'A tall broad wall carries thick, huge letters two spans each cycle with a gentle swing of light.',
      params: { width: 4.2, height: 3, letterSize: 1.02, weight: 0.2, spacing: 1.16, slide: 2, slant: 0.12 },
      speed: 0.85,
    },
    plainWall: {
      about: 'A small tidy plaster wall with one crisp dark shadow row and no dust or pale fringe.',
      params: { width: 2.8, height: 1.8, letterSize: 0.6, spacing: 1.0, softness: 0.12, dust: 0 },
      parts: { dust: { off: true }, shadowFringe: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
