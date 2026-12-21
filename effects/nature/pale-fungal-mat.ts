import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { fungalMat, fungalPulse } from '../../shapes/pale-fungal-mat.ts';

type Params = 'radius' | 'lobes' | 'density' | 'pulses' | 'thickness' | 'spores' | 'rise';

/** Three seconds: a whole number of drawings in both stepped themes (45 at 15 fps in toon, 36 at 12 fps in pixel). */
const PERIOD = 3.0;
const RELEASE = 0.6;
const ATTACK = 0.3;
const UP = Math.PI / 2;

/** Shared builder for the normal and reduced-motion plays; `calm` keeps the same pulses with gentler spore drift. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, lobes, density, pulses, thickness, spores, rise } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const N = Math.max(1, Math.min(3, Math.round(pulses)));
  const pulseDur = PERIOD / N;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;

  // Per-play seeds drive the mat silhouette and the wave wander, so two plays never draw the same patch.
  const matSeed = fx.rand.next();
  const waveSeed = fx.rand.next();

  // ---- 1. Pale fungal mat: an irregular velvety patch with deep folds, glowing veins and a pulse wave flushing out.
  fx.shape(fungalMat, {
    name: 'mat',
    space: 'ground',
    dur: PERIOD,
    size: R * 1.12,
    color: 'core',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.08 : 0,
    alpha: 1,
    close: { size: keys([0, 1], [0.14, 1.03], [0.58, 0]) },
    p: { lobes, density, pulses: N, phase: matSeed, solid },
  });

  // ---- 2. Expanding pulse rings of pale light rolling off the mat in the same rhythm as its breathing.
  fx.shape(fungalPulse, {
    name: 'pulse',
    space: 'ground',
    dur: pulseDur,
    size: R * 1.22,
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.72 : 0,
    alpha: 1,
    close: { size: keys([0, 1], [0.12, 1.04], [0.55, 0]) },
    p: { width: 0.10 * thickness, lobes, phase: waveSeed, solid },
  });

  // ---- 3. Pale spores released in a puff with each pulse, drifting upward on real buoyancy (negative gravity).
  if (spores > 0) {
    const count = Math.max(1, Math.round(spores * fx.intensity));
    const sq = Math.sqrt(R / 2.2) * (0.85 + 0.15 * rise);
    const emit = Math.min(0.5, pulseDur * 0.36);
    fx.sprites({
      name: 'spores',
      dur: pulseDur,
      sprite: 'mote',
      count,
      emit,
      life: [0.42, calm ? 0.54 : 0.6],
      from: { shape: 'disc', r: R * 0.85 },
      dir: UP,
      spread: calm ? 0.55 : 1.0,
      speed: [0.65 * rise, 1.45 * rise],
      gravity: -(0.4 * rise),
      drag: 1.1,
      size: [0.095 * sq, 0.17 * sq],
      sizeOver: flat
        ? keys([0, 0.35], [0.2, 1], [0.7, 0.8], [1, 0])
        : keys([0, 0.28], [0.18, 1], [0.7, 0.85], [1, 0.12]),
      alphaOver: flat ? undefined : keys([0, 0], [0.12, 1], [0.62, 0.9], [1, 0]),
      wobble: calm ? undefined : { amp: 0.12, freq: 1.35 },
      color: ['accent', 'primary', 'core'],
      glow: soft ? 1.0 : 0.2,
      close: { size: keys([0, 1], [0.26, 0]) },
    });
  }

  // ---- 4. Soft ground light breathing with every pulse, for hosts that cast light.
  const lightGain = 0.7 + 0.3 * Math.min(2, fx.intensity);
  fx.light({
    name: 'glow',
    dur: PERIOD,
    color: 'primary',
    pos: [0, 0.15],
    radius: R * 1.9 + 1.0,
    intensity: (u) => (0.44 + 0.34 * Math.cos(u * TAU * N)) * lightGain,
    close: { alpha: keys([0, 1], [0.16, 0.82], [0.58, 0]) },
  });

  // Low hum while the mat pulses, with a soft chime when it appears and when it is dismissed.
  fx.sound('hum', { loop: true, volume: 0.26, pitch: 0.78 });
  fx.sound('sparkle', { at: 0.03, volume: 0.2, pitch: 0.9 });
  fx.sound('sparkle', { when: 'stop', volume: 0.16, pitch: 0.7 });
}

export default defineEffect({
  id: 'nature.pale-fungal-mat',
  title: 'Pulsing pale fungal mat',
  category: 'nature',
  kind: 'glow',
  objects: ['mat'],
  use: 'Lay a pale fungal mat on the ground as a resting hazard or ambient growth, pulsing pale rings and drifting spore puffs while the player stands near it.',
  find: {
    en: [
      'pale fungal mat pulsing',
      'pulsing fungal mat',
      'pale mycelium mat',
      'glowing fungus patch',
      'bioluminescent fungal carpet',
      'pale mushroom mat',
      'pulsing mold patch',
      'pale spore mat',
    ],
    zh: ['苍白真菌席脉动', '脉动的苍白菌毯', '发光菌毯', '苍白菌丝垫', '真菌菌落脉动', '孢子弹跳垫'],
  },
  events: ['debuff.poison'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  // At defaults the pulse quad is 2.2 x 1.22 = 2.68, swelling 4% at the release; spores stay inside it.
  extent: 2.8,
  // At radius 3.2 the pulse quad is 3.2 x 1.22 = 3.904, swelling 4% at the release; spores stay inside it.
  extentMax: 4.1,
  elemental: true,
  params: {
    radius: {
      default: 2.2, min: 1.2, max: 3.2,
      about: 'Half-width of the fungal mat patch on the ground, in units.',
    },
    lobes: {
      default: 1.0, min: 0.3, max: 1.8,
      about: 'Irregular scalloping of the mat edge and wander of the pulse rings.',
    },
    density: {
      default: 1.0, min: 0.35, max: 1.75,
      about: 'Richness of the mottled folds, pale cushions and glowing veins across the mat.',
    },
    pulses: {
      default: 2, min: 1, max: 3,
      about: 'Number of pulses in each cycle, rounded to a whole number; 1 is a slow swell, 3 a quick shiver.',
    },
    thickness: {
      default: 1.0, min: 0.5, max: 1.8,
      about: 'Thickness and carry of each expanding pulse ring.',
    },
    spores: {
      default: 18, min: 0, max: 40,
      about: 'Spores released with each pulse, 0 for none.',
    },
    rise: {
      default: 1.0, min: 0.2, max: 1.5,
      about: 'How high and how fast the released spores drift upward.',
    },
  },
  variants: {
    sporeBloom: {
      about: 'One slow deep pulse releases a thick cloud of drifting spores from a broad, softly lobed mat.',
      colors: ['#c9b6ff', '#5a3d8c', '#ff9be0', '#fff8e6'],
      speed: 0.85,
      params: { pulses: 1, lobes: 1.45, density: 1.3, spores: 40, rise: 1.35, thickness: 1.15 },
    },
    quickShiver: {
      about: 'A compact mat shivers with three fast, thin pulse rings and only a few stray spores.',
      colors: ['#8ff0d0', '#2a6b63', '#c8fff2', '#f6fffb'],
      params: { radius: 1.6, pulses: 3, lobes: 0.7, thickness: 0.65, spores: 8, rise: 0.5 },
    },
    weepingMould: {
      about: 'A huge sallow mat with dense folds, heavily lobed edges and wide slow rings for a creeping blight zone.',
      colors: ['#d7d86a', '#4f5a26', '#fff5a0', '#fffbe4'],
      params: { radius: 3.0, lobes: 1.65, density: 1.6, pulses: 1, thickness: 1.55, spores: 26, rise: 0.8 },
    },
    emberHearth: {
      about: 'A warm amber mat with a single slow pulse and no rising spores, for a quiet glowing floor patch.',
      colors: ['#ffb15e', '#7a3426', '#ffd88a', '#fff6dd'],
      params: { pulses: 1, lobes: 0.8, density: 1.2, spores: 0, rise: 0.5, thickness: 1.25 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
