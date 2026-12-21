import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { crystalGem, mistSwirl } from '../../shapes/spinning-crystal-mist.ts';

type Params =
  | 'crystalSize'
  | 'spin'
  | 'bob'
  | 'mistSize'
  | 'mistDensity'
  | 'swirl'
  | 'twist'
  | 'moteCount'
  | 'orbitRadius'
  | 'orbitSpeed'
  | 'glintRate';

// Four seconds per cycle: a whole number of drawings at 15 fps (60) and 12 fps (48), so stepped themes never stutter.
const PERIOD = 4;
// Calm dissipation after stop().
const RELEASE = 0.75;

/** Shared builder for normal and reduced-motion plays: calm slows the spin, stills the mist and settles the motes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { crystalSize, spin, bob, mistSize, mistDensity, swirl, twist, moteCount, orbitRadius, orbitSpeed, glintRate } = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);

  // Seeded phase offsets, so two plays are never the same picture.
  const phaseA = fx.rand.next();
  const phaseB = fx.rand.next();

  const cs = crystalSize * k;
  // The crystal's hexagonal prism repeats every 1/6 turn, so a whole number of sixths keeps the loop seam invisible.
  const turns = Math.round(spin * 6) / 6;
  const spinTurns = calm ? 1 / 6 : turns;
  const swirlTurns = calm ? 0 : Math.max(1, Math.round(swirl));
  const bobAmp = calm ? 0 : bob;
  const sway = calm ? 0 : 0.075;

  const crystalClose = {
    size: keys([0, 1], [0.42, 1], [0.9, 0.16], [1, 0]),
    alpha: keys([0, 1], [0.55, 1], [0.86, 1], [1, 0]),
    p: { spin: keys([0, 1], [0.62, 1], [1, 1.35]) },
  };
  const mistClose = {
    size: keys([0, 1], [0.5, 1], [0.95, 0], [1, 0]),
    p: { thin: keys([0, 1], [0.35, 0.5], [0.86, 0], [1, 0]) },
  };
  const moteClose = { size: keys([0, 1], [0.35, 1], [0.95, 0.05], [1, 0]) };

  // ---- 1. Halo: the soft light the gem throws into the mist, behind everything.
  fx.shape(glow, {
    name: 'halo',
    dur: PERIOD,
    size: cs * 1.95,
    color: 'primary',
    color2: 'core',
    alpha: u => 0.62 + 0.2 * Math.sin(TAU * u + 0.4) * (calm ? 0.35 : 1),
    glow: 1,
    p: { radius: 0.92, power: 1.9 },
    close: { size: keys([0, 1], [0.4, 1], [0.92, 0], [1, 0]), alpha: keys([0, 1], [0.55, 1], [1, 0]) },
  });
  // A brief opening ring marks the crystal settling into the mist.
  fx.shape(ring, {
    name: 'halo',
    loop: false,
    dur: 0.6,
    size: cs * 2.35,
    color: 'accent',
    color2: 'core',
    alpha: fall(0.15, ease.out),
    glow: 0.8,
    p: { radius: ramp(0.22, 0.92, ease.outCubic), width: ramp(0.13, 0.015) },
  });

  // ---- 2. Mist behind the crystal: a slow swirling bank that carries the gem.
  const mistQ = k * mistSize;
  fx.shape(mistSwirl, {
    name: 'mist',
    dur: PERIOD,
    size: [2.05 * mistQ, 1.8 * mistQ],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.2 : 0,
    p: {
      flow: swirlTurns,
      twist,
      density: mistDensity * 1.05,
      scale: 5,
      phase: phaseA,
      thin: 1,
      flat: flat ? 1 : 0,
      hole: 0.08,
      low: 0,
    },
    close: mistClose,
  });

  // ---- 3. Motes circling on a wide outer ring, behind the gem for depth.
  const mRate = (moteCount * fx.intensity) / 1.5;
  const dim = calm ? 0.15 : 1;
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: mRate * 0.62,
    life: [1, 2],
    from: { shape: 'ring', r: orbitRadius * k },
    speed: 0,
    orbit: [orbitSpeed * 0.8 * dim, orbitSpeed * 1.2 * dim],
    wobble: calm ? undefined : { amp: 0.05, freq: 1.8 },
    size: [0.05 * k, 0.1 * k],
    alphaOver: fade(0.18, 0.45),
    color: ['primary', 'accent', 'core'],
    glow: 0.85,
    close: moteClose,
  });

  // ---- 4. The spinning crystal itself: faceted gem turning about its vertical axis, hovering gently.
  fx.shape(crystalGem, {
    name: 'crystal',
    dur: PERIOD,
    pos: u => [0, bobAmp * Math.sin(TAU * u)],
    rot: u => sway * Math.sin(TAU * u + 0.9),
    size: cs,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.75,
    p: {
      spin: u => spinTurns * u,
      pulse: u => 0.55 + 0.35 * Math.sin(TAU * u * 2 + 0.6),
    },
    close: crystalClose,
  });

  // ---- 5. Mist in front, low around the crystal's base: the gem sits inside the mist, not on top of it.
  fx.shape(mistSwirl, {
    name: 'mist',
    dur: PERIOD,
    pos: [0, -0.32 * mistQ],
    size: [1.7 * mistQ, 0.82 * mistQ],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.16 : 0,
    p: {
      flow: swirlTurns,
      twist: -twist * 0.85,
      density: mistDensity * 0.72,
      scale: 4,
      phase: phaseB,
      thin: 1,
      flat: flat ? 1 : 0,
      hole: 0.1,
      low: 1,
    },
    close: mistClose,
  });

  // ---- 6. Close orbiting motes and drifting dust lit by the crystal.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: mRate * 0.38,
    life: [1, 2],
    from: { shape: 'ring', r: orbitRadius * 0.68 * k },
    speed: 0,
    orbit: [orbitSpeed * 1.15 * dim, orbitSpeed * 1.5 * dim],
    size: [0.045 * k, 0.085 * k],
    alphaOver: fade(0.18, 0.45),
    color: ['core', 'primary', 'accent'],
    glow: 0.9,
    close: moteClose,
  });
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: mRate * 0.5,
    life: [1, 2],
    from: { shape: 'disc', r: 1.35 * mistQ },
    speed: [0.03, 0.16 * k],
    gravity: -0.07,
    drag: 0.15,
    wobble: calm ? undefined : { amp: 0.07, freq: 1.2 },
    size: [0.04 * k, 0.075 * k],
    alphaOver: fade(0.22, 0.42),
    color: ['primary', 'accent', 'core'],
    glow: 0.7,
    close: moteClose,
  });

  // ---- 7. Glints: brief stars that twinkle around the crystal rim.
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    rate: (glintRate * fx.intensity) / 0.75,
    life: [0.5, 1],
    from: { shape: 'ring', r: cs * 1.02 },
    speed: 0,
    orbit: [orbitSpeed * 1.1 * dim, orbitSpeed * 1.6 * dim],
    size: [0.065 * k, 0.12 * k],
    sizeOver: keys([0, 0], [0.35, 1], [1, 0.15]),
    alphaOver: fade(0.15, 0.5),
    color: ['core', 'accent', 'primary'],
    glow: 1,
    close: moteClose,
  });
  // On stop the crystal shatters into a short spray of glints as the mist clears.
  fx.sprites({
    name: 'glints',
    when: 'stop',
    sprite: 'spark',
    count: Math.round(16 * fx.intensity),
    dur: 0.66,
    life: [0.34, 0.6],
    from: { shape: 'disc', r: 0.1 * cs },
    speed: [1.4 * k, 3.1 * k],
    drag: 2.4,
    gravity: 0.5,
    size: [0.05 * k, 0.09 * k],
    aspect: [1.8, 3.2],
    rot: 'velocity',
    sizeOver: fall(0.25),
    alphaOver: fade(0.05, 0.5),
    color: ['core', 'accent', 'primary'],
    glow: 1,
  });

  // The crystal hums while it holds; the ring speaks on appear, a soft pop on stop.
  fx.sound('hum', { loop: true, volume: 0.34, pitch: 1.1 });
  fx.sound('shimmer', { at: 0.05, volume: 0.45 });
  fx.sound('pop', { when: 'stop', volume: 0.5, pitch: 1.15 });
}

export default defineEffect({
  id: 'arcane.spinning-crystal-mist',
  title: 'Crystal in mist',
  category: 'arcane',
  use: 'Hold on a shrine, altar or floating power source to show a glowing crystal spinning inside swirling mist.',
  find: {
    en: ['glowing crystal spinning in mist', 'spinning crystal in mist', 'floating gem in fog', 'misty crystal shrine', 'crystal swirl mist'],
    zh: ['雾中旋转的发光水晶', '发光水晶 雾气', '旋转宝石 迷雾', '雾中水晶'],
  },
  events: ['buff.luck', 'charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.3,
  extentMax: 2.9,
  kind: 'orbit',
  objects: ['crystal'],
  params: {
    crystalSize: { default: 0.96, min: 0.66, max: 1.18, about: 'Size of the floating crystal.' },
    spin: { default: 2, min: 1, max: 4, about: 'Turns the crystal makes about its vertical axis each cycle.' },
    bob: { default: 0.1, min: 0, max: 0.24, about: 'How far the crystal floats up and down; 0 holds it still.' },
    mistSize: { default: 1, min: 0.7, max: 1.35, about: 'Radius of the mist swirling around the crystal.' },
    mistDensity: { default: 1, min: 0.5, max: 1.5, about: 'Thickness of the mist around and in front of the crystal.' },
    swirl: { default: 1, min: 1, max: 3, about: 'Whole turns the mist makes around the crystal each cycle.' },
    twist: { default: 2.4, min: 1.2, max: 4, about: 'How tightly the mist spirals around the crystal.' },
    moteCount: { default: 24, min: 8, max: 48, about: 'How many orbiting motes and drifting dust specks rise around the crystal.' },
    orbitRadius: { default: 1, min: 0.68, max: 1.35, about: 'Radius of the ring of orbiting motes.' },
    orbitSpeed: { default: 1.4, min: 0.6, max: 2.4, about: 'How fast the motes circle the crystal, in radians per second.' },
    glintRate: { default: 3, min: 1, max: 8, about: 'Sparkling glints that twinkle around the crystal rim per second.' },
  },
  variants: {
    emerald: {
      about: 'A faster emerald crystal in thick green mist with many circling motes.',
      colors: ['#2fd88a', '#0d6b52', '#a8ffd8', '#eafff4'],
      params: { spin: 3, mistDensity: 1.3, swirl: 2, moteCount: 36, glintRate: 5 },
    },
    slowSapphire: {
      about: 'A slow deep-blue crystal in thin drifting mist, calm and quiet.',
      colors: ['#3b6dff', '#1b2a7a', '#8fb8ff', '#e6f0ff'],
      params: { spin: 1, swirl: 1, orbitSpeed: 0.7, moteCount: 14, glintRate: 2, mistDensity: 0.8 },
    },
    mini: {
      about: 'A small close crystal with tight mist and a few bright motes for a tiny target.',
      params: { crystalSize: 0.68, mistSize: 0.72, orbitRadius: 0.8, moteCount: 12, glintRate: 2, spin: 2.5, bob: 0.06 },
    },
    storm: {
      about: 'A large fast-swirling storm of violet mist around a bright crystal.',
      colors: ['#a65bff', '#3a1670', '#ffd36b', '#fff3c9'],
      params: { crystalSize: 0.95, mistSize: 1.3, mistDensity: 1.45, swirl: 3, orbitSpeed: 2.2, moteCount: 42, glintRate: 7, spin: 3.5 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
