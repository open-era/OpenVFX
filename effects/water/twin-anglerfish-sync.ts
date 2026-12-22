import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { anglerBody, anglerFins, twinHalo, twinLure } from '../../shapes/water-twin-anglerfish-sync.ts';

type Params =
  | 'spacing'
  | 'fishSize'
  | 'bulbSize'
  | 'haloRadius'
  | 'pulseRate'
  | 'bobDepth'
  | 'bubbles';

// Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
// Sub-cycles of 1, 2 or 3 pulses per period divide 2 s into exact whole frame counts in both themes.
const PERIOD = 2;
const RELEASE = 0.6;
const ATTACK = 0.2;
// Extra quad room around the expanding pulse rings so their bloom never clips into the quad edge.
const ROOM = 1.18;
// Height of the fish pair above the sea floor, in effect units.
const BASE_Y = 0.9;

interface Fish {
  x: number;
  z: number;
  flip: number;
}

/** Cubic Bezier point at t in 0..1. */
function bezier(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const m = 1 - t;
  const m2 = m * m;
  const t2 = t * t;
  return [
    m2 * m * p0[0] + 3 * m2 * t * p1[0] + 3 * m * t2 * p2[0] + t2 * t * p3[0],
    m2 * m * p0[1] + 3 * m2 * t * p1[1] + 3 * m * t2 * p2[1] + t2 * t * p3[1],
  ];
}

/** Smooth closing scale over the release (0 at stop, 1 at end): brief final swell, then gone cleanly by e = 0.78. */
function closeScale(e: number): number {
  if (e < 0.1) return 1 + 0.05 * ease.out(e / 0.1);
  return 1.05 * (1 - ease.in(Math.min(1, (e - 0.1) / 0.68)));
}

