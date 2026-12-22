import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { petalBirdCrest, petalFoldBloom } from '../../shapes/nature-petal-bloom-to-bird.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'hingeCount'
  | 'foldSpeed'
  | 'veinDepth'
  | 'bloomSize'
  | 'wingLift'
  | 'curlStrength'
  | 'shedPetals'
  | 'pollenCount';

const DURATION = 1.15;
const PI = Math.PI;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function make(fx: Fx<Params>, calm: boolean): void {
  const hinges = Math.round(fx.p.hingeCount);
  const foldSpeed = fx.p.foldSpeed;
  const vein = fx.p.veinDepth;
  const size = fx.p.bloomSize;
  const lift = fx.p.wingLift;
  const curl = fx.p.curlStrength;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;

  // Clean two-act choreography:
  // Act 1 (0 -> bloomDur): peony petals unfurl on hidden base hinges, crease sharply along their midrib vein,
  //   and curl inward into narrow feather blades before folding away.
  // Act 2 (birdAt -> birdAt + birdDur): the folded feather-fan releases a wide-winged petal swallow that rises
  //   into clear space, glides proudly across the upper frame, and lifts away cleanly before DURATION.
  const speedNorm = clamp((foldSpeed - 0.5) / 1.5, 0, 1);
  const bloomDur = clamp(0.72 - 0.24 * speedNorm, 0.46, 0.74);
  const birdAt = clamp(bloomDur * 0.58, 0.24, 0.44);
  const birdDur = clamp(DURATION - 0.05 - birdAt, 0.56, 0.80);
  const ringAt = clamp(bloomDur * 0.22, 0.08, 0.18);
  const ringDur = clamp(0.36 / Math.sqrt(foldSpeed), 0.24, 0.46);
  const arcAt = clamp(bloomDur * 0.34, 0.14, 0.28);
  const arcDur = clamp(0.46 / Math.pow(foldSpeed, 0.35), 0.36, 0.56);

  // ---- 1. Hinged peony bloom: broad cupped petals tilt on hidden base hinges, sharpen their midrib vein into a
  //         glowing crease, and curl inward into narrow feather blades.
  const bloomVis = (u: number): number => {
    if (u < 0.18) return 0.22 + 0.78 * ease.outBack(u / 0.18);
    if (u < 0.72) return 1;
    const x = (u - 0.72) / 0.28;
    const v = 1 - ease.in(x);
    return flat && v < 0.28 ? 0 : v;
  };
  const foldCurve = (u: number): number => {
    const t = clamp((u - 0.12) / 0.68, 0, 1);
    return calm ? 0.22 + 0.78 * ease.inOut(t) : ease.inOut(t);
  };
  const bloomQuad = size * 0.86;

  fx.shape(petalFoldBloom, {
    name: 'bloom',
    at: 0,
    dur: bloomDur,
    pos: (u) => [0, -0.14 + (calm ? 0.08 : 0.22) * ease.inOut(u)],
    size: bloomQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.30 : 0,
    alpha: flat ? 1 : keys([0, 0.94], [0.74, 1], [1, 0]),
    p: {
      hinges,
      fold: foldCurve,
      vein,
      curl,
      vis: bloomVis,
    },
  });

  fx.light({
    name: 'bloom',
    at: 0,
    dur: Math.min(DURATION - 0.06, bloomDur + 0.20),
    pos: [0, 0.10],
    color: 'accent',
    intensity: keys([0, 0.3], [0.35, 1.4 * (0.7 + 0.3 * vein)], [0.75, 0.65], [1, 0]),
    radius: size * 3.0,
  });

  // ---- 2. Floral snap ring: expands outward cleanly when the central midrib crease locks.
  const ringQuad = size * 0.96;
  if (flat) {
    fx.shape(solidRing, {
      name: 'bloomRing',
      at: ringAt,
      dur: ringDur,
      pos: [0, -0.02],
      size: ringQuad,
      color: 'secondary',
      color2: 'accent',
      glow: 0,
      p: {
        radius: ramp(0.18, 0.88, ease.outCubic),
        width: keys([0, 0.13], [0.22, 0.16], [0.84, 0.04], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'bloomRing',
      at: ringAt,
      dur: ringDur,
      pos: [0, -0.02],
      size: ringQuad,
      color: 'secondary',
      color2: 'accent',
      glow: 0.85,
      alpha: keys([0, 0.92], [0.64, 0.72], [1, 0]),
      p: {
        radius: ramp(0.18, 0.88, ease.outCubic),
        width: keys([0, 0.13], [0.22, 0.16], [0.84, 0.05], [1, 0]),
      },
    });
  }

  // ---- 3. Sweeping bilateral wing-fold ribbons: calligraphic arcs framing the left & right curled rims
  //         as the petals flatten into swept swallow wings.
  const ribbonCount = calm ? 1 : 2;
  for (let side = -1; side <= 1; side += 2) {
    for (let layer = 0; layer < ribbonCount; layer += 1) {
      const inner = layer === 0;
      const arcSpanX = size * (0.68 + 0.04 * (hinges - 5)) * (inner ? 0.88 : 1.06);
      const curlTight = clamp(0.75 + 0.25 * curl, 0.80, 1.24);
      const liftY = 0.24 + lift * (calm ? 0.30 : 0.48);
      const baseW = (inner ? 0.072 : 0.050) * (0.65 + 0.35 * vein) * Math.sqrt(size / 1.35);

      fx.ribbon({
        name: 'creaseArcs',
        at: arcAt + (inner ? 0 : 0.03),
        dur: arcDur,
        segments: 16,
        head: ease.outCubic,
        tail: (u) => ease.in(u) * 0.82,
        path: (s) => {
          // Graceful sweeping parenthesis curve flanking the bloom and opening outward into the wingspan.
          const x = side * arcSpanX * (0.34 + 0.66 * Math.sin(s * PI * 0.76) / curlTight);
          const y = -0.26 + s * liftY + 0.12 * size * Math.sin(s * PI);
          return [x, y];
        },
        width: (u) => {
          const env = u < 0.14 ? u / 0.14 : u > 0.70 ? Math.max(0, 1 - (u - 0.70) / 0.30) : 1;
          return flat && env < 0.24 ? 0 : baseW * env;
        },
        taper: (s) => Math.sin(s * PI),
        color: inner ? ['accent', 'core'] : ['secondary', 'accent'],
        alpha: flat ? 1 : keys([0, 0.92], [0.68, 0.85], [1, 0]),
        glow: inner ? (soft ? 0.92 : 0.20) : soft ? 0.62 : 0,
      });
    }
  }

  // ---- 4. Emerging petal-formed swallow: lifts clear above the folded bloom into wide soaring wings,
  //         holds heroic readability across the upper frame, and glides cleanly out before DURATION.
  const birdQuad = size * 0.88;
  const birdRise = lift * (calm ? 0.28 : 0.50);
  const birdVis = (u: number): number => {
    if (u < 0.20) return 0.22 + 0.78 * ease.outCubic(u / 0.20);
    if (u < 0.78) return 1;
    const x = (u - 0.78) / 0.22;
    const v = 1 - ease.in(x);
    return flat && v < 0.28 ? 0 : v;
  };

  fx.shape(petalBirdCrest, {
    name: 'bird',
    at: birdAt,
    dur: birdDur,
    pos: (u) => [0, 0.02 + birdRise * ease.outCubic(u)],
    size: birdQuad,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.68 : 0,
    alpha: flat ? 1 : keys([0, 0], [0.16, 1], [0.80, 1], [1, 0]),
    p: {
      flap: (u) => (calm ? 0.44 + 0.12 * u : ease.inOut(u)),
      vein,
      spread: clamp(0.75 + 0.45 * ((lift - 0.6) / 1.3), 0.72, 1.45),
      vis: birdVis,
    },
  });

  // ---- 5. Shed peony petals: loose petals fan off the outer rim to left & right and drift downward under real gravity,
  //         keeping the central hinged bloom and emerging swallow silhouette crystal-clear.
  const petalCount = Math.round(fx.p.shedPetals * k);
  if (petalCount > 0) {
    const spanR = size * 0.54;
    const spreadRad = clamp(1.6 + 0.16 * hinges, 1.8, 2.7);
    fx.sprites({
      name: 'petals',
      at: 0.05,
      emit: Math.min(0.24, bloomDur * 0.42),
      sprite: 'petal',
      count: petalCount,
      life: [0.46, 0.72],
      from: { shape: 'arc', r: spanR, a0: PI * 0.5 - spreadRad * 0.5, a1: PI * 0.5 + spreadRad * 0.5, at: [0, -0.06] },
      spread: spreadRad * 0.85,
      speed: calm ? [0.45, 0.85] : [0.95 * Math.sqrt(size / 1.35), 1.85 * Math.sqrt(size / 1.35)],
      gravity: 2.0,
      drag: 2.4,
      size: [0.085 * Math.sqrt(size / 1.35), 0.14 * Math.sqrt(size / 1.35)],
      aspect: [1.35, 1.85],
      rot: [0, PI * 2],
      spin: calm ? [-0.8, 0.8] : [-2.6 * curl, 2.6 * curl],
      wobble: calm ? undefined : { amp: 0.11, freq: 5.5 },
      sizeOver: pix ? keys([0, 0.7], [0.15, 1], [0.74, 0.85], [1, 0]) : keys([0, 0.6], [0.16, 1], [0.78, 0.82], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.28),
      color: ['primary', 'secondary', 'accent'],
      glow: soft ? 0.55 : 0,
    });
  }

  // ---- 6. Buoyant floral pollen motes: warm glowing dust rises cleanly with the bird under negative gravity,
  //         resolving cleanly before DURATION so no stray dots linger after the bird exits.
  const pollenCount = Math.round(fx.p.pollenCount * k);
  if (pollenCount > 0) {
    fx.sprites({
      name: 'pollen',
      at: 0.06,
      emit: Math.min(0.24, bloomDur * 0.44),
      sprite: 'mote',
      count: pollenCount,
      life: [0.42, 0.68],
      from: { shape: 'ring', r: size * 0.42, at: [0, 0.02] },
      dir: PI * 0.5,
      spread: 1.5,
      speed: calm ? [0.25, 0.55] : [0.42, 0.98 * Math.sqrt(lift / 1.2)],
      gravity: -1.55,
      drag: 2.0,
      size: [0.045, 0.085],
      sizeOver: pix ? keys([0, 0.55], [0.18, 1], [0.72, 0.75], [1, 0]) : keys([0, 0.3], [0.18, 1], [0.76, 0.7], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.28),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.95 : 0.22,
    });
  }

  // ---- Feel & sound: gentle floral bloom shimmer, crisp midrib crease pop, and rising wing whoosh.
  fx.feel({
    shake: calm ? 0 : 0.07 * fx.intensity,
  });
  fx.sound('sparkle', { at: 0.02, volume: 0.55, pitch: 1.05 + 0.04 * (hinges - 5) });
  fx.sound('pop', { at: ringAt, volume: 0.45, pitch: 1.15 + 0.1 * vein });
  fx.sound('whoosh', { at: birdAt, volume: 0.7, pitch: 0.95 + 0.15 * foldSpeed });
}

export default defineEffect({
  id: 'nature.petal-bloom-to-bird',
  title: 'Petal Bloom to Bird',
  source: 'petal-bloom-to-bird/peony-petal-hinge-fold',
  category: 'nature',
  kind: 'peel',
  objects: ['bloom', 'bird'],
  use: 'A hinged peony bloom tilts its petals inward, sharpens each central vein into a glowing crease, and curls into narrow feathers that lift away as a soaring swallow silhouette.',
  find: {
    en: ['petal bloom', 'peony bird', 'origami bird', 'flower shapeshift', 'petal swallow', 'feather fold', 'blossom flight', 'nature morph'],
    zh: ['花瓣化鸟', '牡丹折翼', '花瓣飞燕', '变形特效', '花开化羽', '自然变身'],
  },
  events: ['spawn', 'teleport.out', 'dash'],
  timing: 'once',
  duration: DURATION,
  attack: 0.24,
  center: [0, 0.20],
  extent: 1.55,
  extentMax: 2.55,
  elemental: true,
  params: {
    hingeCount: {
      default: 5,
      min: 3,
      max: 7,
      about: 'Number of hinged peony petals fanning around the floral base (3 to 7, rounded to a whole number).',
    },
    foldSpeed: {
      default: 1,
      min: 0.5,
      max: 2,
      about: 'Speed at which the hinged petals crease, curl inward into feathers, and launch the bird.',
    },
    veinDepth: {
      default: 1,
      min: 0.3,
      max: 2,
      about: 'Sharpness and glow strength of the central midrib crease, feather quills, and diagonal barbs.',
    },
    bloomSize: {
      default: 1.35,
      min: 0.75,
      max: 2,
      about: 'Overall scale of the hinged peony bloom, crease ring, and emerging bird silhouette.',
    },
    wingLift: {
      default: 1.2,
      min: 0.6,
      max: 1.9,
      about: 'Upward flight distance and wingspan sweep as the folded petals lift into a swallow.',
    },
    curlStrength: {
      default: 1,
      min: 0.35,
      max: 1.8,
      about: 'How tightly the peony petal edges curl inward into narrow barbed feather blades.',
    },
    shedPetals: {
      default: 16,
      min: 0,
      max: 32,
      about: 'Loose peony petals fluttering downward from the curling edges; 0 for none.',
    },
    pollenCount: {
      default: 14,
      min: 0,
      max: 30,
      about: 'Buoyant glowing pollen motes rising from the floral heart; 0 for none.',
    },
  },
  variants: {
    greenToViolet: {
      about: 'Seven emerald feathers turn violet as they curl inward into a narrow fan.',
      colors: ['#24d966', '#43168c', '#943aff'],
      glow: 0.16,
      speed: 0.74,
      params: {
        hingeCount: 7, foldSpeed: 0.6, veinDepth: 0.8, curlStrength: 1.8,
        bloomSize: 1.8, shedPetals: 0, pollenCount: 0,
      },
      parts: { bloomRing: { off: true }, creaseArcs: { off: true }, bird: { off: true } },
    },
    quillFan: {
      about: 'Seven silver quills fan out and fold into the swept wings of a blue swallow.',
      colors: ['#477ba7', '#172d51', '#a7d5ec'],
      glow: 0.35,
      params: {
        hingeCount: 7, foldSpeed: 0.85, veinDepth: 1.28, curlStrength: 1.8,
        wingLift: 1.45, shedPetals: 0, pollenCount: 0,
      },
      parts: { bloomRing: { off: true }, creaseArcs: { off: true } },
    },
    sakuraSwallow: {
      about: 'A lush seven-petal spring blossom burst in pink, crimson, and warm gold with a wide soaring swallow.',
      colors: ['#ff88b8', '#c4366b', '#ffe291'],
      params: { hingeCount: 7, wingLift: 1.55, shedPetals: 24, bloomSize: 1.5 },
    },
    jadeCrane: {
      about: 'A deliberate emerald-jade botanical fold with deep luminous veins, tight feather curl, and a broad bloom.',
      colors: ['#4be39e', '#17755e', '#d6ff8a'],
      params: { foldSpeed: 0.7, veinDepth: 1.75, curlStrength: 1.55, bloomSize: 1.55 },
    },
    emberPhoenix: {
      about: 'A swift crimson-and-gold crease snap with blazing feather quills and a dense stream of rising ember pollen.',
      colors: ['#ff5c2b', '#a61730', '#ffe066'],
      params: { foldSpeed: 1.65, veinDepth: 1.8, pollenCount: 26, shedPetals: 8 },
    },
    compactQuill: {
      about: 'A tight three-petal origami fold with brisk curling, a subtle snap ring, and no rising pollen.',
      params: { hingeCount: 3, bloomSize: 0.95, foldSpeed: 1.45, curlStrength: 1.6, pollenCount: 0 },
      parts: { bloomRing: { size: 0.72 } },
    },
    newsprintGull: {
      about: 'An off-white printed sheet of paper unfolds with inked crease lines and flies off as a grey-and-black gull.',
      colors: ['#f2f2f2', '#9a9a9a', '#2b2b2b'],
      glow: 0.12,
      params: {
        hingeCount: 5, foldSpeed: 0.95, veinDepth: 1.5, bloomSize: 1.45,
        wingLift: 1.6, curlStrength: 1.35, shedPetals: 0, pollenCount: 0,
      },
      parts: { bloomRing: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
