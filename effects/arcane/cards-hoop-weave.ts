import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { hoopCard, hoopRim } from '../../shapes/cards-hoop-weave.ts';

type Control = 'hoopSize' | 'cards' | 'cardSize' | 'spread' | 'reach' | 'strandWidth' | 'turns' | 'sparkle' | 'halo';

const DURATION = 2;
/** Camera distance for the subtle perspective of the 3D weave paths. */
const DEPTH = 5.2;
const STRANDS = 3;
const BRAID_COLOURS: readonly (readonly Role[])[] = [
  ['core', 'accent', 'primary', 'accent'],
  ['core', 'primary', 'accent', 'secondary'],
  ['core', 'accent', 'secondary', 'primary'],
];

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Shared builder for the full and the calm (reduced-motion) play. */
function make(fx: Fx<Control>, calm: boolean): void {
  const { hoopSize, cards, cardSize, spread, reach, strandWidth, turns, sparkle, halo } = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const R = hoopSize * k;
  const reachX = reach * k;
  const entry = reachX * 0.82;
  const cardCount = Math.max(1, Math.round(cards * fx.intensity));
  const phase0 = fx.rand.range(0, TAU);
  const spinDir = fx.rand.sign() || 1;
  // Project a point of the effect's 3D weave (x along travel, y up, z toward the viewer) into the 2D plane.
  const view = (x: number, y: number, z: number): Vec2 => {
    const s = DEPTH / (DEPTH - z);
    return [x * s, y * s];
  };
  const depth = (z: number): number => DEPTH / (DEPTH - z);

  // The three weave strands share one 3D helix path through the hoop plane (x = 0): wide on the card
  // side, pinched to pass through the hoop opening, flaring into the braid on the exit side.
  const radAt = (x: number): number => {
    const near = R * 0.34;
    if (x < 0) return lerp(near, R * 0.5 + spread * k * 0.6, smooth(-x / entry));
    return lerp(near, spread * k * 0.95, smooth((x / reachX) * 1.2));
  };
  const angleAt = (x: number, off: number, jitter = 0): number =>
    phase0 + off * TAU + jitter + spinDir * TAU * turns * (x / reachX) * (calm ? 0.45 : 1);
  const pointAt = (x: number, off: number, jitter = 0): Vec2 => {
    const rad = radAt(x);
    const ang = angleAt(x, off, jitter);
    return view(x, rad * Math.sin(ang), rad * 0.95 * Math.cos(ang));
  };

  // ---- 1. The luminous hoop: an upright 3D torus, a ring fallback for Canvas 2D hosts, and bead lights.
  const grow = (u: number): number => 0.55 + 0.45 * ease.outCubic(clamp01(u / 0.16));
  const pop = (u: number): number => grow(u) * (1 - smooth((u - 0.89) / 0.08));
  const pulse = (u: number): number => 1 + 0.035 * Math.sin(TAU * (u * 2.2 + 0.15));
  const hoopSizeAt = (u: number): number => R * pop(u) * pulse(u);
  const hoopFade = (u: number): number => 1 - smooth((u - 0.93) / 0.05);
  fx.mesh({
    name: 'hoop', geometry: 'ring3', count: 1, variation: 0, dur: DURATION,
    size: u => hoopSizeAt(u),
    pos: [0, 0, 0], rot: Math.PI / 2, tilt: Math.PI / 2,
    color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.85, emissive: soft ? 0.72 : 0.5,
    alpha: hoopFade,
    fallback: {
      shape: ring,
      spec: {
        dur: DURATION, pos: [0, 0],
        size: [u => hoopSizeAt(u) * 1.4875, u => hoopSizeAt(u) * 1.2875],
        color: 'primary', color2: 'core',
        alpha: hoopFade, glow: soft ? 0.6 : 0.05,
        p: { radius: 0.675, width: 0.08, bloom: 0.15 },
      },
    },
  });
  // Bead-lit rim ring laid over the torus, with turning glints.
  fx.shape(hoopRim, {
    name: 'hoop', dur: DURATION, pos: [0, 0],
    size: [u => hoopSizeAt(u) * 1.4875, u => hoopSizeAt(u) * 1.2875],
    color: 'primary', color2: 'secondary', color3: 'core',
    alpha: hoopFade, glow: soft ? 0.7 : 0.1,
    p: { radius: 0.672, width: 0.0965, spin: u => spinDir * TAU * 0.55 * u, beads: 10, flare: soft ? 1 : 0.25, open: 1 },
  });

  // Soft bloom pool behind the hoop, only where the style has soft light.
  if (soft) {
    fx.shape(glow, {
      name: 'hoop', dur: DURATION, pos: [0, 0],
      size: u => hoopSizeAt(u) * (1.15 + 0.25 * halo),
      color: 'primary', color2: 'accent',
      alpha: u => 0.5 * (1 - smooth((u - 0.85) / 0.12)),
      glow: 0.45, p: { radius: 1, power: 2 },
    });
  }

  // Brief burst at the hoop as the first cards cross its plane.
  fx.shape(burst, {
    name: 'flash', at: 0.72, dur: 0.55, pos: [0, 0],
    size: u => R * (0.5 + 0.48 * ease.outCubic(u)),
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: keys([0, 0], [0.2, 0.68], [0.55, 0.24], [1, 0]),
    glow: 0.5, p: { radius: 0.9, spikes: 8, sharp: 2, inner: 0.18, jitter: 0.3 },
  });

  // ---- 2. Cards fly in along the three weave strands and unspool into light as they cross the hoop.
  const cardDur = 0.92;
  const cardStagger = cardCount > 1 ? Math.min(0.13, 0.7 / (cardCount - 1)) : 0;
  const cardSpin = calm ? 0.16 : 1;
  for (let i = 0; i < cardCount; i += 1) {
    const off = (i % STRANDS) / STRANDS;
    const jitter = fx.rand.range(-0.16, 0.16);
    const tumble = fx.rand.range(-1.1, 1.1) * cardSpin;
    const sizeJ = fx.rand.range(0.86, 1.08);
    const xAt = (u: number): number => {
      const p = clamp01(u / 0.82);
      const s = 1.03 * (calm ? ease.inOut(p) : p);
      return lerp(-entry, 0.12 * k, s);
    };
    const angleOf = (u: number): number => angleAt(xAt(u), off, jitter);
    const start = 0.04 + i * cardStagger;
    fx.shape(hoopCard, {
      name: 'cards', at: start, dur: cardDur,
      pos: u => pointAt(xAt(u), off, jitter),
      rot: u => {
        const ang = angleOf(u);
        return calm ? 0.08 * Math.sin(ang) : 0.34 * Math.sin(ang + 0.5) + tumble * (u - 0.5);
      },
      size: u => cardSize * k * sizeJ * depth(radAt(xAt(u)) * 0.95 * Math.cos(angleOf(u))) * (1 - 0.14 * smooth((u - 0.84) / 0.16)),
      color: 'secondary', color2: 'primary', color3: 'core',
      alpha: 1, glow: 0.55,
      p: {
        sheen: u => lerp(-1.15, 1.15, smooth(u / 0.84)),
        unravel: u => smooth((u - 0.7) / 0.29),
      },
    });
  }

  // ---- 3. Braided light: the same three strands continue out of the hoop as woven ribbons.
  const braidAt = 0.7;
  const braidDur = DURATION - braidAt - 0.03;
  const head = (u: number): number => calm ? smooth(clamp01((u - 0.06) / 0.72)) : ease.outCubic(clamp01((u - 0.05) / 0.66));
  const tail = (u: number): number => smooth((u - 0.8) / 0.19);
  const braidX = (s: number): number => -0.15 * k + s * (reachX + 0.15 * k);
  for (let j = 0; j < STRANDS; j += 1) {
    const off = j / STRANDS;
    const taper = (s: number): number => {
      const front = smooth((Math.cos(angleAt(braidX(s), off)) + 0.45) / 1.0);
      return (0.45 + 0.55 * smooth(s / 0.12)) * (0.36 + 0.64 * front) * (1 - 0.4 * smooth((s - 0.86) / 0.14));
    };
    fx.ribbon({
      name: 'braid', at: braidAt, dur: braidDur, segments: 44,
      path: (s) => pointAt(braidX(s), off),
      head, tail,
      taper: (s) => taper(s),
      width: u => strandWidth * k * 2.0 * (1 + 0.08 * Math.sin(TAU * u * 2)) * (1 - 0.35 * smooth((u - 0.84) / 0.14)),
      color: BRAID_COLOURS[j] ?? BRAID_COLOURS[0]!,
      alpha: 1, glow: 0.75,
    });
  }

  // ---- 4. Glowing motes drift in and out of the hoop opening in 3D.
  fx.field({
    name: 'sparkle', at: 0.35, dur: 1.62,
    sprite: 'mote', count: Math.round(sparkle * fx.intensity), emit: 0.75, life: [0.42, 0.85],
    from3d: { shape: 'sphere', at: [0, 0, 0], r: R * 0.6 },
    speed: [0.25, 1.05], drag: 1.1, gravity: -0.18, gravityZ: 0.05,
    size: [0.035, 0.08], sizeOver: u => 0.75 + 0.25 * Math.sin(Math.PI * u),
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.85], [1, 0]),
    glow: 0.95, spin: [-2, 2],
    flow: { strength: 0.55, scale: 0.75, scroll: 0.8, z: 0.3 },
  });

  fx.feel({ at: 0.72, shake: 0.07, zoom: 0.015 });
  fx.sound('whoosh', { at: 0.06, volume: 0.32, pitch: 1.25 });
  fx.sound('shimmer', { at: 0.72, volume: 0.38, pitch: 1.1 });
  fx.sound('sparkle', { at: 1.25, volume: 0.24, pitch: 1.2 });
}

