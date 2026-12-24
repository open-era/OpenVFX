import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { splashColumn, splashCrown, splashPlops, splashRipple } from '../../shapes/splash.ts';

type Params =
  | 'size'
  | 'swellTime'
  | 'wobble'
  | 'droplets'
  | 'spread'
  | 'crownHeight'
  | 'spikes'
  | 'rippleReach'
  | 'plops';

const DURATION = 1.55;

// A turned solid drop: bulbous foot and a tapering teardrop crown, about 1.04 units tall and 1 unit wide in local units.
const BEAD_PROFILE: readonly (readonly [number, number])[] = [
  [0.36, 0], [0.47, 0.09], [0.5, 0.25], [0.46, 0.45], [0.36, 0.65], [0.22, 0.83], [0.08, 0.96], [0, 1.04],
];

/** Shared builder for the full-motion and reduced-motion plays; `calm` lowers the crown and gentles the spray. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, swellTime, wobble, droplets, spread, crownHeight, spikes, rippleReach, plops } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const S = size;
  const T = swellTime;
  const calmK = calm ? 0.78 : 1;

  // ---- 1. The swelling drop: a solid turned bead rises out of the wet surface, wobbles as it fills, then pops.
  const beadScale = 0.83 * S;
  const wobAmp = wobble * (calm ? 0.45 : 1);
  const beadDur = T + 0.05;
  const collapseAt = (u: number): number => 1 - ease.inCubic(clamp01((u * beadDur - (T - 0.01)) / 0.06));
  const beadSize = (u: number): number => {
    const t = u * beadDur;
    const grow = 0.12 + 0.88 * ease.outCubic(clamp01(t / (0.86 * T)));
    const pulse = 1 + 0.06 * Math.sin(t * Math.PI * 6 / T) * wobAmp * clamp01(t / 0.14);
    return beadScale * grow * collapseAt(u) * pulse;
  };
  const lean = fx.rand.range(-0.18, 0.18);
  const beadTilt = (u: number): number => {
    const t = u * beadDur;
    return (lean + 0.24 * wobAmp * Math.sin(t * Math.PI * 5.5 / T)) * clamp01(t / 0.12) * collapseAt(u);
  };
  fx.mesh({
    name: 'bead',
    geometry: { kind: 'lathe', profile: BEAD_PROFILE, segments: 20 },
    dur: beadDur,
    size: beadSize,
    tilt: beadTilt,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.7, emissive: 0.35,
    fallback: 'none',
  });

  // A tight meniscus ring hugs the drop's foot while it swells, thinning to nothing as the drop lets go.
  fx.shape(splashRipple, {
    name: 'ripples', space: 'ground', pos: [0, 0, 0.01], dur: T, size: S * 0.66,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.7,
    p: {
      radius: ramp(0.3, 0.82, ease.outCubic),
      width: keys([0, 0.012], [0.2, 0.055], [0.78, 0.062], [0.94, 0.02], [1, 0]),
      wobble: 0.01,
      bloom: soft ? 0.9 : 0,
    },
  });

  // ---- 2. Burst at T: the scalloped splash crown snaps open around the foot of the collapsing drop.
  const spreadP = spread;
  const crownH = S * 1.12 * crownHeight * calmK;
  const crownW = S * 1.55 * (0.72 + 0.28 * spreadP);
  fx.shape(splashCrown, {
    name: 'crown', at: T - 0.025, dur: 0.4,
    pos: [0, crownH * 0.5, 0], facing: 'upright', rot: fx.rand.range(-0.07, 0.07),
    size: [crownW, crownH / 1.68],
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.72,
    p: {
      height: keys([0, 0.28], [0.18, 0.92], [0.5, 0.84], [0.82, 0.24], [1, 0]),
      spread: keys([0, 0.62], [0.22, 0.9], [0.78, 0.96], [1, 0.78]),
      spikes: Math.round(spikes),
      tear: keys([0, 0], [0.2, 0.1], [0.54, 0.62], [1, 1]),
      bloom: soft ? 1 : 0,
    },
  });

  // A short rebound jet and bead shoots up through the opened crown and falls back.
  const jetH = S * 0.95 * (0.6 + 0.4 * crownHeight) * calmK;
  fx.shape(splashColumn, {
    name: 'crown', at: T + 0.11, dur: 0.42,
    pos: [0, jetH * 0.5, 0], facing: 'upright',
    size: [S * 0.8, jetH / 1.68],
    color: 'primary', color2: 'accent', color3: 'secondary', glow: 0.7,
    p: {
      rise: keys([0, 0.08], [0.32, 0.9], [0.5, 0.84], [0.84, 0.22], [1, 0]),
      width: keys([0, 0.36], [0.3, 0.3], [0.75, 0.22], [1, 0.12]),
      sway: calm ? 0 : ramp(0, fx.rand.range(-0.55, 0.55), ease.out),
      pinch: keys([0, 0.1], [0.42, 0.7], [1, 0.2]),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 3. Flung droplets and fine spray fill a real upward cone in space, so the spray reads from any angle.
  const vScale = S * (calm ? 0.72 : 1);
  fx.field({
    name: 'droplets', sprite: 'drop', at: T, emit: 0.1,
    count: Math.max(4, Math.round(droplets * fx.intensity)),
    life: [0.42, 0.68],
    from3d: { shape: 'cone', r: 0.32 * S * spreadP, h: 0.5 * S, at: [0, 0.26 * S, 0] },
    speed: [2.1 * vScale, 4.0 * vScale], gravity: 11 * S, drag: 0.5,
    size: [0.046 * k, 0.105 * k], sizeOver: keys([0, 0.55], [0.1, 1], [0.8, 0.86], [1, 0]),
    aspect: [1.05, 1.7], rot: 'velocity',
    color: ['core', 'accent', 'primary'], glow: 0.5,
  });
  fx.field({
    name: 'droplets', sprite: 'mote', at: T, emit: 0.12,
    count: Math.max(6, Math.round(droplets * 1.4 * fx.intensity)),
    life: [0.3, 0.52],
    from3d: { shape: 'cone', r: 0.42 * S * spreadP, h: 0.56 * S, at: [0, 0.22 * S, 0] },
    speed: [1.6 * vScale, 3.3 * vScale], gravity: 10 * S, drag: 1.05,
    size: [0.024 * k, 0.056 * k], sizeOver: keys([0, 0.7], [0.12, 1], [1, 0]),
    color: ['core', 'accent', 'secondary'], glow: 0.78,
  });

  // ---- 4. Surface ripples race out across the floor from the burst, with a smaller second wave behind.
  const rippleW = (soft ? 0.044 : 0.052) * (0.88 + 0.12 * chunk);
  const outerQuad = S * rippleReach * 1.16;
  fx.shape(splashRipple, {
    name: 'ripples', space: 'ground', at: T, dur: 0.76, size: outerQuad,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.72,
    p: {
      radius: ramp(0.18, 0.84, ease.outCubic),
      width: keys([0, rippleW * 1.15], [0.14, rippleW], [0.66, rippleW * 0.45], [0.82, 0.014], [1, 0]),
      wobble: calm ? 0.004 : 0.01,
      bloom: soft ? 1 : 0,
    },
  });
  fx.shape(splashRipple, {
    name: 'ripples', space: 'ground', at: T + 0.08, dur: 0.58, size: outerQuad * 0.68,
    color: 'accent', color2: 'core', color3: 'secondary', glow: 0.68,
    p: {
      radius: ramp(0.16, 0.82, ease.outCubic),
      width: keys([0, rippleW * 1.05], [0.15, rippleW * 0.88], [0.66, rippleW * 0.42], [0.82, 0.014], [1, 0]),
      wobble: calm ? 0.004 : 0.009,
      bloom: soft ? 0.9 : 0,
    },
  });

  // ---- 5. Tiny landing rings on the wet floor where the falling droplets touch down.
  const plopN = Math.round(plops);
  if (plopN > 0) {
    fx.shape(splashPlops, {
      name: 'plops', space: 'ground', at: T + 0.16, dur: 0.55,
      size: S * rippleReach * 1.08,
      color: 'primary', color2: 'core', glow: 0.78,
      p: {
        count: Math.max(2, plopN), ringRadius: 0.58, plopSize: 0.095,
        width: (soft ? 0.016 : 0.02) * (0.9 + 0.1 * chunk),
        bloom: soft ? 1 : 0,
      },
    });
  }

  fx.feel({ at: T, shake: calm ? 0.06 : 0.14, zoom: calm ? 0 : 0.015 });
  fx.sound('bubble', { at: 0, volume: 0.34, pitch: 1.1 });
  fx.sound('pop', { at: T, volume: 0.5, pitch: 1.05 });
  fx.sound('splash', { at: T + 0.01, volume: calm ? 0.45 : 0.62, pitch: 1.18 });
  fx.sound('drip', { at: T + 0.34, volume: 0.24, pitch: 1.3 });
}

export default defineEffect({
  id: 'water.swelling-drop',
  title: 'Swelling drop',
  category: 'water',
  kind: 'drops',
  objects: [],
  use: 'A drop swells and wobbles on a wet surface, then bursts into a splash crown, flung droplets and spreading ripples. Place on the water surface where the drop forms.',
  find: {
    en: ['drop swells then splashes', 'swelling drop', 'water drop grows and bursts', 'drop swell splash', 'growing bead splash', 'droplet pop'],
    zh: ['水滴鼓起后溅开', '水滴膨胀飞溅', '水珠鼓起炸开', '落水水滴膨胀'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0, 0.35],
  extentMax: 4.6,
  elemental: true,
  params: {
    size: { default: 1, min: 0.65, max: 1.45, about: 'Overall scale of the swelling drop, crown, droplets and ripples.' },
    swellTime: { default: 0.55, min: 0.32, max: 0.64, about: 'Seconds the drop swells and wobbles before it bursts.' },
    wobble: { default: 0.55, min: 0, max: 1, about: 'How much the swelling drop rocks and pulses; 0 holds it steady.' },
    droplets: { default: 30, min: 6, max: 48, about: 'Number of droplets flung out by the splash.' },
    spread: { default: 1, min: 0.55, max: 1.7, about: 'How wide the upward cone of flung droplets opens.' },
    crownHeight: { default: 1, min: 0.5, max: 1.6, about: 'Height of the splash crown and rebound jet relative to the drop size.' },
    spikes: { default: 7, min: 4, max: 11, about: 'Number of scalloped cusps around the splash crown rim; rounded to a whole number.' },
    rippleReach: { default: 1.7, min: 1, max: 2.5, about: 'Reach of the spreading surface ripples relative to the drop size.' },
    plops: { default: 5, min: 0, max: 8, about: 'Little landing rings where droplets touch down; 0 for none.' },
  },
  variants: {
    dew: {
      about: 'A dainty little drop that barely swells before a small, tight splash of a few droplets.',
      params: { size: 0.68, swellTime: 0.46, wobble: 0.8, droplets: 9, spread: 0.7, crownHeight: 0.62, rippleReach: 1.25, plops: 3 },
      shake: 0.06,
    },
    burst: {
      about: 'A quick-snapping drop that swells fast and blasts a tall crown with a dense wide spray.',
      params: { size: 1.08, swellTime: 0.32, wobble: 0.25, droplets: 42, spread: 1.35, crownHeight: 1.4, rippleReach: 1.85, plops: 7 },
    },
    gel: {
      about: 'A thick, wobbly amber blob that swells lazily and slumps into a low, slow splash.',
      colors: ['#ffb347', '#b5541a', '#fff1c9'],
      speed: 0.72,
      params: { size: 1.2, swellTime: 0.64, wobble: 1, droplets: 12, spread: 0.66, crownHeight: 0.55, rippleReach: 1.05, plops: 4 },
    },
    tidal: {
      about: 'A broad heavy drop whose wide, slow rings sweep far across the surface beneath a big crown.',
      params: { size: 1.35, swellTime: 0.62, droplets: 34, spread: 1.5, crownHeight: 1.25, rippleReach: 2.35, plops: 8 },
    },
    still: {
      about: 'A steady drop that swells without wobbling, then bursts into a crisp small crown and rings.',
      params: { wobble: 0, droplets: 10, crownHeight: 0.8, rippleReach: 1.4, plops: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
