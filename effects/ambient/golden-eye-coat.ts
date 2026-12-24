import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { coatEyePair } from '../../shapes/coat-eyes.ts';

type Params = 'coatSize' | 'eyes' | 'eyeSize' | 'blinkRate' | 'spread' | 'slant' | 'gaze' | 'motes';

// 4 s loop: a whole number of drawings in toon (60 at 15 fps) and pixel (48 at 12 fps).
const PERIOD = 4;
const RELEASE = 0.55;
const ATTACK = 0.2;
const UP = Math.PI / 2;

// Long coat silhouette in local units, [right, up] bottom to top, with hanging sleeves, raised collar and a
// V neckline. Extruded to a real slab so it has thickness in 3D and projects as the coat in 2D.
const COAT_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.40, 0.02], [-0.37, 0.40], [-0.35, 0.70], [-0.33, 0.84],
  [-0.44, 0.74], [-0.50, 0.40], [-0.52, 0.14],
  [-0.64, 0.10], [-0.62, 0.28], [-0.57, 0.58], [-0.50, 0.82],
  [-0.42, 0.95], [-0.29, 1.01],
  [-0.24, 1.13], [-0.15, 1.13], [-0.10, 0.98], [0.0, 0.94],
  [0.10, 0.98], [0.15, 1.13], [0.24, 1.13], [0.29, 1.01],
  [0.42, 0.95], [0.50, 0.82], [0.57, 0.58], [0.62, 0.28], [0.64, 0.10],
  [0.52, 0.14], [0.50, 0.40], [0.44, 0.74], [0.33, 0.84],
  [0.35, 0.70], [0.37, 0.40], [0.40, 0.02],
];
const COAT_DEPTH = 0.16;
const COAT_SOLID = { kind: 'extrude' as const, outline: COAT_OUTLINE, depth: COAT_DEPTH, bevel: 0.01 };

// Wide belt across the front of the coat, proud of the coat face, painted in the accent role.
const BELT_OUTLINE: readonly (readonly [number, number])[] = [
  [-0.36, 0.08], [0.36, 0.08], [0.36, 0.17], [-0.36, 0.17],
];
const BELT_SOLID = { kind: 'extrude' as const, outline: BELT_OUTLINE, depth: 0.05, bevel: 0.01 };

// Row heights down the coat front (fraction of coat height) for each eye-pair count, evenly spaced.
const EYE_ROWS: Readonly<Record<number, readonly number[]>> = {
  2: [0.66, 0.40],
  3: [0.82, 0.56, 0.30],
  4: [0.84, 0.65, 0.46, 0.27],
};