export default defineEffect({
  id: 'arcane.cards-hoop-weave',
  title: 'Cards through the glowing hoop',
  category: 'arcane',
  use: 'Place at the centre of a glowing hoop when dealt cards weave through it and unspool into a braided ribbon of light.',
  find: {
    en: ['cards weave through glowing hoop', 'cards braid into light through a hoop', 'playing cards unspool through a luminous ring', 'card trick hoop braid of light', 'cards dissolve into braided light threads'],
    zh: ['卡牌穿过发光圆环编织成光', '纸牌穿过光环化为光辫', '卡牌编织穿越光环', '发光的环与卡牌光带'],
  },
  events: ['spell.cast', 'pickup.powerup'],
  timing: 'once', duration: DURATION, extent: 2.15, extentMax: 3.15,
  kind: 'trail', objects: ['cards'],
  params: {
    hoopSize: { default: 0.84, min: 0.6, max: 1.1, about: 'Radius of the glowing hoop in effect units.' },
    cards: { default: 5, min: 3, max: 7, about: 'How many cards weave into the hoop before dissolving.' },
    cardSize: { default: 0.46, min: 0.32, max: 0.6, about: 'Half-size of each card as it flies in.' },
    spread: { default: 0.44, min: 0.26, max: 0.66, about: 'How widely the cards and the braid swing around the hoop axis.' },
    reach: { default: 1.85, min: 1.25, max: 2.5, about: 'How far the braided light reaches past the hoop.' },
    strandWidth: { default: 0.125, min: 0.08, max: 0.2, about: 'Full thickness of one braided light strand.' },
    turns: { default: 2.2, min: 1.4, max: 2.8, about: 'How many times the braid strands twist around each other.' },
    sparkle: { default: 110, min: 30, max: 220, about: 'How many glowing motes drift off the hoop.' },
    halo: { default: 0.85, min: 0.4, max: 1.35, about: 'Size of the soft glow around the hoop.' },
  },
  variants: {
    royalFlush: {
      about: 'A broad gold and crimson braid woven from seven cards in a wide fan.',
      colors: ['#ffc64a', '#a8284c', '#fff0b8'],
      params: { cards: 7, cardSize: 0.5, strandWidth: 0.18, turns: 1.5, spread: 0.6, hoopSize: 0.95 },
      speed: 0.88,
    },
    quickFan: {
      about: 'Three small cards whip quickly through a tiny hoop with a short braid.',
      params: { hoopSize: 0.68, cards: 3, reach: 1.3, cardSize: 0.36, sparkle: 50, turns: 1.5 },
      speed: 1.32,
    },
    bareWeave: {
      about: 'A hoop and braid alone, to lay over your own hand of cards.',
      objects: false,
      params: { hoopSize: 0.9, reach: 1.9, turns: 2.3, strandWidth: 0.135, sparkle: 90 },
    },
    phantomBraid: {
      about: 'Long violet and cyan threads spiral slowly through a pale hoop.',
      colors: ['#c6b6ff', '#5a3cf0', '#9ff7ff'],
      params: { hoopSize: 0.95, turns: 2.7, strandWidth: 0.09, reach: 2.1, sparkle: 150, spread: 0.56 },
      speed: 0.8,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
