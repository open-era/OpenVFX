import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { drainGrate, drainRing, drainWet } from '../../shapes/brass-drain.ts';

type Params = 'radius' | 'reach' | 'beats' | 'ringWidth' | 'drops' | 'dropSize' | 'hop' | 'glints' | 'wobble';

// Two seconds is a whole number of drawings in both stepped themes (30 at 15 fps, 24 at 12 fps).
const DURATION = 2;
const RELEASE = 0.6;
const ATTACK = 0.12;
// The vibration ring travels from the collar out to this fraction of its quad's half-size.
const RING_MAX = 0.86;
// The ring starts just inside the outer edge of the brass collar.
const RIM_SCALE = 0.94;

/** Shared builder: the grate and its damp ring on the floor, vibration rings every beat, and droplets with their own glints. */
function paint(fx: Fx<Params>): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const R = p.radius * k;
  const reach = p.reach * k;
  const ringHalf = reach / RING_MAX;
  const grateHalf = R / 0.86;
  const beatCount = Math.max(2, Math.min(8, Math.round(p.beats)));
  const beatDur = DURATION / beatCount;
  const seedPhase = fx.rand.range(0, TAU);
  const wetPhase = fx.rand.range(0, TAU);
  const twist = 0.38 + fx.rand.range(-0.13, 0.13);
  const closeShrink = keys([0, 1], [0.38, 1], [0.92, 0]);

  // 1. The brass drain grate (object): a brass collar, slatted mouth and raised-looking lip drawn on the floor.
  fx.shape(drainGrate, {
    name: 'grate',
    space: 'ground',
    size: grateHalf,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.13 : 0.04,
    p: { twist, sheen: 0.72 },
    close: { size: closeShrink },
  });

  // 2. A steady damp film around the drain, with static arcs of wet sheen (it never flashes on the beat).
  fx.shape(drainWet, {
    name: 'wet',
    space: 'ground',
    size: R * 1.5,
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    alpha: 1,
    glow: soft ? 0.08 : 0.02,
    p: { inner: 0.58, outer: 0.86, phase: wetPhase, sheen: 0.5, bloom: 1 },
    close: { size: closeShrink },
  });

  // 3. Vibration rings on the floor: one leaves the collar at every beat and trembles out across the wet floor.
  const rimFrac = Math.min(RING_MAX * 0.88, (RIM_SCALE * R) / ringHalf);
  const w0 = (0.1 * p.ringWidth * k) / ringHalf;
  fx.shape(drainRing, {
    name: 'ripples',
    space: 'ground',
    at: 0,
    dur: beatDur,
    loop: true,
    size: ringHalf,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: 1,
    glow: soft ? 0.55 : 0.12,
    p: {
      radius: (u) => rimFrac + (RING_MAX - rimFrac) * ease.outCubic(clamp01(u)),
      width: (u) => w0 * (1 - u) * (0.78 + 0.22 * Math.cos(u * Math.PI)),
      wobble: p.wobble,
      phase: seedPhase,
      echo: flat ? 1 : 0.6,
      bloom: 1,
    },
    close: { size: closeShrink },
  });

  // 4. Brass droplets thrown up off the grate on each beat, arcing in depth and falling back, each glinting at its
  // own moment during its hop rather than all together on the beat.
  fx.sprites({
    name: 'droplets',
    sprite: 'mote',
    at: 0,
    dur: beatDur,
    loop: true,
    count: Math.max(1, Math.round(p.drops * fx.intensity)),
    emit: beatDur * 0.4,
    life: [beatDur * 0.62, beatDur * 0.9],
    from: { shape: 'disc', at: [0, 0.07], r: R * 0.5 },
    flight: { from3d: { shape: 'sphere', at: [0, 0.07, 0], r: R * 0.5 }, tilt: 0.5, dragZ: 0.5 },
    dir: Math.PI / 2,
    spread: 1.15,
    speed: [2.1 * p.hop, 3.0 * p.hop],
    gravity: 12.5 * p.hop,
    drag: 0.12,
    size: [p.dropSize * k * 0.75, p.dropSize * k * 1.3],
    sizeOver: keys([0, 0.85], [0.3, 1.12], [0.84, 0.76], [1, 0]),
    color: ['core', 'primary', 'secondary'],
    alpha: 1,
    alphaOver: keys([0, 0], [0.1, 1], [0.86, 0.92], [1, 0]),
    glow: soft ? 0.6 : 0.14,
    each(part) {
      const ph = 0.16 + 0.66 * part.r[0];
      const d = part.u - ph;
      const g = Math.exp(-(d * d) / 0.007);
      part.size *= 1 + 1.05 * g;
      part.alpha *= 0.68 + 0.32 * g;
    },
    close: { size: closeShrink },
  });

  // 5. Individual glints twinkling off the beat in the air over the wet grate, each on its own clock.
  fx.field({
    name: 'glints',
    sprite: 'flare',
    rate: Math.max(1, p.glints * fx.intensity),
    life: [0.14, 0.25],
    from3d: { shape: 'sphere', at: [0, 0.44 * p.hop + 0.06, 0], r: R * 0.55 + 0.16 },
    size: [0.1, 0.17],
    sizeOver: keys([0, 0.16], [0.16, 0.22], [0.62, 1.12], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.62, 0.9], [1, 0]),
    color: ['accent', 'core'],
    rot: [0, TAU],
    spin: [-1.6, 1.6],
    glow: soft ? 0.9 : 0.2,
    close: { size: keys([0, 1], [0.4, 0.9], [0.92, 0]) },
  });

  fx.sound('hum', { loop: true, volume: 0.26, pitch: 0.72 });
  fx.sound('drip', { loop: true, volume: 0.3, pitch: 1.22 });
}

