import { clamp01, defineEffect, ease, fade, keys, TAU, type Fx } from '../../core/index.ts';
import { boulder, pondRipple, rockBounce } from '../../shapes/pond-ripple-bounce.ts';

type Params = 'reach' | 'rings' | 'spacing' | 'width' | 'rocks' | 'rockSize' | 'rockDist' | 'bounce' | 'drops';

const DURATION = 2.2;
const RING_LIFE = 1.35;
const BOUNCE_LIFE = 1.1;

/** Standing boulders: a low river stone and a taller crag, both faceted and standing on their base at 0. */
const BOULDERS = [
  {
    top: 0.98,
    spec: {
      kind: 'custom' as const,
      positions: [
        1.02, 0, 0, 0.608, 0.608, 0, 0, 0.97, 0, -0.566, 0.566, 0, -1.05, 0, 0,
        -0.636, -0.636, 0, 0, -0.94, 0, 0.58, -0.58, 0, 0.8, -0.03, 0.52,
        0.527, 0.437, 0.48, 0.06, 0.75, 0.56, -0.378, 0.408, 0.5, -0.76, -0.03, 0.58,
        -0.435, -0.525, 0.52, 0.06, -0.79, 0.55, 0.513, -0.483, 0.49, 0.02, 0.01, 0.98,
      ],
      indices: [
        0, 1, 9, 0, 9, 8, 1, 2, 10, 1, 10, 9, 2, 3, 11, 2, 11, 10, 3, 4, 12, 3, 12, 11,
        4, 5, 13, 4, 13, 12, 5, 6, 14, 5, 14, 13, 6, 7, 15, 6, 15, 14, 7, 0, 8, 7, 8, 15,
        8, 9, 16, 9, 10, 16, 10, 11, 16, 11, 12, 16, 12, 13, 16, 13, 14, 16, 14, 15, 16, 15, 8, 16,
      ],
    },
  },
  {
    top: 1.42,
    spec: {
      kind: 'custom' as const,
      positions: [
        0.8, 0, 0, 0.424, 0.532, 0, -0.174, 0.76, 0, -0.577, 0.278, 0, -0.649, -0.312, 0,
        -0.182, -0.799, 0, 0.412, -0.516, 0, 0.7, -0.04, 0.62, 0.377, 0.382, 0.56,
        -0.098, 0.564, 0.68, -0.41, 0.177, 0.58, -0.483, -0.292, 0.66, -0.111, -0.703, 0.7,
        0.364, -0.447, 0.6, 0.43, -0.02, 1, 0.222, 0.246, 0.94, -0.079, 0.37, 1.04,
        -0.26, 0.11, 0.96, -0.332, -0.185, 1.02, -0.088, -0.449, 1.06, 0.222, -0.286, 0.98,
        -0.02, 0.03, 1.42,
      ],
      indices: [
        0, 1, 8, 0, 8, 7, 1, 2, 9, 1, 9, 8, 2, 3, 10, 2, 10, 9, 3, 4, 11, 3, 11, 10,
        4, 5, 12, 4, 12, 11, 5, 6, 13, 5, 13, 12, 6, 0, 7, 6, 7, 13, 7, 8, 15, 7, 15, 14,
        8, 9, 16, 8, 16, 15, 9, 10, 17, 9, 17, 16, 10, 11, 18, 10, 18, 17, 11, 12, 19,
        11, 19, 18, 12, 13, 20, 12, 20, 19, 13, 7, 14, 13, 14, 20, 14, 15, 21, 15, 16, 21,
        16, 17, 21, 17, 18, 21, 18, 19, 21, 19, 20, 21, 20, 14, 21,
      ],
    },
  },
] as const;

interface Rock {
  x: number;
  y: number;
  ang: number;
  size: number;
  profile: number;
  turn: number;
  lean: number;
  hitAt: number;
}

