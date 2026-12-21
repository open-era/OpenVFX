import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { thornFan } from '../../shapes/thorn-fan.ts';

type Params = 'blades' | 'radius' | 'spin' | 'sweep' | 'barb' | 'wake' | 'shards' | 'motes';

// Two seconds: whole drawings in both toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
const RELEASE = 0.5;

/** Closing curves over the release: hold, collapse cleanly to nothing before the end. */
const closeSize = keys([0, 1], [0.18, 0.97], [0.7, 0.14], [0.86, 0], [1, 0]);
const closeRibbon = keys([0, 1], [0.12, 1], [0.64, 0], [1, 0]);
const closeMotes = keys([0, 1], [0.26, 1], [0.7, 0], [1, 0]);

/** Shared builder: the spinning fan lies on the floor, its quills and splinters stand up in space. */
function make(fx: Fx<Params>, calm: boolean): void {
  const blades = Math.round(fx.p.blades);
  const R = fx.p.radius * Math.sqrt(fx.intensity);
  const turns = calm ? 0 : Math.round(fx.p.spin);
  const phase = fx.rand.next() * TAU;
  const sweep = fx.p.sweep;
  const barb = fx.p.barb;
  const wake = fx.p.wake * (calm ? 0.3 : 1);
  const quad = R * 1.08;
  const angle = (u: number): number => phase + TAU * turns * u;

  // The rotor: curved golden thorn branches with hooked barbs, laid on the ground and spinning about the hub.
  fx.shape(thornFan, {
    name: 'blades', space: 'ground', size: quad, rot: angle,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.5,
    p: { blades, sweep, barb },
    close: { size: closeSize },
  });

  // Upright 3D thorn quills around the hub, turning with the rotor in the scene's ground plane.
  fx.mesh({
    name: 'quills', geometry: 'spikes', count: blades,
    size: R * 0.44, radius: R * 0.52, rot: angle,
    variation: 0.22, spin: 0,
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.6, emissive: 0.45,
    fallback: 'none',
    close: { size: closeSize },
  });

  // Luminous wakes sweeping behind the blade tips.
  for (let i = 0; i < blades; i++) {
    const base = phase + TAU * i / blades;
    fx.ribbon({
      name: 'wake', space: 'ground', dur: PERIOD,
      path: (s, u) => {
        const lead = base + TAU * turns * u;
        const lag = wake * (TAU / blades) * (1 - s);
        const a = lead - lag;
        const rad = R * (0.96 - 0.1 * (1 - s) * (1 - s));
        return [Math.cos(a) * rad, Math.sin(a) * rad];
      },
      width: R * 0.065,
      taper: s => s ** 0.9,
      color: ['secondary', 'primary', 'core'], glow: 0.85,
      close: { size: closeSize, alpha: closeRibbon },
    });
  }

  // Torn thorn splinters thrown off the rim: real tumbling 3D shards that hop and vanish in one cycle.
  const splinters = Math.max(1, Math.round(fx.p.shards * fx.intensity * (calm ? 0.5 : 1)));
  fx.mesh({
    name: 'splinters', geometry: 'shards', count: splinters, dur: 1,
    size: u => R * 0.098 * (1 - u ** 3),
    radius: R * 0.78,
    speed: R * 0.78 * (calm ? 0.35 : 1), lift: R * 0.5 * (calm ? 0.35 : 1),
    gravity: 1, drag: 2.2, spin: 7, variation: 0.28,
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.55, emissive: 0.5,
    fallback: 'none',
    close: { size: closeSize },
  });

  // Golden motes stirred up from the hub in a shallow 3D cone that spirals outward.
  fx.field({
    name: 'motes', sprite: 'mote', space: 'ground',
    rate: fx.p.motes * fx.intensity * (calm ? 0.5 : 1),
    life: [0.5, 1],
    from3d: { shape: 'sphere', at: [0, 0, 0.16], r: R * 0.3 },
    tilt: 0.28, spread: 0.5,
    speed: [R * 0.28 * (calm ? 0.4 : 1), R * 0.78 * (calm ? 0.4 : 1)],
    drag: 1.5, dragZ: 2.2, gravityZ: -0.55,
    size: [0.05, 0.115],
    sizeOver: keys([0, 0], [0.12, 1], [0.72, 0.82], [1, 0]),
    alphaOver: fade(0.08, 0.45),
    color: ['core', 'accent', 'primary'], glow: 0.85,
    close: { size: closeMotes },
  });

  // The hot boss at the heart of the fan.
  fx.shape(disc, {
    name: 'hub', space: 'ground', size: R * 0.2,
    color: 'accent', color2: 'core', glow: 0.6,
    p: { radius: 0.75, hole: -0.12, bloom: 1 },
    close: { size: closeSize },
  });

  fx.sound('hum', { loop: true, pitch: 0.78, volume: 0.45 });
  fx.sound('wind', { loop: true, pitch: 0.62, volume: 0.28 });
}

