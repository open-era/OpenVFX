import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { darkGasVortex } from '../../shapes/dark-gas-vortex.ts';

type Params = 'radius' | 'arms' | 'twist' | 'spin' | 'density' | 'turbulence' | 'hole' | 'wisps';

/**
 * Turn a puff's painted colour greyer and darker by t (0 none, 1 full), as soot. The effect is painted with
 * roles a game's colours reach and darkened here when it plays plain, so a colour given to the play or to one
 * part reaches every wisp and speck.
 */
const sooty = (p: Particle, t: number): void => {
  const l = 0.2126 * p.rgb[0] + 0.7152 * p.rgb[1] + 0.0722 * p.rgb[2];
  const k = 1 - 0.58 * t;
  p.rgb[0] = (p.rgb[0] + (l - p.rgb[0]) * 0.9 * t) * k;
  p.rgb[1] = (p.rgb[1] + (l - p.rgb[1]) * 0.9 * t) * k;
  p.rgb[2] = (p.rgb[2] + (l - p.rgb[2]) * 0.9 * t) * k;
};

/** The vortex, shared by the full and reduced-motion builds. `calm` slows the swirl and the twin turn. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, arms, twist, spin, density, turbulence, hole, wisps } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const turns = Math.max(1, Math.round(spin));
  const swirlTurns = calm ? Math.max(1, Math.round(turns * 0.5)) : turns;
  const armCount = Math.max(2, Math.round(arms));
  const omega = (turns * TAU) / fx.duration;
  const orbit = calm ? omega * 0.4 : omega;
  const R = radius * k;
  const quad = R * 1.06;
  const puffK = k / Math.sqrt(fx.look.chunk);
  const dyeSwirl = fx.recoloured('swirl');
  const dyeEye = fx.recoloured('eye');
  const dyeWisps = fx.recoloured('wisps');
  const dyeSpecks = fx.recoloured('specks');
  const shapeClose = { size: keys([0, 1], [0.55, 1], [0.94, 0], [1, 0]) };
  const particleClose = { size: keys([0, 0.07], [0.33, 0]) };

  // Outer swirl: broad, torn arms of dark gas winding around the hollow eye.
  fx.shape(darkGasVortex, {
    name: 'swirl', size: quad, color: 'primary', color2: 'secondary', color3: 'accent',
    glow: flat ? 0 : 0.1,
    p: { arms: armCount, twist, spin: swirlTurns, density, turbulence, hole, dye: dyeSwirl ? 1 : 0, layer: 0 },
    close: { ...shapeClose },
  });

  // Inner eye: a tighter funnel turning the other way for depth at the centre of the whirl.
  fx.shape(darkGasVortex, {
    name: 'eye', size: quad * 0.58, color: 'secondary', color2: 'primary', color3: 'accent',
    glow: flat ? 0 : 0.12,
    p: {
      arms: Math.max(2, armCount - 1), twist: twist * 1.4, spin: -Math.max(1, Math.round(swirlTurns * 0.75)),
      density: Math.min(1, density * 0.9), turbulence: turbulence * 0.85, hole: hole * 0.5,
      dye: dyeEye ? 1 : 0, layer: 1,
    },
    close: { ...shapeClose },
  });

  // Loose puffs of soot sliding inward along the arms.
  fx.sprites({
    name: 'wisps', sprite: 'puff', rate: Math.max(1, Math.round(wisps * fx.intensity)),
    life: [0.5, 1], from: { shape: 'ring', r: R * 0.82 }, speed: 0,
    orbit: [orbit * 0.62, orbit * 1.02], pull: { to: [0, 0], over: (u) => u * u },
    size: [0.07 * radius * puffK, 0.13 * radius * puffK], sizeOver: keys([0, 0.3], [0.22, 1], [0.72, 0.86], [1, 0]),
    alphaOver: fade(0.14, 0.38), rot: [0, TAU], spin: [-1.1, 1.1],
    color: ['secondary', 'primary', 'accent'], glow: flat ? 0.06 : 0.16,
    each: (p) => { if (!dyeWisps) sooty(p, 0.92); },
    close: particleClose,
  });

  // Tiny motes of grit and ash carried around the funnel.
  fx.sprites({
    name: 'specks', sprite: 'mote', rate: Math.max(1, Math.round(wisps * 1.05) * fx.intensity),
    life: [0.5, 1], from: { shape: 'ring', r: R * 0.88 }, speed: 0,
    orbit: [orbit * 0.92, orbit * 1.32], pull: { to: [0, 0], over: (u) => u * u },
    size: [0.032 * radius * puffK, 0.058 * radius * puffK], sizeOver: keys([0, 0.38], [0.2, 1], [0.75, 0.82], [1, 0]),
    alphaOver: fade(0.12, 0.3), color: ['accent', 'primary', 'secondary'], glow: 0.55,
    each: (p) => { if (!dyeSpecks) sooty(p, 0.62); },
    close: particleClose,
  });

  fx.sound('wind', { loop: true, pitch: 0.72, volume: 0.38 });
}

export default defineEffect({
  id: 'smoke.dark-gas-vortex',
  title: 'Dark gas vortex',
  category: 'smoke',
  use: 'Loop a slow whirl of dark gas and soot at a vent, a cursed well or a void rift, and stop it when the haze clears.',
  find: {
    en: ['looping dark gas vortex', 'dark gas vortex', 'swirling black smoke loop', 'soot whirlpool loop', 'dark mist vortex', 'black gas spiral'],
    zh: ['循环黑气旋涡', '黑烟漩涡循环', '旋转黑雾', '暗黑气体旋涡'],
  },
  events: ['weather.fog', 'spawn.portal'],
  timing: 'loop',
  duration: 2,
  release: 0.5,
  extent: 1.6,
  extentMax: 2.05,
  kind: 'vortex',
  objects: [],
  params: {
    radius: { default: 1.35, min: 0.95, max: 1.8, about: 'Outer radius of the swirling gas.' },
    arms: { default: 4, min: 2, max: 7, about: 'Number of spiral arms wound around the eye.' },
    twist: { default: 4.6, min: 1.8, max: 7.8, about: 'How tightly each arm winds inward, in radians.' },
    spin: { default: 2, min: 1, max: 4, about: 'Whole turns the gas makes each loop.' },
    density: { default: 0.62, min: 0.28, max: 0.95, about: 'Thickness and coverage of the gas arms.' },
    turbulence: { default: 0.55, min: 0.1, max: 1, about: 'Raggedness of the edges and the churning eddies.' },
    hole: { default: 0.24, min: 0.07, max: 0.44, about: 'How wide the clear hollow eye is.' },
    wisps: { default: 18, min: 8, max: 54, about: 'Loose puffs of soot shed each second.' },
  },
  variants: {
    cyclone: {
      about: 'A tight, fast cyclone with many close arms and billowing edges.',
      params: { arms: 6, twist: 7.2, spin: 4, density: 0.72, turbulence: 0.85, wisps: 34 },
    },
    smother: {
      about: 'A broad, dense bank of soot rolling slowly around a small eye.',
      params: { radius: 1.72, arms: 3, twist: 2.6, spin: 1, density: 0.9, turbulence: 0.4, hole: 0.14, wisps: 16 },
    },
    drift: {
      about: 'A thin, ragged haze with many loose wisps and a wide clear eye.',
      params: { radius: 1.45, arms: 5, twist: 3.4, spin: 1, density: 0.38, turbulence: 0.95, hole: 0.38, wisps: 46 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
