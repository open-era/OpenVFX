import { defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { brilliantStone } from '../../shapes/earth-gem.ts';

type Params = 'size' | 'facets' | 'spin' | 'lightSpin' | 'shine' | 'sparkle' | 'reach' | 'wobble' | 'flash';

/** Gem radius at size 1, in units. */
const BASE_R = 0.5;
/** The sparkle ring's radius as a multiple of the gem's radius, at reach 1. */
const RING_MULT = 1.25;
/** The central flash's radius as a multiple of the gem's radius. Fixed: only shine and flash scale its brightness,
 * so the largest reach never depends on them. */
const FLASH_MULT = 1.45;
/** One lap of the sparkle stream's own clock; its particle count is scaled by sparkle, not its period. */
const LIFE: readonly [number, number] = [0.5, 1.05];
/** Height the gem floats above the floor in 3D hosts; the declared centre moves with it so flat 2D framing stays put. */
const LIFT = 0.93;

type Solid = { kind: 'custom'; positions: number[]; indices: number[] };

// The stone's solid body in normalized units (girdle radius 1, local axes right, away, up). Its face lies in the
// local x-z plane with the table toward the viewer (negative away) and the pavilion cut back into depth, so the
// upright painted face sits at its front and the cut shows around it as the camera turns.
const TABLE_R = 0.4;
const TABLE_Y = -0.02;
const GIRDLE_Y = 0.42;
const CULET_Y = 1.22;
const SOLIDS = new Map<number, Solid>();

/** A faceted round brilliant: n star facets, 2n kite facets and a crown and pavilion cut from a 2n-point girdle. */
function gemSolid(n: number): Solid {
  const cached = SOLIDS.get(n);
  if (cached) return cached;
  const sec = TAU / n;
  const positions: number[] = [];
  const add = (x: number, y: number, z: number): number => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  const cen = add(0, TABLE_Y, 0);
  const cule = add(0, CULET_Y, 0);
  const table: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = i * sec;
    table.push(add(Math.cos(a) * TABLE_R, TABLE_Y, Math.sin(a) * TABLE_R));
  }
  const outer: number[] = [];
  for (let j = 0; j < 2 * n; j += 1) {
    const a = j * sec * 0.5;
    outer.push(add(Math.cos(a), GIRDLE_Y, Math.sin(a)));
  }
  // Local interior point, used to keep every face's winding counterclockwise from outside.
  const ox = 0, oy = 0.42, oz = 0;
  const indices: number[] = [];
  const tri = (a: number, b: number, c: number): void => {
    const ax = positions[a * 3]!, ay = positions[a * 3 + 1]!, az = positions[a * 3 + 2]!;
    const bx = positions[b * 3]!, by = positions[b * 3 + 1]!, bz = positions[b * 3 + 2]!;
    const cx = positions[c * 3]!, cy = positions[c * 3 + 1]!, cz = positions[c * 3 + 2]!;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const dx = (ax + bx + cx) / 3 - ox, dy = (ay + by + cy) / 3 - oy, dz = (az + bz + cz) / 3 - oz;
    if (nx * dx + ny * dy + nz * dz < 0) indices.push(a, c, b);
    else indices.push(a, b, c);
  };
  for (let i = 0; i < n; i += 1) {
    const i1 = (i + 1) % n;
    const ta = table[i]!, tb = table[i1]!;
    const oPrev = outer[(2 * i - 1 + 2 * n) % (2 * n)]!;
    const oCorner = outer[(2 * i) % (2 * n)]!;
    const oMid = outer[(2 * i + 1) % (2 * n)]!;
    // Table face fan.
    tri(cen, ta, tb);
    // Crown: star facet over the table edge, and two kite triangles around each table corner.
    tri(ta, tb, oMid);
    tri(ta, oPrev, oCorner);
    tri(ta, oCorner, oMid);
  }
  for (let j = 0; j < 2 * n; j += 1) {
    tri(cule, outer[j]!, outer[(j + 1) % (2 * n)]!);
  }
  const solid: Solid = { kind: 'custom', positions, indices };
  SOLIDS.set(n, solid);
  return solid;
}

