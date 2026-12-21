import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { microbeCurrent, microbeField } from '../../shapes/microbe-wave.ts';

type Params = 'count' | 'size' | 'contract' | 'wavelength' | 'waveSpeed' | 'slant' | 'bow' | 'crest' | 'wander' | 'tail' | 'motes';

// Seconds the play lasts: a whole number of drawings in both stepped themes (30 at 15 a second, 24 at 12 a second).
const DURATION = 2;
// Half-size of the culture quad, and the effect's extent. The round culture sits inside it, and the drifting specks
// stay within it even with every parameter at its largest.
const FIELD = 2;
// Half-width of the crest band, in units, at its widest.
const BAND = 0.14;

const grow = (u: number): number => ease.out(clamp01(u / 0.1));
const settle = (u: number): number => 1 - ease.smooth(clamp01((u - 0.66) / 0.26));
const alive = (u: number): number => grow(u) * settle(u);
// The layers' own alpha closes last, so the core sees the shapes gone at the end of the play.
const closeOut = (u: number): number => 1 - ease.smooth(clamp01((u - 0.88) / 0.1));
const band = (u: number): number => BAND * ease.out(clamp01(u / 0.12)) * (1 - ease.smooth(clamp01((u - 0.62) / 0.26)));

/** Both versions share this builder; `calm` is the reduced-motion one, with a gentler, slower wave on a strict grid. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, size, contract, wavelength, waveSpeed, slant, bow, crest, wander, tail, motes } = fx.p;
  const surge = calm ? waveSpeed * 0.55 : waveSpeed;
  const depth = calm ? contract * 0.6 : contract;
  const loose = calm ? 0 : wander;
  const wave = { wavelength, speed: surge, slant, bow };

  // The crest light rides beneath the creatures; the creatures contract and flare over it; specks drift across.
  fx.shape(microbeCurrent, {
    name: 'current', size: FIELD, color: 'core', color2: 'accent', glow: 0.6,
    alpha: closeOut, p: { ...wave, band },
  });
  fx.shape(microbeField, {
    name: 'creatures', size: FIELD, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.5,
    alpha: closeOut, p: {
      ...wave, count, size, contract: depth, crest, wander: loose, tail,
      alive: (u: number) => alive(u),
    },
  });
  fx.sprites({
    name: 'motes', sprite: 'mote', count: motes * fx.intensity, emit: 0.7,
    life: [0.55, 0.95], from: { shape: 'disc', r: 1.05 }, dir: 0, spread: 1,
    speed: [0.06 * surge, 0.14 * surge], drag: 0.6, wobble: { amp: 0.04, freq: 3 },
    size: [0.022, 0.042], aspect: [1, 1.6], rot: 'velocity',
    color: ['primary', 'accent', 'core'], alphaOver: fade(0.18, 0.45), glow: 0.65,
  });
  fx.sound('bubble', { volume: 0.5 });
  fx.sound('shimmer', { at: 0.4, volume: 0.4 });
}

export default defineEffect({
  id: 'nature.microbial-wave',
  title: 'Microbial contraction wave',
  category: 'nature',
  use: 'Play over a petri dish, slime patch or microscopic field when a culture pulses: a wave of contraction sweeps through a crowd of microbes, each pulling in and flaring as its crest passes.',
  find: {
    en: ['microscopic creatures', 'microbes contracting', 'contraction wave', 'ciliate wave', 'bacteria wave', 'microscope', 'petri dish', 'culture pulse', 'germ wave', 'cellular wave'],
    zh: ['微生物', '微生物收缩波', '显微镜', '细胞收缩', '细菌波', '培养皿', '微观生物'],
  },
  events: ['spawn', 'spawn.enemy'],
  timing: 'once',
  duration: DURATION,
  extent: FIELD,
  kind: 'wave',
  objects: [],
  params: {
    count: { default: 7, min: 6, max: 10, about: 'Creatures across the culture: a larger number packs more, smaller cells into the field.' },
    size: { default: 0.95, min: 0.55, max: 1, about: 'How full each creature is of its cell: 0.55 small and sparse, 1 nearly touching its neighbours.' },
    contract: { default: 0.6, min: 0.15, max: 0.95, about: 'How hard a creature contracts at the wave crest: how much its body shortens, swells and pulls its tail in.' },
    wavelength: { default: 2.1, min: 1.1, max: 4.2, about: 'Distance between contraction crests along the wave, in units: short ripples or one broad swell.' },
    waveSpeed: { default: 2.6, min: 1.4, max: 6, about: 'How fast the wave travels across the field, in units per second.' },
    slant: { default: -0.25, min: -0.9, max: 0.9, about: 'Tilt of the wave fronts off straight across, in radians.' },
    bow: { default: 0.35, min: -0.8, max: 0.8, about: 'How much the wave fronts bow into arcs; 0 keeps them straight.' },
    crest: { default: 1.8, min: 1, max: 4, about: 'Sharpness of the contraction band: 1 a broad swell, 4 a narrow band of tightly contracted creatures.' },
    wander: { default: 0.7, min: 0, max: 1, about: 'How loosely the creatures are scattered and turned: 0 for a strict grid, 1 for loose misaligned cells.' },
    tail: { default: 0.75, min: 0.15, max: 1, about: 'Length of each creature\'s trailing flagellum, as a share of the longest.' },
    motes: { default: 18, min: 0, max: 60, about: 'Specks of suspended matter drifting through the fluid; 0 for none.' },
  },
  variants: {
    toxic: {
      about: 'A sickly green culture: the creatures contract hard under a thick, sharp band of light.',
      colors: ['#8dff2a', '#2f9d2a', '#e8ff6a', '#ffd23a'],
      params: { contract: 0.9, crest: 2.8, wavelength: 1.6, motes: 40 },
      parts: { current: { glow: 1.3 } },
    },
    frenzy: {
      about: 'A fast, restless culture: short quick ripples sweep across many jittery creatures.',
      speed: 1.7, params: { waveSpeed: 5, wavelength: 1.2, crest: 2.2, wander: 0.9, count: 9 },
    },
    giant: {
      about: 'A few huge creatures seen close: a slow, broad swell rolls through long-tailed cells.',
      speed: 0.7, params: { count: 6, size: 1, contract: 0.75, wavelength: 3.6, tail: 1, motes: 16 },
    },
    bloom: {
      about: 'A luminous amber bloom: a hot band sweeps through a wide swell with plenty of glowing specks.',
      colors: ['#ffb347', '#ff5e3a', '#fff1a8', '#ffffff'],
      params: { motes: 58, crest: 1.2, contract: 0.5, wavelength: 2.8 },
      parts: { motes: { glow: 1.2 }, current: { size: 1.1 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
