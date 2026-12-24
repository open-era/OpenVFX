import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Role } from '../../core/index.ts';
import { cardFace, cardShadow } from '../../shapes/card-landing-shadow.ts';

type Params = 'width' | 'tall' | 'height' | 'flutter' | 'softness' | 'spread' | 'depth' | 'slant' | 'landing' | 'dust';
type Pt = readonly [number, number];
type Solid = Extract<MeshSpec['geometry'], { kind: 'custom' }>;

const DURATION = 1.5;
/** Half-thickness of the card in its own geometry units (the card half-width is 1). */
const HALF = 0.035;
/** Local height of the raised face inlay over the slab's top face. */
const INLAY = HALF + 0.008;
/** The face-on card shape occupies uv within 0.88 of its quad. */
const FACE = 0.88;

function roundedOutline(aspect: number, corner: number, segs: number): Pt[] {
  const r = Math.max(0.01, Math.min(corner, Math.min(1, aspect) * 0.48));
  const cx = 1 - r;
  const cy = aspect - r;
  const out: Pt[] = [];
  const corners: readonly (readonly [number, number, number])[] = [
    [cx, cy, 0], [-cx, cy, Math.PI / 2], [-cx, -cy, Math.PI], [cx, -cy, Math.PI * 1.5],
  ];
  for (const [ox, oy, start] of corners) {
    for (let i = 0; i <= segs; i += 1) {
      const a = start + (i / segs) * Math.PI * 0.5;
      out.push([ox + r * Math.cos(a), oy + r * Math.sin(a)]);
    }
  }
  return out;
}

/** A closed prism from a counter-clockwise outline in local right/away, thickness along local up. */
function prism(outline: readonly Pt[], half: number): Solid {
  const n = outline.length;
  const positions: number[] = [];
  for (const [x, y] of outline) positions.push(x, y, -half);
  for (const [x, y] of outline) positions.push(x, y, half);
  const top = (i: number): number => n + (i % n);
  const bot = (i: number): number => i % n;
  const indices: number[] = [];
  for (let i = 1; i < n - 1; i += 1) {
    indices.push(top(0), top(i), top(i + 1));
    indices.push(bot(0), bot(i + 1), bot(i));
  }
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    indices.push(bot(i), bot(j), top(j), bot(i), top(j), top(i));
  }
  return { kind: 'custom', positions, indices };
}

/** Raised card-face markings as flat upward-facing triangles at local height `z`. */
function facePlate(aspect: number, z: number): Solid {
  const positions: number[] = [];
  const indices: number[] = [];
  const tri = (a: readonly [number, number], b: readonly [number, number], c: readonly [number, number]): void => {
    const base = positions.length / 3;
    positions.push(a[0], a[1], z, b[0], b[1], z, c[0], c[1], z);
    indices.push(base, base + 1, base + 2);
  };
  const ring = (outer: readonly Pt[], inner: readonly Pt[]): void => {
    for (let i = 0; i < outer.length; i += 1) {
      const j = (i + 1) % outer.length;
      const oi = outer[i]!, oj = outer[j]!, ii = inner[i]!, ij = inner[j]!;
      tri(oi, oj, ij);
      tri(oi, ij, ii);
    }
  };
  const diamond = (cx: number, cy: number, dx: number, dy: number): void => {
    const a: Pt = [cx, cy - dy], b: Pt = [cx + dx, cy], c: Pt = [cx, cy + dy], d: Pt = [cx - dx, cy];
    tri(a, b, c);
    tri(a, c, d);
  };
  ring(roundedOutline(aspect, 0.13, 4).map(([x, y]): Pt => [x * 0.82, y * 0.82]),
    roundedOutline(aspect, 0.12, 4).map(([x, y]): Pt => [x * 0.70, y * 0.70]));
  diamond(0, 0, 0.26, 0.34);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) diamond(sx * 0.56, sy * 0.56 * aspect, 0.085, 0.085);
  return { kind: 'custom', positions, indices };
}

