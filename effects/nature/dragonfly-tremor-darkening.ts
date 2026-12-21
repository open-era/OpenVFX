import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dimmingLight, dragonflyBody, dragonflyWings, tremorArcs } from '../../shapes/dragonfly-tremor-darkening.ts';

type Params = 'span' | 'spread' | 'tremor' | 'tremorRate' | 'reach' | 'darken' | 'motes' | 'shedSpeed';

/** Total play length in seconds. */
const DURATION = 2.5;

/** Shared builder for the normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, spread, tremor, tremorRate, reach, darken, motes, shedSpeed } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;

  // Calm (reduced motion): a slow, shallow shudder instead of the quick rattle, same darkening story.
  const rate = calm ? 2.6 : tremorRate;
  const amp = (calm ? 0.32 : 1) * tremor;
  const phase0 = fx.rand.angle();
  const spreadSeed = fx.rand.range(0.94, 1.06);
  const lean = fx.rand.range(-0.05, 0.05);
  const sheenStart = fx.rand.range(0.18, 0.34);

  const phase = (u: number) => TAU * ((u * DURATION * rate) % 1);

  // Appear briskly, hold, then shrink away cleanly so nothing lingers past the end in any theme.
  const appear = keys([0, 0.18], [0.035, 0.94], [0.10, 1], [0.86, 1], [0.92, 0.86], [0.955, 0.48], [0.972, 0.14], [0.984, 0], [1, 0]);
  const shakeEnv = keys([0, 0.18], [0.12, 0.92], [0.5, 1.15], [0.8, 0.95], [0.92, 0.5], [1, 0]);
  const darkCurve = keys([0, 0], [0.10, 0.02], [0.30, 0.24], [0.58, 0.66], [0.82, 1], [1, 1]);

  const shakeAmp = (u: number) => amp * shakeEnv(u);
  const jitterAt = (u: number, mult: number): [number, number] => {
    const ph = phase(u);
    const a = shakeAmp(u) * mult * span;
    return [
      a * 0.055 * (Math.sin(ph + phase0) * 0.7 + Math.sin(ph * 2 + 1.3 + phase0 * 2) * 0.3),
      a * 0.036 * Math.sin(ph + 0.9 + phase0 * 1.6),
    ];
  };
  const bodyPos = (u: number): [number, number] => jitterAt(u, 1);
  const wingPos = (u: number): [number, number] => {
    const j = jitterAt(u, 1);
    return [j[0], j[1] + 0.285 * span * k * appear(u)];
  };
  const rotAt = (u: number) => lean + 0.075 * shakeAmp(u) * Math.sin(phase(u) + 0.6 + phase0);
  const wingFlutter = (u: number) => 0.105 * shakeAmp(u) * (0.62 + 0.38 * Math.sin(phase(u) * 3 + phase0));
  const flickerWave = (u: number) => {
    const ph = phase(u);
    return 0.5 + (calm ? 0.26 : 0.5) * Math.sin(ph + phase0) * Math.sin(ph * 2 + 1.1 + phase0);
  };
  const darkAt = (u: number) => darken * darkCurve(u);

  const shapeFade = keys([0, 0], [0.06, 1], [0.88, 1], [1, 0]);
  const shapeAlpha = soft ? shapeFade : 1;

  // ---- 1. Dying heart-light behind the insect: flickers with the shudder and dims as the rot spreads.
  fx.shape(dimmingLight, {
    name: 'flicker',
    dur: DURATION,
    pos: bodyPos,
    size: (u) => 1.12 * span * k * appear(u) * (1 - 0.28 * darkCurve(u)),
    color: 'core',
    color2: 'primary',
    glow: soft ? 0.85 : 0.5,
    alpha: shapeAlpha,
    p: { radius: 0.62, power: 2.4, dim: darkAt, flicker: flickerWave },
  });

  // ---- 2. Trembling air arcs and shiver ticks around the body.
  const tremorBase = 1.55 * span * reach * k;
  const arcGrow = keys([0, 0.35], [0.08, 0.86], [0.30, 1], [0.84, 1.08], [0.92, 0.86], [0.96, 0.32], [0.98, 0], [1, 0]);
  fx.shape(tremorArcs, {
    name: 'tremor',
    dur: DURATION,
    pos: (u) => jitterAt(u, 1.15),
    size: (u) => tremorBase * arcGrow(u),
    rot: (u) => 0.14 * Math.sin(phase(u) + phase0 * 2),
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.55 : 0,
    alpha: shapeAlpha,
    p: {
      radius: 0.68,
      width: 0.062,
      jitter: (u) => Math.min(1.35, 0.35 + 0.78 * shakeAmp(u)),
      phase,
      breakup: 0.60,
    },
  });

  // ---- 3. Four veined wings (object part), fluttering in the shudder and darkening from the tips inward.
  fx.shape(dragonflyWings, {
    name: 'wings',
    dur: DURATION,
    pos: wingPos,
    rot: rotAt,
    size: [(u) => 1.08 * span * k * appear(u), (u) => 0.74 * span * k * appear(u)],
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.22 : 0,
    alpha: shapeAlpha,
    p: {
      dark: darkAt,
      flutter: wingFlutter,
      spread: spread * spreadSeed,
      veins: 1,
      sheen: (u) => sheenStart + 0.56 * ease.inOut(u),
      shiver: (u) => Math.min(1, shakeAmp(u) * 0.9),
      phase,
    },
  });

  // ---- 4. Whole dragonfly body (object part): head and compound eyes, plated thorax, long segmented abdomen,
  //         six legs; shivers as the darkening front climbs from the tail toward the head.
  fx.shape(dragonflyBody, {
    name: 'body',
    dur: DURATION,
    pos: bodyPos,
    rot: rotAt,
    size: (u) => 0.94 * span * k * appear(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.16 : 0,
    alpha: shapeAlpha,
    p: {
      dark: darkAt,
      shiver: (u) => Math.min(1, shakeAmp(u)),
      phase,
    },
  });

  // ---- 5. Dark motes shed from the trembling wings as the patina takes hold, drifting out and falling.
  const moteCount = Math.max(1, Math.round(motes * fx.intensity));
  fx.sprites({
    name: 'duskMotes',
    sprite: 'mote',
    count: moteCount,
    at: 0.20,
    emit: DURATION * 0.58,
    life: [0.45, 0.72],
    from: { shape: 'ring', r: span * 0.58 * k },
    speed: [0.22 * shedSpeed, 0.85 * shedSpeed],
    gravity: 1.8,
    drag: 0.8,
    size: [0.033 * k, 0.064 * k],
    aspect: [1.1, 1.8],
    sizeOver: (u) => 1 - 0.55 * u * u,
    rot: [0, TAU],
    spin: [-2.5, 2.5],
    color: ['accent', 'secondary', 'secondary'],
    alphaOver: keys([0, 0], [0.10, 1], [0.55, 0.86], [1, 0]),
    glow: 0.08,
  });

  fx.sound('hum', { at: 0.04, volume: 0.17, pitch: 1.45 });
  fx.sound('hiss', { at: 0.58, volume: 0.15, pitch: 0.9 });
}

export default defineEffect({
  id: 'nature.dragonfly-tremor-darkening',
  title: 'Dragonfly shudders and darkens',
  category: 'nature',
  use: 'Place on a dragonfly or small insect in a poison, curse or dying moment as its whole body shakes and turns dark.',
  find: {
    en: ['dragonfly trembling and darkening', 'dragonfly shakes and turns dark', 'insect shivering turning black', 'cursed dragonfly', 'poisoned dragonfly'],
    zh: ['蜻蜓颤抖变黑', '蜻蜓发抖变暗', '昆虫颤抖变暗', '被诅咒的蜻蜓'],
  },
  events: ['hit.light', 'death.enemy'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  extentMax: 2.6,
  kind: 'figure',
  objects: ['wings', 'body'],
  params: {
    span: { default: 1, min: 0.78, max: 1.22, about: 'Overall size of the dragonfly and the sweep of its wings.' },
    spread: { default: 1, min: 0.55, max: 1.2, about: 'How far the four wings open away from the body.' },
    tremor: { default: 1, min: 0.35, max: 1.5, about: 'How hard the body and wings shudder.' },
    tremorRate: { default: 13, min: 5, max: 24, about: 'Shudders per second in smooth themes.' },
    reach: { default: 1, min: 0.75, max: 1.35, about: 'Radius of the trembling vibration arcs.' },
    darken: { default: 0.85, min: 0.45, max: 1, about: 'How dark the wings and body turn by the end.' },
    motes: { default: 18, min: 4, max: 40, about: 'Number of dark motes shed from the wings.' },
    shedSpeed: { default: 1, min: 0.5, max: 1.8, about: 'Speed the shed motes drift outward.' },
  },
  variants: {
    plague: {
      about: 'A sickly green rot shudders hard and sheds a heavy cloud of dark spores.',
      colors: ['#a6e22e', '#2f5d2a', '#f5ff6b', '#fbffe6'],
      params: { tremor: 1.35, tremorRate: 17, darken: 1, motes: 32, shedSpeed: 1.2 },
    },
    wither: {
      about: 'A dry amber husk shudders slowly and crumbles to a dull brown.',
      colors: ['#e8a24c', '#4a2a1c', '#ffd98a', '#fff3d6'],
      params: { tremor: 0.7, tremorRate: 7, darken: 0.95, spread: 0.7, motes: 10, shedSpeed: 0.6, reach: 0.85 },
    },
    frantic: {
      about: 'A pale electric dragonfly thrashes wildly and darkens in seconds.',
      colors: ['#7cf2ff', '#3b2a8f', '#ff7be8', '#f6ffff'],
      params: { tremor: 1.5, tremorRate: 24, spread: 1.15, darken: 0.75, motes: 26, shedSpeed: 1.6 },
    },
    midnight: {
      about: 'A deep indigo creature trembles softly as night closes over it.',
      colors: ['#8f7bff', '#1b1440', '#d6c4ff', '#f2eeff'],
      params: { tremor: 0.55, tremorRate: 6, darken: 1, reach: 1.25, motes: 10, shedSpeed: 0.55 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