function pond(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const reach = p.reach * k;
  const width = p.width * k;
  const bounceReach = p.bounce * k;
  const rockSize = p.rockSize * k;
  const rockDist = p.rockDist * k;
  const R0 = 0.11 * k;
  const phase = fx.rand.range(0, TAU);
  const ringCount = Math.max(1, Math.round(p.rings) - (calm ? 1 : 0));
  const rockCount = Math.max(1, Math.round(p.rocks));
  const spacing = p.spacing;
  const S = reach * 1.16 + 0.14 * k;

  // Rocks stand in the pond around the drop point. The first outgoing crest reaches each rock
  // when its ease.out radius crosses the rock's near waterline.
  const rocks: Rock[] = [];
  for (let i = 0; i < rockCount; i += 1) {
    const ang = phase + (TAU * i) / rockCount + fx.rand.range(-0.26, 0.26);
    const dist = rockDist * fx.rand.range(0.85, 1.13);
    const size = rockSize * fx.rand.range(0.8, 1.16);
    const profile = i % 2;
    const waterline = profile === 0 ? 0.98 : 0.74;
    const contact = Math.max(R0 * 0.6, dist - size * waterline);
    const f = clamp01((contact - R0) / Math.max(0.001, reach - R0));
    const hitAt = (1 - Math.sqrt(1 - f)) * RING_LIFE;
    rocks.push({
      x: Math.cos(ang) * dist, y: Math.sin(ang) * dist, ang, size, profile,
      turn: fx.rand.range(0, TAU),
      lean: fx.rand.range(-0.08, 0.08) * (calm ? 0.4 : 1),
      hitAt,
    });
  }

  // Outgoing crests on the pond surface.
  const ringEnv = keys([0, 0], [0.03, 1], [0.62, 1], [1, 0]);
  for (let i = 0; i < ringCount; i += 1) {
    const amp = 0.96 / (1 + 0.26 * i);
    const at = i * spacing;
    const wobble = (0.26 * width) / S;
    fx.shape(pondRipple, {
      name: 'ripples', space: 'ground', at, dur: RING_LIFE, pos: [0, 0], size: S,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: (u: number) => ringEnv(u) * amp, glow: 0.24,
      p: {
        radius: (u: number) => (R0 + (reach - R0) * ease.out(u)) / S,
        width: (u: number) => (width * (1.08 - 0.45 * u) * (1 - 0.12 * i)) / S,
        wobble,
        phase: phase + i * 1.7,
        soft: 1,
      },
    });
  }

  // Reflected waves: each rock scatters the crest back toward the drop point as a curved arc.
  const bounceEnv = keys([0, 0], [0.05, 1], [0.55, 1], [1, 0]);
  for (let j = 0; j < rocks.length; j += 1) {
    const rock = rocks[j]!;
    const Q = bounceReach * 1.14 + 0.16 * k;
    const bwidth = width * 0.9;
    const dur = Math.max(0.4, Math.min(BOUNCE_LIFE, DURATION - rock.hitAt - 0.12));
    fx.shape(rockBounce, {
      name: 'bounces', space: 'ground', at: rock.hitAt, dur, pos: [rock.x, rock.y], size: Q,
      color: 'accent', color2: 'primary', color3: 'core',
      alpha: bounceEnv, glow: 0.3,
      p: {
        radius: (u: number) => (bounceReach * (0.14 + 0.86 * ease.out(u))) / Q,
        width: (u: number) => (bwidth * (1.04 - 0.42 * u)) / Q,
        arc: (u: number) => 0.62 + 0.32 * ease.out(u),
        dir: rock.ang + Math.PI,
        phase: phase + j * 1.3,
        wobble: (0.26 * bwidth) / Q,
        soft: 1,
      },
    });
  }

  // The rocks themselves: solid lathe boulders standing in the water.
  for (let j = 0; j < rocks.length; j += 1) {
    const rock = rocks[j]!;
    const shape = BOULDERS[rock.profile]!;
    const rockH = (rock.size * shape.top) / 1.66;
    const rockW = rock.size * 1.3;
    fx.mesh({
      name: 'rocks', geometry: shape.spec, count: 1, variation: 0, size: rock.size,
      pos: [rock.x, rock.y, -0.05 * rock.size], rot: rock.turn, tilt: rock.lean,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.4, emissive: 0.04,
      fallback: {
        shape: boulder,
        spec: {
          space: 'ground', pos: [rock.x, rock.y + 0.8 * rockH], size: [rockW, rockH],
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
          p: { lean: rock.lean * 1.4, seed: rock.turn },
        },
      },
    });
  }

  // Droplets thrown up by the drop, spread through the air with real gravity.
  fx.sprites({
    name: 'drops', sprite: 'drop', at: 0.015, count: Math.max(1, Math.round(p.drops * fx.intensity)),
    from: { shape: 'ring', r: 0.09 * k, at: [0, 0.03] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.04 * k, 0], r: 0.09 * k } },
    life: [0.32, 0.58], dir: Math.PI / 2, spread: 1.12,
    speed: [(calm ? 0.85 : 1.75) * k, (calm ? 1.45 : 2.95) * k],
    gravity: 7.4, drag: 0.5,
    size: [0.05 * k, 0.092 * k], aspect: [1.15, 1.75], rot: 'velocity',
    sizeOver: keys([0, 0.5], [0.2, 1], [0.7, 0.78], [1, 0]),
    color: ['core', 'primary', 'accent'], alphaOver: fade(0.06, 0.5), glow: 0.5,
  });

  fx.sound('splash', { at: 0.02, volume: 0.44, pitch: 0.95 });
  for (let j = 0; j < rocks.length; j += 1) {
    const rock = rocks[j]!;
    fx.sound('drip', { at: rock.hitAt, volume: 0.17, pitch: 0.86 + 0.06 * rock.profile + 0.05 * j });
  }
}

