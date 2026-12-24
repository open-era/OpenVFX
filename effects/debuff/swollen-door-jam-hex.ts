import { defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { hexJamRing, hingeBulge } from '../../shapes/debuff-swollen-door-jam-hex.ts';

type Params =
  | 'knuckleSwell'
  | 'rustTint'
  | 'swellRate'
  | 'hingeSize'
  | 'hexRingRadius'
  | 'strainBow'
  | 'flakes'
  | 'steam';

/** Two seconds: exact whole frames at 12 fps (pixel, 24 frames) and 15 fps (toon, 30 frames). */
const PERIOD = 2;
/** Seconds the brass knuckle takes to swell into its jammed plum bulge before holding. */
const OPEN = 0.42;
/** Seconds the jam hex takes to deflate and pop free after stop(). */
const RELEASE = 0.55;

/** Clean release shrink curve: brief pressure puff then deflating sharply to zero well before RELEASE ends. */
function closeShut(flat: boolean): (e: number) => number {
  return (e: number) => {
    if (e < 0.12) return 1 + 0.08 * ease.out(e / 0.12);
    const t = Math.min(1, (e - 0.12) / 0.54);
    const v = 1.08 * (1 - t) * (1 - t);
    return flat && v < 0.24 ? 0 : v;
  };
}

/** Build one taut curving creak-strain ribbon arching cleanly above or below the swollen knuckle & strap. */
function makeStrainPath(
  side: 1 | -1,
  H: number,
  swell: number,
  bow: number,
  cycles: number,
  phase: number,
  calm: boolean,
): (s: number, u: number) => [number, number] {
  const lobes = 2 + cycles;
  return (s: number, u: number) => {
    const tCyc = u * cycles + phase;
    const pulse = calm ? 0.25 : 0.5 + 0.5 * Math.sin(TAU * tCyc);
    const xNorm = -0.68 + 1.38 * s;
    const arch = Math.sin(Math.PI * s);
    const jitter = calm ? 0 : Math.sin(TAU * tCyc * 2 + s * lobes * Math.PI) * 0.028 * bow;
    const yOut = side * (0.24 + 0.12 * swell + (0.12 + 0.18 * bow + 0.06 * pulse) * arch + jitter);
    return [xNorm * H, yOut * H];
  };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const swell = fx.p.knuckleSwell;
  const rust = fx.p.rustTint;
  const swellRate = fx.p.swellRate;
  const H = fx.p.hingeSize;
  const ringR = fx.p.hexRingRadius;
  const bow = fx.p.strainBow;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const hot: Role = fx.look.backdrop === 'light' ? 'accent' : 'core';

  const cycles = Math.max(1, Math.round(swellRate * 2));
  const phase = fx.rand.next();
  const shut = closeShut(flat);
  const calmFlag = calm ? 0 : 1;

  const introPhase = (u: number): number => phase + (u - 1) * cycles * (OPEN / PERIOD);
  const introAlpha = (u: number): number => (u < 1 ? 1 : 0);
  const swellProg = (u: number): number =>
    ease.outCubic(Math.min(1, u * (0.62 + 0.58 * swellRate)));

  // ---- 1. Apprentice jam-hex notched rune ring pulsing behind the hinge (name: 'hexRing')
  const ringQuad = ringR / 0.76;
  const ringWidth = pix ? 0.052 : 0.042;
  fx.shape(hexJamRing, {
    name: 'hexRing',
    loop: false,
    dur: OPEN,
    size: (u: number) => ringQuad * (0.45 + 0.55 * ease.outBack(u)),
    color: 'accent',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.85 : 0.08,
    alpha: introAlpha,
    p: { radius: 0.76, width: ringWidth, cycles: 0, calm: calmFlag, phase: introPhase },
  });
  fx.shape(hexJamRing, {
    name: 'hexRing',
    at: OPEN,
    size: ringQuad,
    color: 'accent',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.85 : 0.08,
    p: { radius: 0.76, width: ringWidth, cycles, calm: calmFlag, phase },
    close: { size: shut },
  });

  // ---- 2. Brass cottage strap-hinge with plum-like swollen knuckle & creeping rust (name: 'hinge')
  fx.shape(hingeBulge, {
    name: 'hinge',
    loop: false,
    dur: OPEN,
    size: (u: number) => H * (0.68 + 0.32 * ease.outCubic(u)),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.34 : 0.06,
    alpha: introAlpha,
    p: {
      swell: (u: number) => swell * (0.24 + 0.76 * swellProg(u)),
      rust: (u: number) => rust * (0.18 + 0.82 * swellProg(u)),
      cycles: 0,
      calm: calmFlag,
      phase: introPhase,
    },
  });
  fx.shape(hingeBulge, {
    name: 'hinge',
    at: OPEN,
    size: H,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.34 : 0.06,
    p: {
      swell,
      rust,
      cycles,
      calm: calmFlag,
      phase,
    },
    close: { size: shut },
  });

  // ---- 3. Twin bowing pressure/screech arcs straining off the swollen knuckle (name: 'strainArcs')
  const ribbonClose = { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.42, 0]) };
  const arcW = (0.036 + 0.024 * bow) * (0.82 + 0.18 * swell);
  const arcTaper = (s: number): number => Math.pow(Math.sin(Math.PI * s), 0.65);
  fx.ribbon({
    name: 'strainArcs',
    at: OPEN * 0.55,
    width: arcW,
    taper: arcTaper,
    segments: 40,
    color: ['accent', hot, 'primary'],
    glow: soft ? 0.92 : 0.14,
    alpha: flat ? 0.95 : 0.88,
    path: makeStrainPath(1, H, swell, bow, cycles, phase, calm),
    close: ribbonClose,
  });
  if (!calm) {
    fx.ribbon({
      name: 'strainArcs',
      at: OPEN * 0.55,
      width: arcW * 0.9,
      taper: arcTaper,
      segments: 40,
      color: ['primary', 'accent', hot],
      glow: soft ? 0.88 : 0.12,
      alpha: flat ? 0.92 : 0.82,
      path: makeStrainPath(-1, H, swell, bow, cycles, phase, false),
      close: ribbonClose,
    });
  }

  // ---- 4. Curled paint flakes, wood splinters & rust chips dropping downward (name: 'flakes')
  const flakeRate = fx.p.flakes * k;
  const partClose = { size: keys([0, 1], [0.35, 0]) };
  const partSizeOver = pix ? keys([0, 1], [0.74, 1], [1, 0]) : fall(0.26);
  const partAlphaOver = flat ? 1 : fall(0.3);

  if (flakeRate > 0) {
    fx.sprites({
      name: 'flakes',
      loop: false,
      at: 0.12,
      sprite: 'shard',
      count: Math.max(3, Math.round(flakeRate * 0.34)),
      from: { shape: 'box', w: H * 0.95, h: H * 0.55 },
      dir: Math.PI * 0.5,
      spread: Math.PI * 1.25,
      speed: calm ? [0.5, 1.0] : [0.95, 2.1],
      gravity: 12.6,
      drag: 0.75,
      life: [0.26, 0.48],
      size: [0.095, 0.16],
      spin: calm ? [-2, 2] : [-9, 9],
      sizeOver: partSizeOver,
      alphaOver: partAlphaOver,
      color: ['secondary', 'primary'],
      glow: soft ? 0.25 : 0.04,
    });
    fx.sprites({
      name: 'flakes',
      at: OPEN * 0.65,
      sprite: 'shard',
      rate: calm ? flakeRate * 0.45 : flakeRate,
      from: { shape: 'box', w: H * 1.05, h: H * 0.6 },
      dir: Math.PI * 0.5,
      spread: Math.PI * 1.25,
      speed: calm ? [0.45, 0.95] : [0.85, 2.0],
      gravity: 12.6,
      drag: 0.75,
      life: [0.28, 0.5],
      size: [0.095, 0.16],
      spin: calm ? [-2, 2] : [-9, 9],
      sizeOver: partSizeOver,
      alphaOver: partAlphaOver,
      color: ['secondary', 'primary'],
      glow: soft ? 0.25 : 0.04,
      close: partClose,
    });
  }

  // ---- 5. Damp steam wisps & hex fizzle puffs curling up from the swollen knuckle (name: 'steam')
  const steamRate = fx.p.steam * k;
  if (steamRate > 0) {
    fx.sprites({
      name: 'steam',
      at: OPEN * 0.45,
      sprite: 'mote',
      rate: calm ? steamRate * 0.5 : steamRate,
      from: { shape: 'disc', r: H * (0.16 + 0.12 * swell), at: [-0.22 * H, H * 0.12] },
      dir: Math.PI / 2,
      spread: Math.PI * 0.48,
      speed: calm ? [0.3, 0.65] : [0.48, 1.05],
      gravity: -1.65,
      drag: 1.35,
      life: [0.5, 1.0],
      size: [0.08, 0.155],
      sizeOver: pix ? keys([0, 1], [0.7, 1], [1, 0]) : fade(0.16, 0.42),
      alphaOver: flat ? 1 : fade(0.16, 0.38),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.64 : 0.08,
      close: partClose,
    });
  }

  // ---- 6. Apprentice hex fizzle sparks popping off strained bolts & pin finial (name: 'sparks')
  fx.sprites({
    name: 'sparks',
    at: OPEN * 0.5,
    sprite: 'star',
    rate: (calm ? 5 : 10) * k,
    from: { shape: 'ring', r: H * (0.36 + 0.1 * swell) },
    dir: Math.PI / 2,
    spread: Math.PI * 1.4,
    speed: calm ? [0.35, 0.7] : [0.75, 1.65],
    gravity: 6.2,
    drag: 1.6,
    life: [0.24, 0.5],
    size: [0.068, 0.125],
    spin: calm ? [-1, 1] : [-6, 6],
    sizeOver: partSizeOver,
    alphaOver: partAlphaOver,
    color: [hot, 'accent', 'primary'],
    glow: soft ? 1 : 0.18,
    close: partClose,
  });

  // ---- 7. Pulsing hex-strain light (name: 'light')
  fx.light({
    name: 'light',
    at: 0,
    color: 'accent',
    intensity: (u: number) => {
      const pulse = calm ? 0.25 : 0.5 + 0.5 * Math.sin(TAU * (u * cycles + phase));
      return (0.68 + 0.52 * pulse * Math.min(swell, 1.5)) * k;
    },
    radius: Math.max(H, ringR) * 2.2,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // ---- Sound & tactile feel (same sound names in normal and reduced paths)
  fx.sound('heavy', { at: 0, volume: 0.44, pitch: 0.76 });
  fx.sound('sparkle', { loop: true, volume: 0.28, pitch: 0.74 + 0.12 * swellRate });
  fx.sound('pop', { when: 'stop', volume: 0.48, pitch: 0.94 });
  if (!calm) {
    fx.feel({ at: 0.1, shake: 0.1 * Math.min(swell, 1.5) });
  }
}

export default defineEffect({
  id: 'debuff.swollen-door-jam-hex',
  title: 'Swollen Door Jam Hex',
  category: 'debuff',
  kind: 'deform',
  objects: ['hinge'],
  source: 'swollen-door-jam-hex/swollen-hinge-knuckle-bulge',
  use:
    'A brass cottage door hinge bulges outward into a ripe-plum knuckle as rusty patina creeps across the metal, ' +
    'bolts strain and a clumsy jam hex holds.',
  find: {
    en: [
      'swollen door jam hex',
      'swollen hinge',
      'knuckle bulge',
      'jammed door',
      'rust hex',
      'brass hinge',
      'slapstick hex',
      'lock debuff',
      'stuck door',
      'cursed hinge',
    ],
    zh: ['门栓膨胀咒', '合页肿胀', '卡门诅咒', '生锈合页', '封印迟缓', '门轴鼓包'],
  },
  events: ['debuff.slow', 'debuff.curse'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  elemental: true,
  extent: 2.35,
  center: [0, 0.08],
  extentMax: 3.55,
  params: {
    knuckleSwell: {
      default: 1,
      min: 0.3,
      max: 1.85,
      about: 'How plump and oversized the central hinge knuckle bulges outward under the jam hex.',
    },
    rustTint: {
      default: 0.72,
      min: 0.15,
      max: 1,
      about: 'How far the creeping rusty patina spreads across the brass hinge leaves.',
    },
    swellRate: {
      default: 1,
      min: 0.45,
      max: 1.85,
      about: 'How swiftly the knuckle puffs to full bulge and pulses under strain.',
    },
    hingeSize: {
      default: 1.48,
      min: 0.9,
      max: 2.15,
      about: 'Overall size of the strapped cottage hinge and wooden door seam, in units.',
    },
    hexRingRadius: {
      default: 1.15,
      min: 0.65,
      max: 1.7,
      about: 'Radius of the notched jam-hex rune ring turning behind the hinge, in units.',
    },
    strainBow: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Width and outward bow of the curving pressure arcs straining off both sides of the knuckle.',
    },
    flakes: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Curled paint flakes, wood dust and rust chips dropping downward per second; 0 for none.',
    },
    steam: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Damp steam wisps and fizzling hex puffs rising from the swollen knuckle per second; 0 for none.',
    },
  },
  variants: {
    plumBrass: {
      about: 'Classic swollen cottage hinge: warm brass plates, heavy plum-red rust creep and steady damp steam.',
      colors: ['#e0a63b', '#9e3e2f', '#72e3ff'],
      params: { knuckleSwell: 1.35, rustTint: 0.85, steam: 18 },
    },
    verdigrisJam: {
      about: 'Damp cellar bolt lock: broad sea-green oxidized hex ring, swollen bronze knuckle and rapid strain pulses.',
      colors: ['#c4884d', '#3e8c78', '#a6ff4d'],
      params: { knuckleSwell: 1.55, rustTint: 0.95, swellRate: 1.65, hexRingRadius: 1.5, flakes: 24 },
    },
    quietPinch: {
      about: 'Early sticky latch: compact hinge with subtle knuckle bulge, light rust, soft steam and no falling flakes.',
      colors: ['#b89b6a', '#6e5245', '#d4f0ff'],
      params: { hingeSize: 1.05, knuckleSwell: 0.45, rustTint: 0.25, swellRate: 0.55, flakes: 0, steam: 6 },
      parts: { hexRing: { size: 0.78 } },
    },
    apprenticeFizzle: {
      about: 'Overcharged slapstick jam hex: huge plum knuckle, wide straining pressure arcs and heavy shedding paint flakes.',
      params: { hingeSize: 1.85, knuckleSwell: 1.75, strainBow: 1.65, flakes: 32, steam: 24 },
      shake: 1.5,
      parts: { strainArcs: { size: 1.25 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
