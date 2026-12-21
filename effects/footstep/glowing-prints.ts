import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { footprintMark } from '../../shapes/footprint.ts';

type Param = 'size' | 'fadeTime' | 'toes' | 'rune' | 'ripple' | 'motes' | 'rise' | 'glow';

const UP = Math.PI / 2;

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * Calm mode keeps the glowing footprint on the floor, its slow cool-down, gentle rising motes and soft sound,
 * removing the touchdown flash pop and skittering contact sparks.
 */
function step(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const solid = fx.look.solid > 0 ? 1 : 0;
  const soft = fx.look.edge > 0.2;

  const S = fx.p.size * k;
  const G = fx.p.glow;
  const rise = fx.p.rise;

  // Timeline: 0.2 s bright touchdown ignition, then slow cooling over `fadeTime`, ending cleanly before fx.duration.
  const flashDur = 0.2;
  const totalDur = Math.min(fx.duration - 0.08, flashDur + fx.p.fadeTime);
  const flashU = Math.min(0.32, flashDur / totalDur);
  const ringChunk = Math.sqrt(fx.look.chunk);

  // ---- 1. Soft floor aura on touchdown (glowing themes only), kept behind the print so frame 1 stays sharp.
  if (soft) {
    fx.shape(glow, {
      name: 'flash', space: 'ground', dur: Math.min(totalDur * 0.58, 0.85),
      size: S * (0.78 + 0.28 * G), color: 'primary', color2: 'core', glow: 1,
      alpha: calm
        ? keys([0, 0.14 * G], [0.15, 0.28 * Math.min(G, 1.3)], [1, 0])
        : keys([0, 0.52 * Math.min(G, 1.35)], [0.18, 0.36 * Math.min(G, 1.3)], [1, 0]),
      p: { power: 1.9 },
    });
  }

  // ---- 2. Step-down ground ripple expanding cleanly outward around the foot (drawn beneath the print).
  const ripSize = S * fx.p.ripple * 1.28;
  const ripDur = solid > 0 ? Math.min(0.22, totalDur * 0.45) : Math.min(calm ? 0.44 : 0.34, totalDur * 0.6);
  fx.shape(ring, {
    name: 'ripple', space: 'ground', dur: ripDur,
    size: ripSize, color: 'primary', color2: 'core', glow: 0.85,
    alpha: solid > 0
      ? keys([0, 1], [0.68, 1], [0.92, 0], [1, 0])
      : calm ? keys([0, 0], [0.22, 0.48], [1, 0]) : fall(0.24, ease.out),
    p: {
      radius: ramp(0.38, 0.76, ease.outCubic),
      width: solid > 0 ? ramp(0.14 * ringChunk, 0.08 * ringChunk, ease.out) : ramp(0.13 * ringChunk, 0.032 * ringChunk, ease.out),
      bloom: Math.min(1.4, 0.6 + 0.35 * G),
    },
  });

  // ---- 3. The glowing footprint mark on the floor: pops bright for 0.2 s, then cools slowly through primary to secondary.
  const printQuad = S * 0.96;
  fx.shape(footprintMark, {
    name: 'print', space: 'ground', dur: totalDur,
    size: calm ? printQuad : (u) => printQuad * (u < 0.06 ? 0.88 + 0.12 * ease.outBack(u / 0.06) : 1),
    color: 'core', color2: 'primary', color3: 'secondary', glow: Math.min(1, 0.65 + 0.25 * G),
    p: {
      toes: Math.round(fx.p.toes),
      rune: fx.p.rune,
      heat: keys([0, 1], [flashU, 0.94], [flashU + (1 - flashU) * 0.45, 0.38], [0.88, 0.06], [1, 0]),
      life: keys([0, 0.6], [0.03, 1], [solid > 0 ? 0.68 : 0.46, 1], [0.96, 0], [1, 0]),
      halo: G,
      solid,
    },
  });

  // ---- 4. Delicate touchdown glint on the forefoot (omitted in reduced motion).
  if (!calm) {
    fx.sprites({
      name: 'flash', sprite: 'flare', count: 2 * n, emit: 0.03, life: [0.12, 0.19],
      from: { shape: 'box', w: S * 0.42, h: S * 0.18, at: [S * 0.06, 0] }, speed: 0,
      size: [0.085 * S * (0.7 + 0.3 * G) / ringChunk, 0.135 * S * (0.7 + 0.3 * G) / ringChunk],
      sizeOver: keys([0, 0.4], [0.25, 1], [1, 0]), alphaOver: fall(0.3),
      rot: [0, 3.14], color: ['core', 'primary'], glow: 1,
    });
  }

  // ---- 5. Tiny crisp contact sparks hopping off the rim on touchdown (real positive gravity).
  if (!calm) {
    fx.sprites({
      name: 'sparks', sprite: 'spark', count: 6 * n, emit: 0.04, life: [0.18, 0.34],
      from: { shape: 'ring', r: S * 0.6 }, dir: UP, spread: 2.1,
      speed: [1.1 * S, 2.0 * S], drag: 2.8, gravity: 4.4,
      size: [0.042 / ringChunk, 0.068 / ringChunk], aspect: [2.0, 3.2], sizeOver: fall(0.35), alphaOver: fall(0.45),
      color: ['core', 'primary', 'secondary'], glow: 1,
    });
  }

  // ---- 6. Magical motes drifting upward off the print as it cools and fades (buoyant negative gravity).
  if (fx.p.motes >= 1) {
    const emitWin = Math.min(totalDur * 0.56, 1.15);
    const maxLife = Math.max(0.26, Math.min(0.95, totalDur - emitWin - 0.06));
    const minLife = Math.max(0.2, maxLife * 0.58);
    // Keep motes delicate in toon and pixel themes where chunk enlarges small sprites.
    const moteScale = 1 / Math.sqrt(fx.look.chunk);
    fx.sprites({
      name: 'motes', sprite: 'mote', at: 0.06, count: fx.p.motes * n,
      emit: emitWin, life: [minLife, maxLife],
      from: { shape: 'box', w: S * 0.92, h: S * 0.28, at: [0, 0.14] },
      dir: UP, spread: calm ? 0.25 : 0.45,
      speed: calm ? [0.22 * rise, 0.4 * rise] : [0.36 * rise, 0.68 * rise],
      drag: 0.65, gravity: (calm ? -1.05 : -1.65) * rise,
      wobble: { amp: calm ? 0.025 : 0.055, freq: 1.5 },
      size: [0.052 * moteScale, 0.082 * moteScale],
      sizeOver: keys([0, 0.25], [0.18, 1], [0.72, 0.78], [1, 0]),
      alphaOver: fade(0.12, 0.35),
      color: ['core', 'primary', 'secondary'], glow: 1,
    });
  }

  // ---- 7. Ground light and gentle magical step sound.
  fx.light({
    name: 'light', dur: totalDur, pos: [0, 0.08], color: 'primary',
    intensity: keys([0, (calm ? 0.8 : 1.35) * G], [flashU, 0.9 * G], [0.7, 0.28 * G], [1, 0]),
    radius: S * (2.4 + 0.9 * G),
  });

  fx.sound('pop', { pitch: 1.35, volume: 0.28 });
  fx.sound('sparkle', { at: 0.03, pitch: 1.15, volume: 0.42 });
}