/**
 * The solid stone behind the upright painted face, turning with the facets' own angle. In flat hosts the painted
 * face glows over it, so its flat silhouette takes the backdrop's own role; the rim keeps the stone's fire in 3D.
 */
function solidStone(fx: Fx<Params>, n: number, gemR: number, tilt: (u: number) => number, closeShut: { size: (e: number) => number }): void {
  const onLight = fx.look.backdrop === 'light';
  const recoloured = fx.recoloured('stone');
  const base: Role = recoloured ? 'secondary' : onLight ? 'light' : 'ink';
  const body: Role = recoloured ? 'primary' : base;
  fx.mesh({
    name: 'stone', geometry: gemSolid(n), size: gemR * 0.9, pos: [0, 0, LIFT], tilt, close: closeShut,
    color: base, color2: body, color3: recoloured ? 'accent' : 'core', rim: 2, emissive: 0.15,
    fallback: 'none',
  });
}

/** How brightly the nearest facet is lit: a Gaussian pulse at every point a facet (or the half-step between two,
 * the star ring) crosses the light. Mirrors shapes/earth-gem.ts so the flash lines up with what the gem itself
 * draws, read every frame so it tracks fx.input exactly whether or not a game is driving it live. */
function litPulse(tilt: number, light: number, n: number): number {
  const sec = TAU / n;
  const w = 0.16 * sec;
  const sec2 = sec / 2;
  const rel = light - tilt;
  const k = Math.round(rel / sec2);
  const diff = rel - k * sec2;
  return Math.exp(-(diff * diff) / (w * w));
}

function build(fx: Fx<Params>): void {
  const n = Math.max(6, Math.min(16, Math.round(fx.p.facets)));
  const gemR = BASE_R * fx.p.size;
  const ringR = gemR * RING_MULT * fx.p.reach;
  const flashR = gemR * FLASH_MULT;
  // A little per-play variety in where the facets start, so two plays of the same stone never line up.
  const startTilt = fx.rand.next() * TAU;
  // The facets' own turn: an auto sweep by default (spin turns per period, plus a small irregular wobble as if the
  // stone were not rolling quite true), overridden exactly when a game drives it live.
  const autoTilt = (u: number): number => startTilt + u * TAU * fx.p.spin + fx.p.wobble * 0.14 * Math.sin(u * TAU * 5);
  const tiltAt = (u: number): number => fx.input('facetAngle', autoTilt(u));
  // The light's own direction: fixed by default (a steady window), swept when lightSpin is not 0, overridden
  // exactly when a game drives it live (a sun that moves, or the real angle of a window the game tracks).
  const autoLight = (u: number): number => u * TAU * fx.p.lightSpin;
  const lightAt = (u: number): number => fx.input('lightAngle', autoLight(u));
  const closeShut = { size: (e: number): number => 1 - ease.in(e) };
  solidStone(fx, n, gemR, tiltAt, closeShut);

  // The stone itself: every facet its own flat tone, the one under the light burning hot white.
  fx.shape(brilliantStone, {
    name: 'stone', size: gemR, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.35,
    pos: [0, LIFT, 0], facing: 'upright',
    p: { radius: 0.92, facets: n, tilt: tiltAt, light: lightAt, shine: fx.p.shine },
    close: closeShut,
  });

  // A small lens-flare star at the gem's heart, blazing only when a facet is square under the light.
  fx.shape(burst, {
    name: 'flash', size: (u) => flashR * (0.9 + 0.1 * litPulse(tiltAt(u), lightAt(u), n)), rot: lightAt,
    pos: [0, LIFT, 0],
    color: 'accent', color2: 'core', glow: 1,
    alpha: (u) => fx.p.flash * (0.25 + 0.75 * litPulse(tiltAt(u), lightAt(u), n)),
    p: { spikes: 4, sharp: 2.4, inner: 0.08, jitter: 0 },
    close: { alpha: (e) => 1 - ease.in(e) },
  });

  // The ring of sparks it throws as it turns, carried round with the stone's own spin before drifting outward.
  fx.sprites({
    name: 'sparkle', sprite: 'spark', rate: 7 * fx.p.sparkle * fx.intensity, life: LIFE,
    from: { shape: 'ring', r: ringR, at: [0, LIFT] }, speed: [0.12 * fx.p.reach, 0.42 * fx.p.reach], drag: 0.9,
    orbit: [-0.5, 0.5].map((v) => v * (0.3 + 0.5 * Math.min(2, Math.abs(fx.p.spin))) * Math.sign(fx.p.spin || 1)) as [number, number],
    size: [0.028, 0.065].map((v) => v * (0.7 + 0.3 * fx.p.size)) as [number, number], aspect: [1.3, 3.2],
    sizeOver: fade(0.25, 0.55), alphaOver: fade(0.15, 0.55), color: ['core', 'accent', 'primary'], glow: 1,
    depthOffset: (p) => (p.r[3] - 0.5) * ringR * 0.65 * (0.25 + 0.75 * p.u),
    close: { size: (e) => 1 - ease.in(Math.min(1, e * 1.6)) },
  });

  fx.sound('sparkle', { loop: true, volume: 0.3 });
}