export default defineEffect({
  id: 'nature.thorn-fan',
  title: 'Spinning thorn fan',
  category: 'nature',
  use: 'Play it on a spot of floor when a golden thorn fan spins like a trap, cutting and throwing splinters around its hub.',
  find: {
    en: ['spinning yellow thorn fan', 'spinning thorn fan', 'thorn fan trap', 'golden thorn rotor', 'bramble pinwheel', 'spinning bramble blades'],
    zh: ['旋转黄色荆棘扇', '旋转荆棘扇', '荆棘飞轮', '金黄荆棘旋转刃'],
  },
  events: ['debuff.bleed'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.6,
  extentMax: 3.4,
  kind: 'orbit',
  objects: [],
  params: {
    blades: { default: 6, min: 3, max: 9, about: 'Number of hooked thorn blades on the rotor.' },
    radius: { default: 1.85, min: 1.25, max: 2.4, about: 'Reach of the thorn tips in world units.' },
    spin: { default: 2, min: 1, max: 4, about: 'Whole turns the fan makes in each two-second cycle.' },
    sweep: { default: 0.55, min: 0.15, max: 1.1, about: 'How far each blade hooks backward, in radians.' },
    barb: { default: 1, min: 0.45, max: 1.6, about: 'Length of the hooked barbs along each blade.' },
    wake: { default: 0.6, min: 0.2, max: 1.25, about: 'Length of the glowing wake behind each tip, as a share of blade spacing.' },
    shards: { default: 12, min: 4, max: 24, about: 'Loose thorn splinters flung off the rim each cycle.' },
    motes: { default: 22, min: 8, max: 40, about: 'Golden pollen motes stirred up per second.' },
  },
  variants: {
    thicket: {
      about: 'A few huge hooked blades scythe outward with a heavy spray of splinters.',
      colors: ['#ffe066', '#c98a1a', '#fff6c4', '#ffb300'],
      speed: 0.85,
      params: { blades: 4, radius: 2.05, sweep: 0.82, barb: 1.4, wake: 0.95, shards: 20, motes: 30 },
    },
    slowFan: {
      about: 'The fan turns lazily once a cycle with long golden wakes and drifting pollen.',
      colors: ['#ffe36b', '#b8862b', '#fffad1', '#ffd23f'],
      speed: 0.8,
      params: { spin: 1, sweep: 0.35, wake: 1.1, shards: 6, motes: 34 },
    },
    buzzsaw: {
      about: 'Nine narrow straight blades whip around four times a cycle in a bright blur.',
      colors: ['#fff176', '#8a6a00', '#ffffff', '#ffd000'],
      params: { blades: 9, spin: 4, sweep: 0.15, barb: 0.6, wake: 0.4, shards: 24, motes: 10 },
      parts: { wake: { glow: 1.2 } },
    },
    amberHive: {
      about: 'A compact amber fan sheds a thick cloud of glowing pollen around a quiet spin.',
      colors: ['#ffb347', '#8f4a12', '#ffe4b0', '#ff7a00'],
      params: { blades: 5, radius: 1.55, sweep: 0.7, barb: 0.85, wake: 0.75, motes: 40 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
