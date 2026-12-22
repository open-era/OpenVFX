import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { flowerSprout } from '../../shapes/bloom.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'radius' | 'flowers' | 'height' | 'petals' | 'petalPop' | 'pollen' | 'sway' | 'ringWidth';

const UP = Math.PI / 2;
const DURATION = 2.0;
const ROOM = 1.24;
const PETAL_ROLES: readonly Role[] = ['primary', 'secondary', 'accent'];

interface FlowerSpot {
  x: number;
  y: number;
  order: number;
  curve: number;
  spin: number;
  scale: number;
  swayPhase: number;
  petalRole: Role;
}

/** Both versions share one builder; `calm` is the reduced-motion version with gentle growth, no sway and no feel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const count = Math.round(fx.p.flowers);
  const H = fx.p.height;
  const petals = Math.round(fx.p.petals);
  const popCount = fx.p.petalPop;
  const pollenCount = fx.p.pollen;
  const swayAmt = calm ? 0 : fx.p.sway;
  const ringW = fx.p.ringWidth;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const startAngle = fx.rand.angle();

  // ---- 1. Soft ring of light spreading on the ground around the origin.
  const ringQuad = R * 1.15 * ROOM;
  if (soft) {
    fx.shape(glow, {
      name: 'groundRing',
      space: 'ground',
      dur: 1.55,
      size: ramp(R * 0.55, R * 1.25, ease.outCubic),
      color: 'good',
      color2: 'core',
      glow: calm ? 0.5 : 0.85,
      alpha: keys([0, 0.16], [0.16, Math.min(0.42, 0.24 * ringW)], [0.6, Math.min(0.26, 0.15 * ringW)], [1, 0]),
      p: { power: 1.8 },
    });
    fx.shape(ring, {
      name: 'groundRing',
      space: 'ground',
      dur: 1.45,
      size: ringQuad,
      color: 'good',
      color2: 'core',
      glow: calm ? 0.55 : 0.88,
      alpha: keys([0, 0.45], [0.14, 0.78], [0.58, 0.46], [1, 0]),
      p: {
        radius: ramp(0.18 / ROOM, 0.88 / ROOM, ease.outCubic),
        width: ramp((0.1 * ringW) / ROOM, (0.028 * ringW) / ROOM, ease.out),
        bloom: 0.95,
      },
    });
  } else {
    // Flat themes: solid ring spreads outward and thins smoothly to nothing with zero ghost or hairline.
    fx.shape(solidRing, {
      name: 'groundRing',
      space: 'ground',
      dur: 0.92,
      size: ringQuad,
      color: 'good',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.18 / ROOM, 0.88 / ROOM, ease.outCubic),
        width: keys([0, (0.095 * ringW) / ROOM], [0.35, (0.08 * ringW) / ROOM], [0.88, 0], [1, 0]),
      },
    });
  }

  // ---- 2. Compute flower spots around the ground ring circle, sorted back-to-front (highest y first).
  const spots: FlowerSpot[] = [];
  for (let i = 0; i < count; i += 1) {
    const ang = startAngle + (i / count) * TAU + (fx.rand.next() - 0.5) * (0.28 / count);
    const rad = R * (0.86 + fx.rand.next() * 0.16);
    const x = Math.cos(ang) * rad;
    const y = Math.sin(ang) * rad;
    spots.push({
      x,
      y,
      order: i,
      curve: (x >= 0 ? 1 : -1) * (0.32 + fx.rand.next() * 0.42),
      spin: fx.rand.angle(),
      scale: (0.88 + fx.rand.next() * 0.24) * H,
      swayPhase: fx.rand.angle(),
      petalRole: PETAL_ROLES[i % PETAL_ROLES.length]!,
    });
  }
  spots.sort((a, b) => b.y - a.y);

  // ---- 3. Ring of sprouts poking up in 0.3 s, growing into stems, opening one after another, swaying, closing & sinking by 2 s.
  const staggerSpan = Math.min(0.24, 0.04 * Math.max(0, count - 1));
  const flowerDur = 1.66;
  const growCurve = keys([0, 0], [0.16, 0.48], [0.28, 1], [0.76, 1], [0.95, 0], [1, 0]);
  const openCurve = (u: number): number => {
    if (u < 0.22) return 0.06;
    if (u < 0.38) return 0.06 + 0.94 * ease.outBack((u - 0.22) / 0.16);
    if (u < 0.72) return 1.0;
    if (u < 0.86) return 1.0 - 0.94 * ease.in((u - 0.72) / 0.14);
    return 0.06;
  };

  for (const s of spots) {
    const startAt = count > 1 ? (s.order / (count - 1)) * staggerSpan : 0;
    const hw = 0.54 * s.scale;
    const hh = 0.78 * s.scale;
    // Place quad so the floor line y0 = -0.84 sits cleanly at the spot (s.x, s.y).
    const centerY = s.y + 0.84 * hh;
    fx.shape(flowerSprout, {
      name: 'flowers',
      at: startAt,
      dur: flowerDur,
      pos: [s.x, centerY],
      size: [hw, hh],
      color: 'good',
      color2: s.petalRole,
      color3: 'gold',
      glow: soft ? 0.55 : 0.1,
      alpha: 1,
      p: {
        grow: growCurve,
        open: openCurve,
        sway: (u) => Math.sin(u * TAU * 2.0 + s.swayPhase) * 0.13 * swayAmt * Math.sin(Math.min(1, u / 0.92) * Math.PI),
        curve: s.curve,
        petals,
        spin: s.spin,
        bloom: soft ? 0.88 : 0,
      },
    });
  }

  // ---- 4. Little pops of petals bursting outward from each flower as it opens one after another, fluttering down under gravity.
  if (popCount >= 1) {
    for (const s of spots) {
      const startAt = count > 1 ? (s.order / (count - 1)) * staggerSpan : 0;
      const popAt = startAt + flowerDur * 0.24;
      const headY = s.y + 0.84 * 0.78 * s.scale + 0.32 * 0.78 * s.scale;
      fx.sprites({
        name: 'petals',
        at: popAt,
        sprite: 'petal',
        count: Math.max(1, Math.round(popCount * k)),
        emit: 0.08,
        life: [0.46, 0.74],
        from: { shape: 'ring', r: 0.22 * s.scale, at: [s.x, headY] },
        speed: calm ? [0.7, 1.35] : [1.35, 2.5],
        gravity: 1.5,
        drag: 3.1,
        wobble: calm ? { amp: 0.02, freq: 1.5 } : { amp: 0.12, freq: 3.2 },
        size: [0.048 * Math.sqrt(H), 0.076 * Math.sqrt(H)],
        aspect: [1.3, 1.8],
        rot: [0, TAU],
        spin: calm ? [-1, 1] : [-4.5, 4.5],
        sizeOver: keys([0, 0.45], [0.16, 1], [0.76, 0.85], [1, 0]),
        alphaOver: fade(0.06, 0.28),
        color: ['core', s.petalRole, s.petalRole],
        glow: soft ? 0.68 : 0.1,
      });
    }
  }

  // ---- 5. Pollen motes drifting upward off the blooming ring (negative buoyant gravity).
  if (pollenCount >= 1) {
    fx.sprites({
      name: 'pollen',
      at: 0.24,
      sprite: 'mote',
      count: pollenCount * n,
      emit: 0.84,
      life: [0.52, 0.78],
      from: { shape: 'ring', r: R * 0.92, at: [0, 0.6 * H] },
      dir: UP,
      spread: 0.8,
      speed: calm ? [0.22, 0.5] : [0.35, 0.85],
      gravity: -0.95,
      drag: 1.35,
      wobble: calm ? { amp: 0.03, freq: 1.5 } : { amp: 0.13, freq: 2.8 },
      size: [0.05, 0.082],
      sizeOver: keys([0, 0.4], [0.2, 1], [0.75, 0.78], [1, 0]),
      alphaOver: fade(0.1, 0.3),
      color: ['core', 'gold', 'good'],
      glow: 1,
    });
  }

  // ---- 6. Warm botanical light and gentle spring audio.
  fx.light({
    name: 'light',
    pos: [0, 0.4 * H],
    dur: 1.75,
    color: 'good',
    radius: R * 2.4 + 1,
    intensity: keys([0, 0], [0.22, 1.15], [0.65, 0.85], [1, 0]),
  });

  fx.sound('rise', { volume: 0.6, pitch: 1.15 });
  fx.sound('sparkle', { at: 0.35, volume: 0.55, pitch: 1.1 });
  fx.sound('heal', { at: 0.55, volume: 0.45, pitch: 1.25 });
  if (!calm) {
    fx.feel({ zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'nature.bloom',
  title: 'Flower bloom',
  category: 'nature',
  kind: 'growth',
  objects: ['flowers'],
  use: 'Flowers spring up around a spot, open one after another with pops of petals and drifting pollen, then sway, close and sink back. Play it on the ground where life blooms.',
  find: {
    en: ['flower bloom', 'bloom', 'flowers', 'sprout', 'blossom', 'nature magic', 'spring', 'petals', 'pollen', 'flora'],
    zh: ['花开', '绽放', '花朵', '发芽', '自然魔法', '花瓣', '花粉', '春意'],
  },
  events: [],
  timing: 'once',
  duration: DURATION,
  extent: 2.6,
  center: [0, 0.45],
  extentMax: 4.8,
  params: {
    radius: { default: 1.35, min: 0.65, max: 2.6, about: 'Radius of the ring of blooming flowers around the spot, in units.' },
    flowers: { default: 6, min: 3, max: 10, about: 'Number of flowers springing up around the ring; rounded to a whole number.' },
    height: { default: 1, min: 0.55, max: 1.75, about: 'Height and scale of the growing stems and blossoms, as a share of the usual size.' },
    petals: { default: 5, min: 4, max: 8, about: 'Number of petals on each open flower; rounded to a whole number.' },
    petalPop: { default: 5, min: 0, max: 12, about: 'Floating petals popped out by each flower as it opens; 0 leaves none.' },
    pollen: { default: 20, min: 0, max: 48, about: 'Glowing pollen motes drifting upward from the blooming ring.' },
    sway: { default: 1, min: 0, max: 2.2, about: 'How strongly the open flowers sway in the breeze; 0 holds them upright.' },
    ringWidth: { default: 1, min: 0.4, max: 2.2, about: 'Thickness and prominence of the soft ring of light spreading on the ground.' },
  },
  variants: {
    sakura: {
      about: 'Cherry blossom bloom: soft rose-pink five-petal flowers with an abundant flurry of drifting petals.',
      colors: ['#ff88c2', '#e04890', '#ffe3f2'],
      params: { flowers: 8, petals: 5, petalPop: 10, sway: 1.5, pollen: 24 },
      pitch: 1.2,
    },
    sunflower: {
      about: 'Tall golden sunflowers: large eight-petal blossoms standing high with rich drifting golden pollen.',
      colors: ['#ffd026', '#d97706', '#fff299'],
      params: { flowers: 5, height: 1.65, petals: 8, pollen: 42, petalPop: 2, ringWidth: 1.4 },
      pitch: 0.9,
    },
    meadow: {
      about: 'A wide wildflower ring: ten flowers spread across a broad circle with gentle breeze and bright pollen.',
      params: { radius: 2.3, flowers: 10, height: 0.9, petalPop: 6, pollen: 36, sway: 1.3 },
    },
    nightshade: {
      about: 'Luminous violet moonflowers: eerie purple four-petal blooms with diamond pollen and no ground ring.',
      colors: ['#a855ff', '#4c1d95', '#e9d5ff'],
      shapes: { mote: 'diamond' },
      params: { flowers: 6, petals: 4, height: 1.25, sway: 0.6, pollen: 16, petalPop: 3 },
      parts: { groundRing: { off: true } },
      pitch: 0.85,
    },
    sprout: {
      about: 'A small quiet cluster: three low flowers right round a spot with minimal petals and gentle motion.',
      params: { radius: 0.75, flowers: 3, height: 0.65, petalPop: 2, pollen: 8, sway: 0.5 },
      volume: 0.7,
    },
    lavender: {
      about: 'Pale lavender blossoms rewinding: soft purple flowers rise and open in reverse, then fold shut and sink as the ring shrinks inward.',
      colors: ['#b18cff', '#7d4fdc', '#e9dcff'],
      reverse: true,
      params: { flowers: 7, petals: 6, height: 1.1, sway: 1.2, petalPop: 6, pollen: 26, ringWidth: 1.2 },
      pitch: 1.05,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
