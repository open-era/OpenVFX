import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { iceCoat, icePop } from '../../shapes/ice-pop-crystals.ts';

type Params =
  | 'cover'
  | 'crystals'
  | 'glintRate'
  | 'glintSize'
  | 'flakeRate'
  | 'flakeSize'
  | 'spreadTime';

// Two seconds: 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), so the hold loops cleanly.
const PERIOD = 2;
// Release after stop(): the crystal crust shatters off and the bare ice pop leaves.
const RELEASE = 0.6;
// Quad half-size of the ice pop prop and its coating, in effect units.
const POP = 1.55;

/** Shared builder for the plain and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { cover, crystals, glintRate, glintSize, flakeRate, flakeSize, spreadTime } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  // Seconds the crust takes to creep over the face; reduced motion gets there sooner.
  const openDur = calm ? Math.max(0.16, spreadTime * 0.7) : spreadTime;

  // ---- The ice pop prop itself. Static while held, shrinking away only as the play ends.
  fx.shape(icePop, {
    name: 'icePop',
    size: POP * k,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.18 : 0.04,
    close: { size: keys([0, 1], [0.84, 1], [1, 0]) },
  });

  // ---- Crystal crust: an opening layer that creeps up over the face, then the held full coat.
  const coatPaint = { color: 'core', color2: 'accent', color3: 'secondary', glow: soft ? 0.42 : 0.06 } as const;
  fx.shape(iceCoat, {
    name: 'crystals',
    loop: false,
    dur: openDur,
    size: POP * k,
    ...coatPaint,
    p: { grow: ramp(0.02, 1, ease.smooth), cover, scale: crystals },
  });
  fx.shape(iceCoat, {
    name: 'crystals',
    at: openDur,
    size: POP * k,
    ...coatPaint,
    p: { grow: 1, cover, scale: crystals },
    close: {
      size: keys([0, 1], [0.86, 1], [1, 0]),
      p: { grow: keys([0, 1], [0.45, 1], [1, 0]) },
    },
  });

  // ---- Sparkling glints: twinkling points scattered through the depth of the face.
  fx.field({
    name: 'glints',
    sprite: soft ? 'flare' : 'glow',
    rate: glintRate * n,
    life: [0.5, 1],
    from3d: { shape: 'box', w: 0.88 * k, h: 1.3 * k, d: 0.34, at: [0, 0.16 * k, 0] },
    speed: [0, 0],
    gravity: 0,
    size: [glintSize * 0.55, glintSize],
    sizeOver: keys([0, 0.08], [0.2, 1], [0.55, 0.82], [0.85, 0.26], [1, 0]),
    alphaOver: pix ? undefined : fade(0.08, 0.4),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.95 : 0.22,
    close: { size: keys([0, 1], [0.35, 0]) },
  });

  // ---- Tiny crystal flakes shedding off the crust and drifting down under gravity.
  fx.field({
    name: 'flakes',
    sprite: 'shard',
    rate: flakeRate * n,
    life: [0.5, 1],
    from3d: { shape: 'box', w: 0.88 * k, h: 1.24 * k, d: 0.4, at: [0, 0.16 * k, 0] },
    speed: [0, 0.32],
    gravity: 2.4,
    drag: 1.6,
    size: [flakeSize * 0.55, flakeSize],
    aspect: pix ? [1, 1.3] : [1.2, 1.8],
    rot: pix ? 0 : [0, TAU],
    spin: calm || pix ? 0 : [-6, 6],
    sizeOver: keys([0, 1], [0.65, 0.9], [1, 0]),
    alphaOver: pix ? undefined : fade(0.08, 0.35),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.6 : 0.1,
    close: { size: keys([0, 1], [0.4, 0]) },
  });

  // ---- When the game stops the effect, shards of crystal burst off the frozen face in 3D.
  fx.mesh({
    name: 'shards',
    when: 'stop',
    at: 0.02,
    geometry: 'shards',
    count: Math.max(4, Math.round(12 * k)),
    size: keys([0, 0.09], [0.5, 0.075], [1, 0]),
    pos: [0, 0, 0.27],
    radius: 0.32,
    speed: 1.8,
    lift: 1.6,
    gravity: 6,
    drag: 1.2,
    spin: 8,
    variation: 0.55,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    rim: 0.7,
    emissive: 0.6,
    fallback: {
      shape: burst,
      spec: {
        size: keys([0, 0.04], [0.15, 0.82], [1, 0]),
        color: 'primary',
        color2: 'core',
        alpha: fall(0.3),
        glow: 0.6,
      },
    },
  });

  // ---- Sounds: an icy crackle as the crust creeps on, a soft shimmer while held, a crack on stop.
  fx.sound('sparkle', { at: 0.02, pitch: 1.5, volume: 0.34 });
  fx.sound('shimmer', { loop: true, volume: 0.2, pitch: 1.45 });
  fx.sound('pop', { when: 'stop', at: 0.02, volume: 0.52 });
  fx.sound('sparkle', { when: 'stop', at: 0.06, pitch: 1.25, volume: 0.36 });
}

export default defineEffect({
  id: 'ice.sparkling-ice-pop',
  title: 'Sparkling ice pop',
  category: 'ice',
  kind: 'creep',
  objects: ['icePop'],
  elemental: true,
  use: 'Place on a frozen treat at the centre of the play when a crust of sparkling crystals creeps over its face and keeps glinting until it is shattered.',
  find: {
    en: [
      'sparkling crystals covering ice pop',
      'crystal crust on a popsicle',
      'glittering frost on ice pop',
      'sugar crystals covering popsicle',
      'frozen treat coated in sparkles',
      'sparkling ice lolly',
      'iced popsicle glints',
    ],
    zh: ['冰棒上闪烁的冰晶', '冰棍覆盖闪光结晶', '冰棒结霜闪光', '糖霜冰棒', '冰棒上的冰晶'],
  },
  events: ['debuff.freeze'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.42,
  extentMax: 1.55,
  center: [0, -0.1],
  params: {
    cover: {
      default: 0.92,
      min: 0.5,
      max: 1,
      about: 'How much of the ice pop face the crystal crust finally covers: 1 is the whole face, 0.5 leaves the upper half bare.',
    },
    crystals: {
      default: 1,
      min: 0.55,
      max: 1.5,
      about: 'Density of the crystal facets in the crust; larger values make smaller, finer crystals.',
    },
    glintRate: {
      default: 24,
      min: 6,
      max: 48,
      about: 'Sparkling glints that twinkle across the face per second.',
    },
    glintSize: {
      default: 0.09,
      min: 0.05,
      max: 0.14,
      about: 'Half-size of the largest glint.',
    },
    flakeRate: {
      default: 7,
      min: 0,
      max: 20,
      about: 'Crystal flakes drifting down off the crust per second; 0 for none.',
    },
    flakeSize: {
      default: 0.065,
      min: 0.035,
      max: 0.1,
      about: 'Half-size of the falling crystal flakes.',
    },
    spreadTime: {
      default: 0.85,
      min: 0.4,
      max: 1.4,
      about: 'Seconds the crystal crust takes to creep over the face.',
    },
  },
  variants: {
    frosted: {
      about: 'A thick pale-blue frost takes its time coating the whole treat in fine dense glints.',
      params: { spreadTime: 1.3, cover: 1, crystals: 1.35, glintRate: 34, glintSize: 0.055, flakeRate: 12 },
      colors: ['#aee9ff', '#3f6fc4', '#eaffff'],
    },
    candyGlitter: {
      about: 'A glossy pink and gold candy coat sparkling with huge fast glitter and almost no falling flakes.',
      params: { cover: 0.74, crystals: 0.72, glintRate: 44, glintSize: 0.105, flakeRate: 2 },
      colors: ['#ff4f9a', '#7a2cff', '#fff06b'],
    },
    mini: {
      about: 'A small bite-size treat that frosts over quickly with a few bright sparkles.',
      params: { glintRate: 12, glintSize: 0.085, flakeRate: 4, spreadTime: 0.45, crystals: 0.65 },
      scale: 0.65,
    },
    crystalStorm: {
      about: 'The whole face freezes fast and sheds a heavy fall of crystal flakes for a frosty status hit.',
      params: { cover: 1, crystals: 1.45, flakeRate: 20, flakeSize: 0.08, glintRate: 9, glintSize: 0.05, spreadTime: 0.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