export default defineEffect({
  id: 'water.pond-ripple-bounce',
  title: 'Pond ripples bouncing off rocks',
  category: 'water',
  use: 'Place at the drop point on a pond when a stone or raindrop sends ripples that bounce back off rocks standing in the water.',
  find: {
    en: ['pond ripples bouncing off rocks', 'ripples reflecting off stones in water', 'water rings rebound off rocks', 'drop in rocky pond', 'ripples bounce back from boulders'],
    zh: ['池塘涟漪碰石头反弹', '水波遇石头折返', '石子落水涟漪反弹', '池塘石头水波'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  extentMax: 3.55,
  kind: 'rings',
  objects: ['rocks'],
  elemental: true,
  params: {
    reach: { default: 2.35, min: 1.6, max: 3.0, about: 'Radius the outer ripple travels across the pond.' },
    rings: { default: 3, min: 2, max: 4, about: 'Number of ripple crests leaving the drop point.' },
    spacing: { default: 0.2, min: 0.13, max: 0.28, about: 'Seconds between successive crests.' },
    width: { default: 0.15, min: 0.1, max: 0.21, about: 'Thickness of each ripple crest in units.' },
    rocks: { default: 3, min: 2, max: 4, about: 'Number of rocks standing in the pond.' },
    rockSize: { default: 0.5, min: 0.32, max: 0.68, about: 'Height of each rock above the waterline.' },
    rockDist: { default: 1.35, min: 0.95, max: 1.75, about: 'Distance of the rocks from the drop point in units.' },
    bounce: { default: 0.9, min: 0.5, max: 1.25, about: 'Reach of the wave reflected off each rock.' },
    drops: { default: 14, min: 6, max: 24, about: 'Number of droplets thrown up by the drop.' },
  },
  variants: {
    pebble: {
      about: 'A tight quick set of rings bouncing between two small rocks.',
      speed: 1.25,
      params: { reach: 1.8, rocks: 2, rockSize: 0.36, rockDist: 1.05, rings: 4, spacing: 0.14, bounce: 0.65, drops: 8 },
    },
    boulder: {
      about: 'Three broad boulders crowd the pond and throw wide slow reflections.',
      speed: 0.85,
      params: { rockSize: 0.68, rockDist: 1.12, bounce: 1.22, width: 0.21, reach: 2.55, spacing: 0.26 },
    },
    moonlit: {
      about: 'Pale silver rings reflect off four small far rocks under moonlight.',
      speed: 0.72,
      colors: ['#4cb8ef', '#166897', '#d7ffff'],
      params: { rocks: 4, rockSize: 0.34, rockDist: 1.68, reach: 2.9, spacing: 0.28, rings: 2, bounce: 1.1, drops: 10 },
    },
    still: {
      about: 'Still water with no splash, only fine rings bouncing off three stones.',
      speed: 0.78,
      parts: { drops: { off: true } },
      params: { drops: 6, width: 0.1, rings: 2, bounce: 0.65, rockSize: 0.42, spacing: 0.24 },
    },
  },
  build: (fx) => pond(fx, false),
  reduced: (fx) => pond(fx, true),
});