/** Smooth closing width for flat-theme solid rings and the stalk ribbons: reaches 0 cleanly by e = 0.74. */
function closeThin(e: number): number {
  return 1 - ease.in(Math.min(1, e / 0.74));
}

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const spacing = fx.p.spacing;
  const fishSize = fx.p.fishSize;
  const bulbR = fx.p.bulbSize;
  const haloR = fx.p.haloRadius;
  const pulses = calm ? 1 : Math.round(fx.p.pulseRate);
  const bob = calm ? 0 : fx.p.bobDepth;
  const bubbleRate = fx.p.bubbles;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onLight = fx.look.backdrop === 'light';

  // Seeded variation: a shared pulse phase, plus tiny body and spacing differences per play.
  const phase = fx.rand.next();
  const jitSize = 1 + (fx.rand.next() - 0.5) * 0.10;
  const jitSpace = 1 + (fx.rand.next() - 0.5) * 0.08;

  // Both fish share one clock: same breath, same pulse wave, same bob and fin sway.
  const sync = (u: number): number => u * pulses + phase;
  const breathAt = (u: number): number => 0.5 - 0.5 * Math.cos(TAU * sync(u));
  const pulsePhase = (u: number): number => {
    const x = sync(u);
    return x - Math.floor(x);
  };
  const bobAt = (u: number): number => bob * Math.sin(TAU * u);

  // Fish descriptors: left fish nearer the viewer and facing right, right fish further back facing left.
  const half = spacing * jitSpace * k;
  const zSpan = 0.44 * (spacing / 0.95) * jitSpace;
  const fish: readonly [Fish, Fish] = [
    { x: -half, z: zSpan, flip: 1 },
    { x: half, z: -zSpan * 0.55, flip: -1 },
  ];

  const sizeK = fishSize * jitSize * k;
  const haloScale = haloR * k;
  const bulbScale = bulbR * k;
  const bulbQuad = bulbScale / 0.68;
  const haloQuad = haloScale / 0.88;
  const arcW = (quad: number): number => Math.max(0.10 * chunk, pix ? 0.11 / Math.max(quad, 0.05) : 0);

  const fishY = (u: number): number => BASE_Y + bobAt(u);
  const swellAt = (u: number): number => 1 + 0.07 * breathAt(u);
  const fishPos = (f: Fish, u: number): Vec3 => [f.x, fishY(u), f.z];

  // The lure stalk is a 3D curve: it leaves the brow, arcs up and forward, and lifts toward the viewer.
  const stalkPath = (f: Fish, s: number, u: number): Vec3 => {
    const b = breathAt(u);
    const sc = sizeK * swellAt(u);
    const p0: Vec2 = [0.11, 0.30];
    const p1: Vec2 = [-0.10, 0.72 + 0.02 * b];
    const p2: Vec2 = [0.28, 0.99 + 0.03 * b];
    const p3: Vec2 = [0.56, 0.86];
    const [lx, ly] = bezier(p0, p1, p2, p3, s);
    const zl = 0.42 * s + 0.06 * Math.sin(Math.PI * s);
    return [f.x + f.flip * lx * sc, fishY(u) + ly * sc, f.z + zl * sc];
  };

  // The glowing bulb hangs just under the stalk tip.
  const bulbPos = (f: Fish, u: number): Vec3 => {
    const sc = sizeK * swellAt(u);
    return [f.x + f.flip * 0.58 * sc, fishY(u) + (0.76 - 0.015 * breathAt(u)) * sc, f.z + 0.42 * sc];
  };

  const flatCloseScale = { size: (e: number) => (closeScale(e) < 0.28 ? 0 : closeScale(e)) };
  const flatCloseHalo = {
    size: (e: number) => (closeScale(e) < 0.28 ? 0 : closeScale(e)),
    p: { width: (e: number) => (closeThin(e) < 0.32 ? 0 : closeThin(e)) },
  };

  // ---- 1. Pools of lure light on the sea floor under each fish (ground contact marks) ----
  const poolQuad = haloScale * 0.95;
  const poolRingW = (0.075 * chunk) / Math.max(poolQuad * 1.04, 0.05);
  for (const f of fish) {
    if (flat) {
      fx.shape(solidRing, {
        name: 'floorGlow',
        space: 'ground',
        pos: [f.x * 0.88, 0],
        size: poolQuad * 1.04,
        color: 'secondary',
        color2: 'primary',
        glow: 0,
        p: {
          radius: (u) => 0.38 + 0.44 * breathAt(u),
          width: poolRingW,
        },
        close: {
          size: (e) => (closeScale(e) < 0.28 ? 0 : closeScale(e)),
          p: { width: (e) => (closeThin(e) < 0.32 ? 0 : closeThin(e)) },
        },
      });
    } else {
      fx.shape(twinHalo, {
        name: 'floorGlow',
        space: 'ground',
        pos: [f.x * 0.88, 0],
        size: (u) => poolQuad * (0.90 + 0.12 * breathAt(u)),
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        glow: soft ? 0.5 : 0,
        alpha: 0.58,
        p: {
          radius: 0.88,
          pulses,
          warmth: 0.45,
          solid: 0,
          width: 0,
          phase,
        },
        close: { size: closeScale, alpha: keys([0, 1], [0.72, 0]) },
      });
    }
  }

  // ---- 2. Breathing halos around each lure bulb, pulsing in sync ----
  for (const f of fish) {
    fx.shape(twinHalo, {
      name: 'halos',
      pos: (u) => bulbPos(f, u),
      size: (u) => haloQuad * (0.92 + 0.10 * breathAt(u)),
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: soft ? 0.9 : 0,
      alpha: flat ? 1 : 0.92,
      p: {
        radius: 0.88,
        pulses,
        warmth: 0.45,
        solid: flat ? 1 : 0,
        width: arcW(haloQuad),
        phase,
      },
      close: flat ? flatCloseHalo : { size: closeScale, alpha: keys([0, 1], [0.76, 0]) },
    });
  }

  // ---- 3. Trailing fins on a depth layer behind each fish body ----
  for (const f of fish) {
    fx.shape(anglerFins, {
      name: 'fins',
      pos: (u) => [f.x, fishY(u), f.z - 0.08 * sizeK * swellAt(u)],
      size: (u) => sizeK * swellAt(u),
      facing: 'upright',
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { flip: f.flip, sway: (u) => Math.sin(TAU * sync(u)) },
      close: flat ? flatCloseScale : { size: closeScale },
    });
  }

  // ---- 4. Two anglerfish bodies, side by side, jaws gaping on the shared pulse ----
  for (const f of fish) {
    fx.shape(anglerBody, {
      name: 'anglers',
      pos: (u) => fishPos(f, u),
      size: (u) => sizeK * swellAt(u),
      facing: 'upright',
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.06 : 0,
      p: { flip: f.flip, gap: (u) => 0.85 * breathAt(u), breath: breathAt },
      close: flat ? flatCloseScale : { size: closeScale },
    });
  }

  // ---- 5. Slender arched lure stalks in space ----
  const stalkW = 0.14 * sizeK;
  for (const f of fish) {
    fx.ribbon({
      name: 'stalks',
      path: (s, u) => stalkPath(f, s, u),
      width: (u) => stalkW * (1 + 0.10 * breathAt(u)),
      taper: (s) => 0.55 + 0.42 * s,
      color: ['secondary', 'primary', 'accent'],
      alpha: 1,
      glow: soft ? 0.35 : 0,
      segments: 20,
      close: flat
        ? {
            size: (e) => (closeThin(e) < 0.3 ? 0 : closeThin(e)),
            alpha: (e) => (closeThin(e) < 0.3 ? 0 : 1),
          }
        : { size: closeThin, alpha: keys([0, 1], [0.75, 0]) },
    });
  }

  // ---- 6. Round pale glowing lure bulbs hanging under the stalk tips ----
  const innerRole: Role = onLight && !fx.recoloured('lures') ? 'accent' : 'core';
  for (const f of fish) {
    fx.shape(twinLure, {
      name: 'lures',
      pos: (u) => bulbPos(f, u),
      size: (u) => bulbQuad * (0.94 + 0.10 * breathAt(u)),
      color: 'primary',
      color2: innerRole,
      color3: 'accent',
      glow: soft ? 0.9 : 0.1,
      alpha: 1,
      p: { breath: breathAt, warmth: 0.45, solid: flat ? 1 : 0, phase },
      close: flat ? { size: (e: number) => (closeScale(e) < 0.24 ? 0 : closeScale(e)) } : { size: closeScale },
    });
  }

  // ---- 7. Synchronized pulse rings expanding outward from both bulbs at the same beat ----
  const pulseAlphaSoft = keys([0, 0], [0.15, 0.66], [0.88, 0]);
  const ringSoftQuad = haloScale * ROOM;
  const rStartSoft = Math.min(0.42, (bulbR * 0.95 * k) / ringSoftQuad);
  const flatRingQuad = haloScale * 1.02;
  const rStartFlat = Math.min(0.45, (bulbR * 0.95 * k) / flatRingQuad);
  const pulseWidthFlat = (pu: number): number => {
    if (pu < 0.08 || pu > 0.8) return 0;
    const t = (pu - 0.08) / 0.72;
    return ((0.105 - 0.05 * ease.in(t)) * chunk) / Math.max(flatRingQuad, 0.05);
  };
  for (const f of fish) {
    if (flat) {
      fx.shape(solidRing, {
        name: 'pulses',
        pos: (u) => bulbPos(f, u),
        size: flatRingQuad,
        color: 'accent',
        color2: 'secondary',
        glow: 0,
        p: {
          radius: (u) => rStartFlat + (0.90 - rStartFlat) * ease.outCubic(pulsePhase(u)),
          width: (u) => pulseWidthFlat(pulsePhase(u)),
        },
        close: {
          size: (e) => (closeScale(e) < 0.28 ? 0 : closeScale(e)),
          p: { width: (e) => (closeThin(e) < 0.35 ? 0 : closeThin(e)) },
        },
      });
    } else {
      fx.shape(ring, {
        name: 'pulses',
        pos: (u) => bulbPos(f, u),
        size: ringSoftQuad,
        color: 'accent',
        color2: 'secondary',
        glow: 0.85,
        alpha: (u) => pulseAlphaSoft(pulsePhase(u)),
        p: {
          radius: (u) => rStartSoft + (0.90 / ROOM - rStartSoft) * ease.outCubic(pulsePhase(u)),
          width: (u) => (0.13 - 0.09 * ease.out(pulsePhase(u))) / ROOM,
          bloom: 0.75,
        },
        close: { size: closeScale, alpha: keys([0, 1], [0.72, 0]) },
      });
    }
  }

  // ---- 8. Bubbles rising around the pair in three dimensions, on the shared beat ----
  if (bubbleRate > 0) {
    const bubbleW = 2 * half + 1.0 * k;
    const bubblePaint: readonly Role[] = onLight
      ? ['accent', 'primary', 'secondary']
      : ['core', 'accent', 'primary'];
    const bubbleSizeOver = pix
      ? keys([0, 0.35], [0.16, 1], [0.72, 0.85], [1, 0])
      : keys([0, 0.2], [0.16, 1], [0.75, 0.78], [1, 0.15]);
    fx.field({
      name: 'bubbles',
      sprite: 'mote',
      rate: bubbleRate * fx.intensity,
      life: [0.5, 1],
      from: { shape: 'box', w: bubbleW, h: 0.7 * k, at: [0, 0.95 * k] },
      from3d: { shape: 'box', w: bubbleW, h: 0.7 * k, d: 1.4, at: [0, 0.95 * k, 0] },
      dir: Math.PI / 2,
      spread: 0.32,
      speed: [0.25 * k, 0.65 * k],
      gravity: -0.85,
      drag: 0.4,
      size: [0.03 * k, 0.07 * k],
      sizeOver: bubbleSizeOver,
      alphaOver: pix ? undefined : fade(0.12, 0.32),
      color: bubblePaint,
      glow: soft ? 0.9 : 0.15,
      close: { size: keys([0, 1], [0.32, 0]) },
    });
  }

  // Deep-water ambient and a closing bubble pop.
  fx.sound('water', { loop: true, volume: 0.34, pitch: 0.8 });
  fx.sound('bubble', { when: 'stop', volume: 0.34, pitch: 0.86 });
}