function reduced(fx: Fx<Params>): void {
  const n = Math.max(6, Math.min(16, Math.round(fx.p.facets)));
  const gemR = BASE_R * fx.p.size;
  const flashR = gemR * FLASH_MULT;
  const startTilt = fx.rand.next() * TAU;
  // Motion itself is most of the idea here, so reduced motion holds the stone still at a fixed, pleasant angle and
  // keeps only its steady glint and a slow, gentle shimmer in the central flash: no sweep, no thrown sparks.
  solidStone(fx, n, gemR, () => startTilt, { size: (e: number): number => 1 - ease.in(e) });
  fx.shape(brilliantStone, {
    name: 'stone', size: gemR, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.35,
    pos: [0, LIFT, 0], facing: 'upright',
    p: { radius: 0.92, facets: n, tilt: startTilt, light: startTilt + TAU / (2 * n), shine: fx.p.shine * 0.8 },
    close: { size: (e) => 1 - ease.in(e) },
  });
  fx.shape(burst, {
    name: 'flash', size: flashR * 0.95, rot: startTilt,
    pos: [0, LIFT, 0],
    color: 'accent', color2: 'core', glow: 1,
    alpha: (u) => fx.p.flash * (0.35 + 0.2 * Math.sin(u * TAU * 1.5)),
    p: { spikes: 4, sharp: 2.4, inner: 0.08, jitter: 0 },
    close: { alpha: (e) => 1 - ease.in(e) },
  });
  fx.sound('sparkle', { loop: true, volume: 0.3 });
}