function draw(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const { width, tall, height, flutter, softness, spread, depth, slant, landing, dust } = p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const W = width * k;
  const T = tall;
  const H = height * k * (calm ? 0.42 : 1);
  const D = DURATION;
  const landT = D * landing;
  const rem = D - landT;
  const flat = fx.look.solid > 0;
  const restZ = W * HALF;
  const phase = fx.rand.range(0, TAU);
  const yaw0 = fx.rand.range(-0.55, 0.55);
  const yawDrift = fx.rand.range(-0.35, 0.35);
  const flutK = flutter * (calm ? 0.22 : 1);

  const fallFrac = (u: number): number => clamp01((u * D) / landT);
  const airOf = (u: number): number => 1 - fallFrac(u) ** 2;
  const heightAbove = (u: number): number => H * airOf(u);
  const exit = (u: number): number => (u < 0.8 ? 1 : Math.max(0, 1 - ease.inCubic((u - 0.8) / 0.14)));

  const tiltAt = (u: number): number => {
    const f = fallFrac(u);
    if (u <= landing) return flutK * Math.pow(1 - f, 0.8) * Math.sin(TAU * 1.35 * f + phase);
    const since = (u - landing) * D;
    return flutK * 0.32 * Math.exp(-since * 7.5) * Math.sin(since * TAU * 2.4);
  };
  const yawAt = (u: number): number => {
    const f = fallFrac(u);
    if (u <= landing) {
      const settle = Math.pow(1 - f, 1.6);
      return yaw0 * settle + yawDrift * Math.sin(TAU * 0.85 * f + phase * 0.5) * settle;
    }
    const since = (u - landing) * D;
    return yawDrift * 0.25 * Math.exp(-since * 6) * Math.sin(since * TAU * 1.8);
  };

  // ---- Floor shadows: the square quad holds the widest airborne penumbra, the slant and the feathered rim.
  const stretchMax = Math.max(1, depth);
  const base = Math.min(1 / (spread + Math.abs(slant) + 0.05), 0.97 / (stretchMax * spread * T));
  const R = W / base;
  const spreadFactor = (u: number): number => 1.14 + (spread - 1.14) * Math.pow(airOf(u), 0.7);
  const stretchAt = (u: number): number => 1 + (depth - 1) * Math.pow(airOf(u), 0.8);
  const shift = (u: number): number => slant * base * airOf(u);
  const tint = fx.recoloured('shadow') ? 1 : 0;
  const shadowSize = (u: number): number => R * exit(u);
  fx.shape(cardShadow, {
    name: 'shadow', space: 'ground', dur: D, glow: 0,
    size: shadowSize, color: 'primary', color2: 'accent', color3: 'secondary',
    p: {
      aspect: T, w: (u) => base * spreadFactor(u), radius: 0.15, depth: stretchAt, tint, flat: flat ? 1 : 0, ring: -1,
      blur: (u) => 0.03 + softness * Math.pow(airOf(u), 0.75),
      shiftx: shift, shifty: 0, turn: (u) => yawAt(u),
      weight: (u) => 0.94 - 0.36 * airOf(u),
    },
  });
  fx.shape(cardShadow, {
    name: 'shadow', space: 'ground', dur: D, glow: 0,
    size: shadowSize, color: 'secondary', color2: 'primary', color3: 'accent',
    p: {
      aspect: T, w: base, radius: 0.15, depth: stretchAt, tint, flat: flat ? 1 : 0, ring: -1,
      blur: (u) => 0.02 + 0.10 * airOf(u),
      shiftx: shift, shifty: 0, turn: (u) => yawAt(u),
      weight: (u) => 0.28 + 0.68 * Math.pow(1 - airOf(u), 1.15),
    },
  });

  // ---- Snap ring: the crisp card outline flashes on the floor at touchdown as the shadow locks sharp.
  const ringDur = Math.min(0.32, rem * 0.72);
  const hwRing = Math.min(0.78, 0.9 / (1.32 * Math.max(1, depth) * T));
  const Rring = W / hwRing;
  fx.shape(cardShadow, {
    name: 'snap', at: landT, dur: ringDur, space: 'ground', glow: 0.55,
    size: Rring, color: 'core', color2: 'accent', color3: 'primary',
    alpha: keys([0, 1], [0.5, 1], [1, 0]),
    p: {
      aspect: T, w: hwRing, radius: 0.15, depth: 1, shiftx: 0, shifty: 0, turn: 0, tint: 0,
      flat: flat ? 1 : 0, blur: 0.02, weight: 1,
      ring: (u) => 0.02 + 0.16 * ease.outCubic(u),
    },
  });

  // ---- Card body and raised face inlay: a solid tumbles down and settles flat on the floor.
  // Dust motes are kicked out from under the card edge on landing, boiling up in 3D round the footprint,
  // drawn before the card so the card stays clean over them in both views.
  const emit = rem * 0.34;
  const lifeMax = rem * 0.62;
  const lifeMin = lifeMax * 0.62;
  const calmK = calm ? 0.5 : 1;
  fx.field({
    name: 'dust', at: landT, count: Math.max(2, Math.round(dust * fx.intensity * calmK)), emit,
    life: [lifeMin, lifeMax], sprite: 'puff',
    from: { shape: 'ring', r: W * 1.02 },
    from3d: { shape: 'box', at: [0, 0.07, 0], w: W * 2.2, h: 0.14, d: W * T * 1.9 },
    dir: Math.PI / 2, spread: 2.75, speed: [0.65 * k, 1.75 * k], gravity: 1.05, drag: 2.3,
    size: [0.13 * k, 0.23 * k],
    sizeOver: keys([0, 0.45], [0.14, 1], [0.75, 0.65], [1, 0]),
    alphaOver: keys([0, 0.16], [0.14, 1], [0.66, 0.68], [1, 0]),
    color: ['secondary', 'primary', 'accent'] as Role[], glow: 0.34,
  });

  const cx = 4;
  const bodyGeom = prism(roundedOutline(T, 0.15, cx), HALF);
  const inlayGeom = facePlate(T, INLAY);
  const meshSize = (u: number): number => W * exit(u);
  const meshPos = (u: number): [number, number, number] => [0, 0, restZ + heightAbove(u)];
  const cardTint = fx.recoloured('card', true) ? 1 : 0;
  const fbPos = (u: number): [number, number] => [0, 0.866 * (restZ + heightAbove(u))];
  const fbSize: [(u: number) => number, (u: number) => number] = [
    (u: number) => (W * exit(u)) / FACE,
    (u: number) => (W * T * exit(u) * Math.max(0.2, Math.cos(tiltAt(u)))) / FACE,
  ];
  const fbRot = (u: number): number => yawAt(u) + tiltAt(u) * 0.35;
  fx.mesh({
    name: 'card', geometry: bodyGeom, pos: meshPos, size: meshSize,
    rot: (u) => yawAt(u), tilt: (u) => tiltAt(u),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.72, emissive: 0.12,
    fallback: {
      shape: cardFace,
      spec: {
        name: 'card', pos: fbPos, size: fbSize, rot: fbRot,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
        p: { radius: 0.15, mark: 0, flat: flat ? 1 : 0, tint: cardTint },
      },
    },
  });
  fx.mesh({
    name: 'card', geometry: inlayGeom, pos: meshPos, size: meshSize,
    rot: (u) => yawAt(u), tilt: (u) => tiltAt(u),
    color: 'accent', color2: 'core', color3: 'primary', rim: 0.55, emissive: 0.35,
    fallback: {
      shape: cardFace,
      spec: {
        name: 'card', pos: fbPos, size: fbSize, rot: fbRot,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
        p: { radius: 0.15, mark: 1, flat: flat ? 1 : 0, tint: cardTint },
      },
    },
  });

  fx.sound('whoosh', { at: landT * 0.45, volume: 0.13, pitch: 1.85 });
  fx.sound('step', { at: landT, volume: 0.22, pitch: 1.5 });
  fx.signal('land', landT);
}