export default defineEffect({
  id: 'footstep.glowing-prints',
  title: 'Glowing footprints',
  category: 'footstep',
  kind: 'glow',
  objects: [],
  use: 'A magical or ghostly footprint lights up on the floor with each step, cools slowly and releases rising motes. Play it under each foot with the walk rotation.',
  find: {
    en: ['glowing footprints', 'magic footsteps', 'ghost footprints', 'spectral steps', 'rune footprint', 'luminous tracks', 'footprint trail'],
    zh: ['发光脚印', '魔法足迹', '幽灵脚印', '荧光步印', '符文脚印'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: 2.4,
  // Print and touchdown ripple sit on the ground at (0, 0); rising motes drift slightly above it.
  extent: 1.6,
  center: [0, 0.2],
  // At size 1.6 and ripple 1.8, the ground ripple reaches ~3.7 units from (0, 0) (3.85 from center [0, 0.2]).
  extentMax: 3.8,
  elemental: true,
  params: {
    size: { default: 0.85, min: 0.4, max: 1.6, about: 'Length of the glowing footprint on the floor in units; 0.85 suits a human-sized character.' },
    fadeTime: { default: 2.0, min: 0.65, max: 2.15, about: 'Seconds the footprint takes to cool and fade after its brief touchdown flash.' },
    toes: { default: 4, min: 0, max: 5, about: 'Number of toe dots in front of the sole; 0 draws a sleek boot or rune sole. Rounded to a whole number.' },
    rune: { default: 0.4, min: 0, max: 1, about: 'Strength of the glowing arcane sigil etched inside the sole; 0 is a plain print, 1 a bright rune.' },
    ripple: { default: 1.15, min: 0.5, max: 1.8, about: 'How far the soft step-down ring expands around the print, as a multiple of size.' },
    motes: { default: 10, min: 0, max: 28, about: 'How many magical motes drift upward from the print while it cools and fades.' },
    rise: { default: 1.0, min: 0.4, max: 1.8, about: 'How high the rising motes lift above the footprint, as a share of the usual rise.' },
    glow: { default: 1.0, min: 0.3, max: 1.8, about: 'Brightness and reach of the footprint aura and touchdown light.' },
  },
  variants: {
    spectral: {
      about: 'A ghostly cyan apparition print: pale mist aura, plain toes, slow fade and drifting phantom motes with no sparks.',
      colors: ['#63f5ff', '#1a6899', '#d6fbff'],
      params: { rune: 0, glow: 1.5, motes: 18, rise: 1.4, fadeTime: 2.15 },
      parts: { sparks: { off: true } },
    },
    ember: {
      about: 'A fiery magma boot step: molten orange-gold sole with a bright etched rune and rising ember streaks.',
      colors: ['#ff7a18', '#9e1900', '#ffe36e'],
      shapes: { mote: 'streak' },
      params: { toes: 0, rune: 0.9, size: 1.05, motes: 22, rise: 1.3 },
    },
    arcane: {
      about: 'A wizard rune step: violet sigil sole with diamond wisps, a wide touchdown ripple and no toe dots.',
      colors: ['#b85cff', '#4b1699', '#f0d6ff'],
      shapes: { mote: 'diamond' },
      params: { toes: 0, rune: 1.0, ripple: 1.75, motes: 16 },
    },
    beast: {
      about: 'A glowing predator pawprint: large emerald three-toed track with dense, low-hovering motes.',
      colors: ['#4dff79', '#0f7a38', '#d9ffe0'],
      params: { size: 1.35, toes: 3, rune: 0, ripple: 1.4, motes: 14, rise: 0.7 },
    },
    packMark: {
      about: 'A luminous pack emblem: a crimson three-toed paw stamped with a bright rune sigil inside a wide glowing ripple.',
      colors: ['#ef1e3a', '#6b0c19', '#ffe0a8'],
      params: { size: 1.3, toes: 3, rune: 1.0, ripple: 1.55, motes: 14, rise: 0.8, glow: 1.45, fadeTime: 1.9 },
    },
    faerie: {
      about: 'A tiny twinkling woodland step: small pink-and-gold print with star motes that fades briskly.',
      colors: ['#ff88d1', '#b5349e', '#fff29c'],
      shapes: { mote: 'star', spark: 'star' },
      params: { size: 0.55, fadeTime: 1.0, motes: 16, rise: 1.1 },
    },
    dustyBarefoot: {
      about: 'A dark five-toed footprint fades as a low scattering of sandy dust lifts from the ground.',
      colors: ['#51392c', '#281f1b', '#745442', '#453328'],
      glow: 0,
      blend: 'normal',
      params: { size: 1.15, toes: 5, rune: 0, glow: 0.3, motes: 24, rise: 0.4, fadeTime: 1.85 },
      parts: {
        flash: { off: true },
        ripple: { off: true },
        sparks: { off: true },
        light: { off: true },
        motes: { colors: ['#aa825d', '#896443', '#b99872', '#bb986f'], size: 0.93, density: 1.65 },
      },
    },
    sparkScatter: {
      about: 'A sharp footstep impact that scatters a wide shower of bright golden sparks across the floor.',
      colors: ['#ffb830', '#d9480f', '#fff7cc'],
      intensity: 1.6,
      speed: 1.15,
      shapes: {},
      params: { size: 0.78, toes: 4, rune: 0, ripple: 0.95, motes: 16, rise: 0.45, fadeTime: 1.75, glow: 0.75 },
      parts: {
        sparks: { density: 4.5, size: 1.05, stretch: [1.65, 1.05], speed: 0.21 },
        motes: { size: 0.85, stretch: [1.55, 0.75], speed: 0.9 },
        print: {},
        ripple: {},
        flash: {},
      },
    },
  },
  build(fx) {
    step(fx, false);
  },
  reduced(fx) {
    step(fx, true);
  },
});