export default defineEffect({
  id: 'earth.jewelry',
  title: 'Gem facet sparkle',
  category: 'earth',
  kind: 'glints',
  objects: ['stone'],
  use: 'A cut gem or lucky charm glinting in the light: each facet lighting in turn as the stone turns, throwing a ring of white sparks. Play it over the stone or charm, and stop it when the light leaves or the buff ends.',
  find: {
    en: ['gem sparkle', 'jewel glint', 'diamond flash', 'gem facet', 'brilliant cut', 'lucky charm', 'treasure glint', 'ring flash'],
    zh: ['宝石闪光', '钻石光芒', '切面宝石', '幸运符', '珠宝闪烁'],
  },
  events: ['buff.luck'],
  timing: 'reactive',
  duration: 3,
  release: 0.45,
  extent: 1.05,
  extentMax: 2.55,
  center: [0, LIFT],
  params: {
    size: { default: 1, min: 0.6, max: 1.8, about: 'Size of the stone.' },
    facets: { default: 8, min: 6, max: 16, about: 'Number of facets round the stone. Rounded to a whole number.' },
    spin: { default: 1, min: -2, max: 2, about: 'How many turns the stone makes each cycle, and how fast its facets light up in turn; negative turns it the other way, 0 holds it still.' },
    lightSpin: { default: 0, min: -1, max: 1, about: 'How many turns the light itself sweeps each cycle; 0 is a steady window light. The game can also drive the exact angle live with handle.set("lightAngle", radians).' },
    shine: { default: 1, min: 0.3, max: 2, about: 'How brightly a lit facet burns.' },
    sparkle: { default: 1, min: 0, max: 2.5, about: 'How many sparks the ring throws; 0 for none.' },
    reach: { default: 1, min: 0.5, max: 1.8, about: 'How far out the ring of sparks sits and flies.' },
    wobble: { default: 0.3, min: 0, max: 1, about: 'How unevenly the stone turns, as if it were not quite rolling true; 0 turns it perfectly smoothly. The game can also drive the exact angle live with handle.set("facetAngle", radians).' },
    flash: { default: 1, min: 0, max: 2, about: 'Brightness of the central flash when a facet lines up with the light; 0 for none.' },
  },
  variants: {
    sapphire: { about: 'A deep blue sapphire catching a cool light.', colors: ['#2f6bff', '#143a99', '#cfe6ff'] },
    mini: { about: 'A small stone with a tight, quick sparkle ring.', params: { size: 0.65, spin: 1.6, sparkle: 1.4, reach: 0.7 } },
    steady: { about: 'A steady-set stone with almost no turn, just a soft, constant glint.', params: { spin: 0.15, lightSpin: 0, wobble: 0, sparkle: 0.4 } },
    blaze: { about: 'A huge stone blazing with a wide spray of sparks and a strong central flash.', params: { size: 1.6, shine: 1.8, flash: 1.8, sparkle: 1.8, reach: 1.5 } },
    collarFlash: {
      about: 'Short, crisp metallic sparkle flashes with no stone, sized to glint along a collar or lapel pin.',
      colors: ['#e8f2ff', '#7a96b8', '#fff4c8'],
      speed: 2.1,
      glow: 1.15,
      params: { size: 0.68, facets: 6, spin: 1.15, lightSpin: 0.22, wobble: 0.6, sparkle: 2.2, reach: 0.85, flash: 1.15 },
      parts: { stone: { off: true }, sparkle: { stretch: [1.35, 0.75] } },
    },
    fadingRing: {
      about: 'A hollow ring of gold and white sparkles that drift outward and fade.',
      colors: ['#f69b24', '#ffda85', '#ffe392'],
      intensity: 2,
      density: 2.6,
      speed: 0.8,
      params: { size: 1.5, reach: 0.8, spin: 0.25, sparkle: 2.5 },
      parts: { stone: { off: true }, flash: { off: true }, sparkle: { size: 0.68 } },
    },
    diamondRing: {
      about: 'A white diamond turning on a turntable above a dense band of swirling diamond sparkles.',
      colors: ['#eff7ff', '#8fb6ff', '#ffffff'],
      intensity: 3,
      density: 2,
      glow: 1.05,
      params: { size: 0.65, facets: 12, spin: 1, lightSpin: 1, shine: 1.7, sparkle: 2.5, reach: 1.07, wobble: 0, flash: 1.1 },
      parts: { stone: { offset: [0, 0.56] }, flash: { offset: [0, 0.56] }, sparkle: { size: 0.85, colors: ['#ffffff', '#d6e8ff', '#ffffff'] } },
    },
    scanFlash: {
      about: 'A still, icy crystal under a sweeping scanner light, its facets flashing bright one by one as the beam crosses them.',
      colors: ['#b8f1ff', '#5d9bff', '#f7feff'],
      glow: 1.1,
      speed: 0.8,
      params: { size: 1.15, facets: 6, spin: 0, lightSpin: 1, shine: 1.9, sparkle: 0.9, reach: 0.75, wobble: 0, flash: 1.35 },
    },
  },
  source: 'jewelry/brilliant-ring-flash',
  build,
  reduced,
});