export default defineEffect({
  id: 'shadow.card-landing-shadow',
  title: 'Card landing shadow',
  category: 'shadow',
  kind: 'shadow',
  objects: ['card'],
  use: 'Play at the floor spot where a card drops and lands flat so its cast shadow sharpens beneath it as it touches down.',
  find: {
    en: ['card landing shadow', 'landing shadow sharpening', 'shadow sharpens below a card', 'card drop shadow', 'falling card shadow', 'flat card casts sharp shadow'],
    zh: ['卡片落地阴影', '落地阴影变清晰', '纸牌落地投影', '卡片落下阴影', '落地阴影收紧'],
  },
  events: ['land'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.25],
  extent: 1.7,
  extentMax: 3.2,
  params: {
    width: { default: 0.48, min: 0.34, max: 0.58, about: 'Half-width of the card in units.' },
    tall: { default: 1.4, min: 1.05, max: 1.6, about: 'Height of the card as a multiple of its width.' },
    height: { default: 1.1, min: 0.7, max: 1.45, about: 'Height above the floor at which the card starts to drop.' },
    flutter: { default: 0.5, min: 0.12, max: 0.85, about: 'Amplitude in radians of the card rocking as it flutters down.' },
    softness: { default: 0.9, min: 0.35, max: 1.2, about: 'Softness of the airborne shadow before it tightens at touchdown.' },
    spread: { default: 1.65, min: 1.25, max: 2.3, about: 'Width of the airborne penumbra in card half-widths.' },
    depth: { default: 1.05, min: 0.7, max: 1.35, about: 'Front to back stretch of the airborne shadow relative to the landed card footprint.' },
    slant: { default: 0.22, min: -0.45, max: 0.45, about: 'Sideways throw of the airborne shadow in card half-widths.' },
    landing: { default: 0.52, min: 0.34, max: 0.66, about: 'Fraction of the play before the card meets the floor.' },
    dust: { default: 14, min: 4, max: 24, about: 'Dust motes kicked out from under the card on landing.' },
  },
  variants: {
    slam: {
      about: 'A heavy fast slap-down with little flutter, a tight shadow and a thick ring of dust.',
      colors: ['#f0624a', '#7a1f28', '#ffd58a'],
      speed: 1.24,
      params: { flutter: 0.16, spread: 1.3, height: 1.4, softness: 0.55, landing: 0.4, dust: 23, depth: 0.78 },
    },
    feather: {
      about: 'A slow high glide that rocks widely while its wide soft shadow gradually tightens beneath it.',
      colors: ['#9fd8ff', '#3a5f8a', '#fff6d8'],
      speed: 0.82,
      params: { flutter: 0.82, height: 1.42, spread: 2.25, softness: 1.15, landing: 0.62, slant: -0.38, dust: 8, depth: 1.3 },
    },
    mini: {
      about: 'A small compact card that drops quickly and lands with almost no dust.',
      colors: ['#8ef0b0', '#1e6b47', '#e9ffd8'],
      scale: 0.84,
      speed: 1.14,
      params: { width: 0.36, tall: 1.25, height: 0.85, flutter: 0.3, landing: 0.46, spread: 1.9, dust: 5 },
    },
    gilded: {
      about: 'A tall gilded card thrown by a low side light with a wide slanted shadow and a bright ring.',
      colors: ['#ffd45e', '#a8641c', '#fff3c2'],
      speed: 0.94,
      params: { tall: 1.58, height: 1.3, spread: 2.05, slant: 0.38, softness: 1.05, dust: 18, depth: 1.25 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