export default defineEffect({
  id: 'water.twin-anglerfish-sync',
  title: 'Twin Anglerfish Sync',
  category: 'water',
  kind: 'glow',
  objects: ['anglers', 'fins', 'stalks', 'lures'],
  use: 'Place it in deep water between two anglerfish that float side by side and pulse their glowing lures together, and stop it when they swim apart.',
  find: {
    en: [
      'two anglerfish pulsing in sync', 'twin anglerfish', 'paired anglerfish lures', 'synchronized anglerfish glow',
      'deep sea pair pulse', 'two glowing lures together',
    ],
    zh: ['两条鮟鱇鱼同步脉动', '成对鮟鱇鱼', '双鮟鱇鱼发光', '同步深海诱饵', '双鮟鱇鱼脉冲'],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.8,
  extentMax: 2.25,
  center: [0, 1.0],
  elemental: true,
  params: {
    spacing: {
      default: 0.95, min: 0.72, max: 1.25,
      about: 'Half the distance between the two anglerfish, in units.',
    },
    fishSize: {
      default: 0.68, min: 0.52, max: 0.88,
      about: 'Half-height of each anglerfish body, in units.',
    },
    bulbSize: {
      default: 0.19, min: 0.13, max: 0.28,
      about: 'Radius of each glowing lure bulb hanging under its stalk, in units.',
    },
    haloRadius: {
      default: 0.42, min: 0.28, max: 0.62,
      about: 'Reach of the breathing halo and pulse rings around each lure, in units.',
    },
    pulseRate: {
      default: 2, min: 1, max: 3,
      about: 'Synchronized pulses per 2 s loop; rounded to a whole number so the loop stays seamless.',
    },
    bobDepth: {
      default: 0.1, min: 0.03, max: 0.18,
      about: 'How far the pair bobs up and down together, in units.',
    },
    bubbles: {
      default: 14, min: 0, max: 36,
      about: 'Bubbles rising around the pair per second; 0 for none.',
    },
  },
  variants: {
    abyssal: {
      about: 'A cold deep-sea pair: wide teal halos breathing slowly once per loop with many rising bubbles.',
      colors: ['#5cf2e8', '#0e6a85', '#9bffd4'],
      params: { spacing: 1.12, fishSize: 0.74, haloRadius: 0.54, pulseRate: 1, bobDepth: 0.14, bubbles: 22 },
    },
    emberPair: {
      about: 'A warm amber pair with hot bright bulbs, brisk triple pulses and lively bubbles.',
      colors: ['#ffb84d', '#99330a', '#ffe678'],
      params: { fishSize: 0.64, bulbSize: 0.26, haloRadius: 0.38, pulseRate: 3, bubbles: 26 },
    },
    tiny: {
      about: 'A small compact pair with petite bulbs, a short bob and sparse bubbles for a tight shaft of water.',
      params: { spacing: 0.76, fishSize: 0.52, bulbSize: 0.14, haloRadius: 0.3, bobDepth: 0.05, bubbles: 8 },
    },
    lightsOnly: {
      about: 'Only the two synchronized lure halos, pulse rings and bubbles, for a scene that draws its own anglerfish.',
      parts: { anglers: { off: true }, fins: { off: true }, stalks: { off: true }, lures: { off: true } },
      params: { pulseRate: 3, haloRadius: 0.48, bubbles: 18 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