export default defineEffect({
  id: 'water.brass-drain-glint-beat',
  title: 'Brass drain glint beat',
  category: 'water',
  use: 'Place on a wet brass floor drain to show it shuddering with a steady rhythm, sending vibration rings across the floor while brass droplets hop and each glints on its own off the beat.',
  find: {
    en: [
      'wet brass drain flashing rhythmically',
      'brass drain glinting droplets',
      'rhythmic drain vibration rings',
      'wet brass grate droplets glint',
      'shuddering drain ripple pulse',
    ],
    zh: ['湿黄铜排水口有节奏地闪烁', '黄铜排水口震动波纹', '湿黄铜格栅水滴闪光', '有节奏脉动的排水口'],
  },
  events: ['world.quake'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.45,
  extentMax: 3.7,
  kind: 'rings',
  objects: ['grate'],
  elemental: true,
  params: {
    radius: { default: 0.9, min: 0.65, max: 1.25, about: 'Radius of the brass drain mouth in units.' },
    reach: { default: 2.1, min: 1.4, max: 3.0, about: 'How far each vibration ring travels out over the floor.' },
    beats: { default: 4, min: 2, max: 6, about: 'Vibration rings in one 2 s cycle; rounded to a whole number.' },
    ringWidth: { default: 1, min: 0.55, max: 1.7, about: 'Thickness of the vibration rings.' },
    drops: { default: 14, min: 6, max: 26, about: 'Brass droplets thrown up from the grate at each beat.' },
    dropSize: { default: 0.085, min: 0.055, max: 0.12, about: 'Radius of a brass droplet in units.' },
    hop: { default: 1.1, min: 0.6, max: 1.5, about: 'How high the droplets bounce off the grate, as a multiple of the plain hop.' },
    glints: { default: 24, min: 8, max: 40, about: 'Individual droplet glints twinkling per second off the beat.' },
    wobble: { default: 0.6, min: 0, max: 1, about: 'How much the rings tremble out of round; 0 leaves plain smooth rings.' },
  },
  variants: {
    gentle: {
      about: 'Fewer, slower beats with small gentle hops and sparse glints for a quiet background drain.',
      params: { beats: 2, drops: 7, hop: 0.7, glints: 12, wobble: 0.25, reach: 1.7 },
    },
    gilded: {
      about: 'Bright polished brass with dense individual glints and crisp quick hops.',
      colors: ['#f6c350', '#8a5418', '#ffe6a0'],
      params: { glints: 38, drops: 18, dropSize: 0.1, ringWidth: 1.25, wobble: 0.35, reach: 2.3 },
    },
    surge: {
      about: 'A heavy fast beat that throws larger droplets up and sends wide trembling rings across the floor.',
      params: { beats: 6, drops: 26, dropSize: 0.1, hop: 1.35, glints: 30, wobble: 1, reach: 2.7, radius: 1.1 },
    },
    mini: {
      about: 'A small tight drain for a little corner of floor: short reach, small gout and a soft quick pulse.',
      colors: ['#b98a4a', '#3c2a17', '#e8c98c'],
      params: { radius: 0.68, reach: 1.45, dropSize: 0.065, drops: 9, glints: 16, wobble: 0.4 },
    },
  },
  build(fx) {
    paint(fx);
  },
});
