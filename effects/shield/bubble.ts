import { bump, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Curve, Fx, ShapeSpec } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { shieldBubble } from '../../shapes/shield.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'radius' | 'pattern' | 'cellSize' | 'rim' | 'spin' | 'sweep' | 'sparks' | 'twinkles' | 'twinkleSize' | 'shards';

// The bubble shape's own radius inside its quad. The quad is sized so the sphere lands on `radius` units, with
// the space outside left for the rim's glow.
const SPHERE = 0.8;
// Rings that grow past the rim get a bigger quad, so their glow is never clipped into a visible square.
const ROOM = 1.3;
// Seconds the solid shell takes to spring open. The lattice and rim stay live through the whole play.
const OPEN = 0.24;

/** Both versions share one builder; `calm` is the reduced-motion one: the lattice holds still, nothing shakes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const k = Math.sqrt(fx.intensity);
  const quad = R / SPHERE;
  // Sparks, twinkles and shards grow and fly with the bubble, so a big dome breaks into a storm, not specks.
  const big = R / 1.1;
  const by = (a: number, b: number, s: number): [number, number] => [a * s, b * s];
  // Hard-edged themes have a larger chunk: they get a thicker rim and thicker hexagon lines so it all reads, and
  // half as many cells again as soft ones, so the opaque lattice reads as a mesh and not as a ball's panels.
  // Bigger bubbles get more hexagons, so a cell stays about the same size on screen; cellSize scales that size.
  const chunk = fx.look.chunk;
  // Themes that turn fades into shrinking have no see-through paint. There the bubble is drawn opaque, opens by
  // growing and closes by thinning away, and its rings thin instead of fading. Soft themes keep the glowing film.
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const dome = {
    radius: SPHERE, rim: 0.04 * chunk * fx.p.rim, opening: flat ? OPEN : 0, seal: 1,
    cells: Math.max(3, Math.round(((flat ? 7.5 : 5) * Math.sqrt(R / 1.1 / chunk)) / fx.p.cellSize)), line: chunk,
    turn: calm ? 0 : fx.p.spin, sweep: calm ? 0 : fx.p.sweep, phase: fx.rand.next(), solid: flat ? 1 : 0,
  };
  // The dome is two parts drawn as one: its hexagon lattice in the second colour, and over it the film, rim and
  // highlight in the main colour, with a hot core line and a deeper outer edge. The lattice layer has no film, rim
  // or highlight (seal is zero); the dome layer has no lattice. On the soft film the lattice is a
  // little stronger than the shape's own, so the second colour reads there and not only at the bubble's edge.
  const domes = (spec: Omit<ShapeSpec, 'name' | 'color' | 'color2' | 'color3' | 'p'>, p: Record<string, Curve>): void => {
    if (fx.p.pattern > 0) {
      const lattice = { ...p, pattern: flat ? 0.22 + 0.78 * fx.p.pattern : fx.p.pattern * 1.4, tint: 0, rim: 1e-5, seal: 0, spec: 0 };
      fx.shape(shieldBubble, { ...spec, name: 'lattice', color: 'secondary', color2: 'core', color3: 'secondary', p: lattice });
    }
    fx.shape(shieldBubble, { ...spec, name: 'dome', color: 'primary', color2: 'core', color3: 'secondary', p: { ...p, pattern: 0 } });
  };
  // How the flat dome closes over the release (e is 0 at the stop, 1 at the end): it flashes white-hot and cools,
  // its lines flare and thin away, the highlight shrinks, then the rim thins to nothing from the inside while the
  // whole bubble swells a little. Every part is gone by e = 0.6; the size goes to 0 after that, unseen.
  const closing = {
    size: (e: number): number => (e < 0.85 ? 1 + 0.08 * ease.out(e / 0.85) : 1.08 * (1 - (e - 0.85) / 0.15)),
    p: {
      tone: keys([0, 0], [0.1, 0.15], [0.45, 1]),
      // Gone by e = 0.42 at any pattern strength, before the rim: a bare lattice must not outlive it.
      pattern: keys([0, 1.4], [0.15, 1.2], [0.42, 0]),
      spec: keys([0, 1], [0.1, 1], [0.45, 0]),
      rim: keys([0, 1], [0.12, 1], [0.55, 0]),
      seal: keys([0, 1], [0.12, 1], [0.55, 0]),
    },
  };
  // How the soft dome breaks over the release, so it shatters and does not fade: under the stop flash its lattice
  // flares in its own colour and is gone by e = 0.22 (0.1 s), the highlight and film with it, and its rim flares
  // with the stop ring and thins away. What is left of its glow goes by e = 0.55 (0.25 s): from then on only shards
  // and motes remain.
  const burst = {
    size: keys([0, 1], [0.5, 1.06]),
    alpha: keys([0, 1], [0.35, 1], [0.55, 0]),
    p: {
      pattern: keys([0, 1.5], [0.08, 1.3], [0.22, 0]),
      spec: keys([0, 1], [0.18, 0]),
      tint: keys([0, 1.5], [0.08, 1.2], [0.25, 0]),
      rim: keys([0, 1.4], [0.12, 1.6], [0.5, 0]),
    },
  };

  // ---- It snaps into being: a ring that overshoots onto the rim, a pop of light, and sparkles thrown off the rim
  // the moment the ring lands there (about 0.09 s in).
  if (flat) {
    // Match the opening bounce in the shell shader.
    const grow = (u: number): number => 0.2 + 0.8 * ease.outBack(u);
    // The ring rides the growing rim, then thins away onto it: thinning, not fading, so it leaves no grey band.
    const t = (u: number): number => Math.min(1, (u * 0.32) / OPEN);
    fx.shape(solidRing, {
      name: 'ring', loop: false, dur: 0.32, size: quad * ROOM, facing: 'upright', pos: [0, 0, 0.14 * R], color: 'primary', color2: 'core', glow: 0,
      p: { radius: (u) => (SPHERE * grow(t(u))) / ROOM, width: ramp(0.12, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', loop: false, dur: 0.32, size: quad * ROOM, facing: 'upright', pos: [0, 0, 0.14 * R], color: 'primary', color2: 'core', glow: 0.9, alpha: fall(0.4, ease.out),
      p: { radius: ramp(0.3 / ROOM, SPHERE / ROOM, ease.outBack), width: ramp(0.16, 0.03, ease.outCubic) },
    });
    fx.shape(glow, {
      name: 'flash', loop: false, dur: 0.12, size: R * 0.7, color: 'primary', color2: 'core', glow: 1, alpha: ramp(0.7, 0, ease.out),
    });
  }
  // The sparks are hot streaks cooling to the main colour, and star flares cooling to the lattice's colour, like
  // the twinkles that go on riding the rim. The hot core colour is the third colour of a list.
  fx.sprites({
    name: 'sparks', loop: false, at: 0.09, sprite: 'spark', count: fx.p.sparks * k, life: [0.18, 0.36], from: { shape: 'ring', r: R * 0.97 },
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (0.95 + 0.55 * p.u),
    speed: by(2.5, 5, big), drag: 6, size: by(0.045, 0.075, big), aspect: [2.5, 4], sizeOver: fall(0.3),
    color: ['core', 'primary'], glow: 1,
  });
  fx.sprites({
    name: 'sparks', loop: false, at: 0.1, sprite: 'flare', count: fx.p.sparks * (7 / 12) * k, life: [0.25, 0.45], from: { shape: 'disc', r: R * 0.9 },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.8 * R,
    speed: by(0.2, 0.8, big), drag: 3, size: by(0.08, 0.14, big), sizeOver: bump(0.25), spin: [-3, 3],
    color: ['core', 'secondary'], glow: 1,
  });

  // ---- It holds: the see-through sphere, with hot twinkles riding round the rim. The twinkles'
  // longest life is half the period: a stream repeats every max life, so a baked loop closes exactly.
  // It breaks itself over the release: `closing` in flat themes, `burst` in soft ones. The twinkles go with it.
  domes({ size: quad, glow: 0.6, close: flat ? closing : burst }, dome);
  const tw = fx.p.twinkleSize * Math.sqrt(big) * (pixel ? 1.16 : 1);
  fx.sprites({
    name: 'twinkles', sprite: 'flare', rate: fx.p.twinkles * fx.intensity, life: [0.5, 1], from: { shape: 'ring', r: R * 0.93 }, speed: 0,
    depthOffset: (p) => Math.sin(p.r[3] * TAU + p.u * 1.8) * R * 0.92,
    orbit: calm ? 0 : [0.3, 0.7], size: by(0.13, 0.22, tw), sizeOver: bump(0.4), alphaOver: bump(0.4),
    spin: calm || pixel ? 0 : [-2, 2],
    color: fx.recoloured('twinkles', true) ? ['primary', 'secondary'] : ['core', 'secondary'], glow: 1, close: { size: keys([0, 1], [0.4, 0]) },
  });

  // ---- When stopped: the sphere flashes, its rim flares outward and breaks into shards that fly off and fall.
  // In soft themes a flash and a ring burst from the rim while the dome breaks (`burst`). In flat themes the dome's
  // own white-hot flash marks the moment and it thins away (`closing`): a soft flash there could only be a beige
  // patch or a checkerboard.
  if (flat) {
    // A solid band flares out from the rim and shrinks back onto it, thinning, not fading. Its inner edge stays
    // inside the dome's rim the whole time: a ring that leaves the rim passes within a pixel of it on the way, and
    // two pixel circles that close leave a dashed seam of background between them.
    const inner = (SPHERE * 0.95) / ROOM;
    const reach = keys([0, 1.08], [0.3, 1.25], [1, 0.95]);
    const outer = (u: number): number => (SPHERE * reach(u)) / ROOM;
    fx.shape(solidRing, {
      name: 'ring', when: 'stop', dur: 0.24, size: quad * ROOM, facing: 'upright', pos: [0, 0, 0.14 * R], color: 'primary', color2: 'core', glow: 0,
      p: { radius: (u) => (inner + outer(u)) / 2, width: (u) => Math.max(0, outer(u) - inner) },
    });
  } else {
    fx.shape(glow, {
      name: 'flash', when: 'stop', dur: 0.14, size: R * 1.05, color: 'primary', color2: 'core', glow: 1,
      alpha: keys([0, 0.45], [0.3, 0.7], [1, 0]), p: { power: 0.7 },
    });
    fx.shape(ring, {
      // Hot inside, the lattice's colour at its outer edge.
      name: 'ring', when: 'stop', dur: 0.24, size: quad * ROOM, facing: 'upright', pos: [0, 0, 0.14 * R], color: 'core', color2: 'secondary', glow: 1, alpha: keys([0, 0.8], [0.2, 1], [1, 0]),
      p: { radius: ramp(SPHERE / ROOM, (SPHERE * 1.12) / ROOM, ease.outCubic), width: ramp(0.05, 0.12, ease.outCubic) },
    });
  }
  // The break: shards of the film (main colour) and of the lattice (second colour), and a spray of hot motes, one
  // part. In flat themes they leave from just outside the rim and shrink away: fading, or white-hot on the
  // white-hot rim, they would merge with it into a ragged band full of dither holes. There they also wait until the
  // flash has shown as a clean band and the ring has left the rim, and live a little less, to end with the release.
  for (const c of ['primary', 'secondary'] as const) {
    fx.sprites({
      name: 'shards', when: 'stop', at: flat ? 0.1 : 0.04, sprite: 'shard', count: fx.p.shards * 0.5 * k, life: flat ? [0.22, 0.34] : [0.26, 0.42],
      from: { shape: 'ring', r: R * (flat ? 1.06 : 0.98) },
      depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (0.98 + 0.85 * p.u),
      speed: by(calm ? 0.8 : 2, calm ? 1.6 : 4, big), drag: 3.6, gravity: 3,
      // Pixel art: smaller, squarer, unturned blocks; big turned slabs crowd the rim into one jagged heap.
      size: by(0.09, 0.16, pixel ? 0.6 * big : big), aspect: pixel ? [1, 1.5] : [1.3, 2.4], rot: pixel ? 0 : [0, TAU],
      spin: calm || pixel ? 0 : [-9, 9], sizeOver: fall(0.4),
      ...(flat ? {} : { alphaOver: fall(0.5) }), color: c, glow: 0.7,
    });
  }
  fx.sprites({
    name: 'shards', when: 'stop', at: flat ? 0.11 : 0.05, sprite: 'mote', count: fx.p.shards * (10 / 18) * k, life: flat ? [0.18, 0.32] : [0.2, 0.38],
    from: { shape: 'ring', r: R * (flat ? 1.06 : 1) },
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (0.95 + 0.6 * p.u),
    speed: by(0.4, 1.4, big), drag: 3, size: by(0.05, 0.08, big), sizeOver: fall(0.2),
    color: flat ? 'core' : ['core', 'secondary'], glow: 1,
  });

  fx.sound('shield');
  fx.sound('pop', { when: 'stop', volume: 0.7 });
  if (!calm) {
    fx.feel({ shake: 0.05, zoom: 0.015 });
    fx.feel({ when: 'stop', shake: 0.08 });
  }
}

export default defineEffect({
  id: 'shield.bubble',
  title: 'Shield bubble',
  category: 'shield',
  kind: 'rim',
  objects: [],
  use: 'A character is protected for a while: a see-through bubble snaps on around them, holds while the protection lasts and shatters when the game stops it.',
  find: {
    en: ['shield', 'bubble shield', 'force field', 'barrier', 'protection', 'invincible', 'energy shield', 'defense up', 'hex shield'],
    zh: ['护盾', '防护罩', '能量护盾', '无敌', '屏障', '防御提升'],
  },
  events: ['shield.on', 'buff.defense', 'invincible'],
  timing: 'sustained',
  duration: 2,
  release: 0.45,
  attack: 0.22,
  extent: 2,
  // At radius 2.5 the rings' quads reach 2.5 / SPHERE x ROOM units.
  extentMax: 4.1,
  params: {
    radius: { default: 1.1, min: 0.5, max: 2.5, about: 'Radius of the bubble in units; 1.1 fits round one character.' },
    pattern: { default: 1, min: 0, max: 2, about: 'Strength of the hexagon lattice (the second colour) on the bubble; 0 is a plain bubble.' },
    cellSize: { default: 1, min: 0.5, max: 2, about: 'Size of the hexagons: 2 draws fewer, bigger cells, 0.5 more, smaller ones.' },
    rim: { default: 1, min: 0.4, max: 2, about: 'Thickness of the bright rim round the bubble; 2 is twice as thick.' },
    spin: {
      default: 1, min: -3, max: 3,
      about: 'Hexagon cells the pattern turns by every 2 s; 0 holds it still, negative turns it the other way. Rounded to a whole number.',
    },
    sweep: { default: 1, min: 0, max: 3, about: 'Times a band of light crosses the bubble every 2 s; 0 is none. Rounded to a whole number.' },
    sparks: { default: 12, min: 0, max: 30, about: 'Sparks thrown off the rim as the bubble snaps on; 0 for none.' },
    twinkles: { default: 5, min: 0, max: 10, about: 'Twinkles riding round the rim each second while it holds; 0 for none.' },
    twinkleSize: { default: 1, min: 0.4, max: 2, about: 'Size of the twinkles on the rim; 0.4 makes them small glints, 2 bold stars.' },
    shards: { default: 18, min: 0, max: 40, about: 'Shards the bubble breaks into when it ends; 0 for none.' },
  },
  variants: {
    toxic: {
      about: 'A sickly green bubble with a dense, fast-turning hexagon mesh, for a poison or acid ward.',
      colors: '#7dff3a', params: { cellSize: 0.6, pattern: 1.5, spin: 2 },
    },
    holy: {
      about: 'A plain golden bubble ringed with bold twinkling stars, for a blessing or divine protection.',
      colors: ['#ffd54a', '#ff9a2b', '#fff6d0'], params: { pattern: 0, twinkles: 8, twinkleSize: 1.3, sweep: 2 },
    },
    mini: {
      about: 'A small bubble round one item or a small creature, with a lighter snap and break.',
      params: { radius: 0.6, sparks: 6, shards: 9 }, volume: 0.7, shake: 0.5,
    },
    fortress: {
      about: 'A wide, thick-walled dome of big still cells that breaks into a storm of shards, for a base or a boss barrier.',
      params: { radius: 2.2, rim: 1.6, pattern: 1.7, cellSize: 1.5, spin: 0, sweep: 2, shards: 36, sparks: 24 }, shake: 2, pitch: 0.8,
    },
    quiet: {
      about: 'A thin, faint-patterned bubble that comes and goes without rings, sparks or shards, for a passive buff that should not draw the eye.',
      params: { pattern: 0.5, rim: 0.6, twinkles: 0 },
      parts: { ring: { off: true }, flash: { off: true }, sparks: { off: true }, shards: { off: true } }, volume: 0.5, shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