/** Shared builder; `calm` is the reduced-motion version: steady open eyes, fixed gaze, fewer slower motes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { coatSize, eyes, eyeSize, blinkRate, spread, slant, gaze, motes } = fx.p as Record<Params, number>;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);

  const closeAll = keys([0, 1], [0.28, 0.96], [0.92, 0]);
  const closeEyes = {
    p: { open: keys([0, 1], [0.55, 0], [1, 0]), halo: keys([0, 1], [0.5, 0], [1, 0]) },
    size: keys([0, 1], [0.5, 1], [0.8, 0], [1, 0]),
  };
  const closeMotes = { size: keys([0, 1], [0.36, 0]) };

  // ---- The coat: an extruded long coat standing upright in space with a proud front belt. Both are real
  // ---- solids, so the 3D view shows their thickness and the 2D view is their exact front projection.
  fx.mesh({
    name: 'coat', geometry: COAT_SOLID, size: coatSize, pos: [0, 0, 0],
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.55, emissive: soft ? 0.12 : 0.06, fallback: 'none', close: { size: closeAll },
  });
  fx.mesh({
    name: 'coat', geometry: BELT_SOLID, size: coatSize,
    pos: [0, -(COAT_DEPTH / 2 + 0.022) * coatSize, 0],
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.6, emissive: soft ? 0.26 : 0.12, fallback: 'none', close: { size: closeAll },
  });

  // ---- Golden eyes: pairs set on the coat's front face at its real depth, blinking in staggered rhythm.
  const beats = calm ? 0 : Math.max(1, Math.round(blinkRate));
  const pairCount = Math.max(2, Math.min(4, Math.round(eyes)));
  const rows = EYE_ROWS[pairCount] ?? EYE_ROWS[3]!;
  const frontZ = (COAT_DEPTH / 2) * coatSize + 0.012;
  const gazeAmount = calm ? 0 : gaze;
  const eyePhase = fx.rand.next();

  for (let i = 0; i < rows.length; i += 1) {
    const fySlot = rows[i]!;
    const fxSlot = i % 2 === 0 ? -0.035 : 0.035;
    const sizeScale = 1 - 0.06 * i / Math.max(1, pairCount - 1);
    const jx = fx.rand.range(-0.012, 0.012);
    const jy = fx.rand.range(-0.012, 0.012);
    const pos: Vec3 = [
      (fxSlot * spread + jx) * coatSize,
      (0.5 + (fySlot - 0.5) * spread + jy) * coatSize,
      frontZ,
    ];
    const sizeMul = fx.rand.range(0.92, 1.08);
    const tilt = fx.rand.range(-0.06, 0.06);
    const quad = eyeSize * coatSize * sizeScale * sizeMul;
    const blinkPhase = fx.rand.next();
    const gazeHz = fx.rand.next() < 0.5 ? 1 : 2;
    const gazePhase = fx.rand.next();
    const gazeAmp = fx.rand.range(0.65, 1);

    const openAt = (u: number): number => {
      if (calm) return 1;
      const c = Math.max(0, Math.cos(TAU * (u * beats + blinkPhase + i * 0.13 + eyePhase)));
      return 1 - 0.96 * Math.pow(c, 4);
    };
    const gazeXAt = (u: number): number => gazeAmount * gazeAmp * Math.sin(TAU * (u * gazeHz + gazePhase));
    const gazeYAt = (u: number): number => gazeAmount * 0.32 * Math.cos(TAU * (u * gazeHz + gazePhase));

    fx.shape(coatEyePair, {
      name: 'eyes', pos, rot: tilt, size: quad, facing: 'upright',
      color: 'gold', color2: 'gold', color3: 'core', glow: soft ? 0.58 : 0,
      p: {
        open: openAt,
        slit: 0.5,
        gazeX: gazeXAt,
        gazeY: gazeYAt,
        sep: 0.5,
        eyeW: 0.4,
        slant,
        halo: flat ? 0 : 1,
        solid: flat ? 1 : 0,
      },
      close: closeEyes,
    });
  }

  // ---- A faint golden pool on the floor beneath the coat, breathing gently with the eyes.
  const breath = (u: number): number => 0.85 + 0.15 * Math.sin(TAU * 2 * u + eyePhase);
  if (soft) {
    fx.shape(glow, {
      name: 'pool', space: 'ground', pos: [0, 0],
      size: [(u: number) => coatSize * 0.95 * breath(u), (u: number) => coatSize * 0.48 * breath(u)],
      color: 'gold', color2: 'accent', glow: 0.65, alpha: (u: number) => 0.3 + 0.12 * breath(u),
      p: { radius: 1, power: 2.2 }, close: { size: closeAll },
    });
  } else {
    fx.shape(ring, {
      name: 'pool', space: 'ground', pos: [0, 0],
      size: [(u: number) => coatSize * 0.85 * breath(u), (u: number) => coatSize * 0.36 * breath(u)],
      color: 'gold', color2: 'accent', glow: 0.2, alpha: 1,
      p: { radius: 0.62, width: 0.1, bloom: 0.6 }, close: { size: closeAll },
    });
  }

  // ---- Golden motes born in a sphere around the coat in 3D, rising on real buoyant gravity.
  const rate = motes * fx.intensity * (calm ? 0.45 : 1);
  if (rate > 0) {
    fx.field({
      name: 'motes', sprite: 'mote', rate, life: [0.7, 1.2],
      from3d: { shape: 'sphere', at: [0, 0.72 * coatSize, 0], r: 0.5 * coatSize },
      dir: UP, spread: 1.7, speed: [0.04, 0.16], gravity: calm ? -0.14 : -0.32, drag: 0.55,
      size: [0.036 * k, 0.085 * k],
      sizeOver: keys([0, 0.2], [0.16, 1], [0.72, 0.82], [1, 0]),
      ...(flat ? {} : { alphaOver: keys([0, 0], [0.16, 1], [0.72, 0.75], [1, 0]) }),
      flow: { strength: calm ? 0.05 : 0.1, z: calm ? 0.08 : 0.16, scale: 0.5 * coatSize, scroll: 0.7 },
      color: ['core', 'gold', 'accent'], glow: soft ? 0.9 : 0.1, spin: [-2, 2],
      close: closeMotes,
    });
  }

  // ---- Warm flickering golden light and sound.
  fx.light({
    name: 'light', color: 'gold',
    intensity: (u: number) => 0.5 + 0.2 * Math.sin(TAU * 2 * u + eyePhase),
    radius: coatSize * 1.6 + 0.6,
    close: { alpha: keys([0, 1], [0.4, 0], [1, 0]) },
  });
  fx.sound('sparkle', { loop: true, volume: 0.22, pitch: 0.62 });
  fx.sound('whoosh', { when: 'stop', volume: 0.35, pitch: 0.85 });
}

export default defineEffect<Params>({
  id: 'ambient.golden-eye-coat',
  title: 'Golden eyes on coat',
  category: 'ambient',
  kind: 'glints',
  objects: ['coat'],
  use: 'Place on a standing long coat prop or a cloaked character while blinking golden eyes open and shut across the fabric.',
  find: {
    en: ['blinking golden eyes on coat', 'golden eyes on a coat', 'blinking eyes on coat', 'golden eye pairs on coat', 'coat with blinking golden eyes', 'golden eyes on cloak'],
    zh: ['外套上闪烁的金色眼睛', '大衣上的金眼', '外套上的眼睛', '闪烁的金色眼睛', '长袍上的金色眼睛'],
  },
  events: ['ambient.fireflies'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  center: [0, 0.95],
  extent: 1.55,
  extentMax: 1.9,
  params: {
    coatSize: { default: 1.5, min: 1.2, max: 1.8, about: 'Height of the coat in units; width and thickness scale with it.' },
    eyes: { default: 3, min: 2, max: 4, about: 'Number of golden eye pairs down the coat, rounded to a whole number.' },
    eyeSize: { default: 0.3, min: 0.2, max: 0.33, about: 'Half-size of each golden eye pair as a fraction of the coat height.' },
    blinkRate: { default: 3, min: 1, max: 4, about: 'Blinks of each pair during the 4 s loop, rounded to keep the loop seamless.' },
    spread: { default: 1, min: 0.75, max: 1.1, about: 'How far the eye pairs spread over the coat around its centre.' },
    slant: { default: 0.16, min: 0, max: 0.4, about: 'Brow slant of the eyes; 0 for level almond eyes, 0.4 for fierce narrow ones.' },
    gaze: { default: 0.6, min: 0, max: 1, about: 'How far the pupils glance side to side while the eyes stay open; 0 holds them still.' },
    motes: { default: 24, min: 0, max: 48, about: 'Golden motes drifting up around the coat per second; 0 for none.' },
  },
  variants: {
    stare: {
      about: 'Two large golden eyes stare unblinkingly from the chest of a tall plain coat.',
      params: { eyes: 2, eyeSize: 0.33, blinkRate: 1, spread: 0.9, slant: 0.12, gaze: 0.3, motes: 8, coatSize: 1.55 },
    },
    flicker: {
      about: 'Four small eyes flicker rapidly down the coat in a thick drift of golden motes.',
      params: { eyeSize: 0.21, blinkRate: 4, spread: 1.05, slant: 0.24, gaze: 1, motes: 36, coatSize: 1.48 },
    },
    spirit: {
      about: 'Only the blinking golden eyes remain, hovering where the coat stood, in a bright cloud of motes.',
      colors: ['#ffd24a', '#3a2200', '#ffe9a6'],
      params: { eyes: 3, eyeSize: 0.3, blinkRate: 3, spread: 1.0, gaze: 0.8, motes: 44 },
      parts: { coat: { off: true } },
    },
    ashen: {
      about: 'A faded pale coat with dim slow-blinking eyes and only a few motes.',
      colors: ['#c7bfa4', '#2a2620', '#fff1c2'],
      speed: 0.72,
      params: { eyes: 3, blinkRate: 1, gaze: 0.2, eyeSize: 0.26, motes: 6, coatSize: 1.62 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
